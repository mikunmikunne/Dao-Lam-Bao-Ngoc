import { Router, type Request, type Response } from 'express';
import type {
  DetailedShippingAddress,
  ShopOrderItem,
  ShopOrderStatus,
} from '../../src/types/petCare.ts';
import { MAX_DAILY_VND, PRODUCT_CATALOG, VALID_SIZES } from '../constants.ts';
import { isAllowedPostRequest } from '../httpHelpers.ts';
import {
  formatRewardState,
  signRewardToken,
  verifyAndNormalizeRewardToken,
  walletVersionStore,
} from '../rewardToken.ts';
import { SESSION_COOKIE_NAME } from '../oauthHelpers.ts';
import {
  createShopOrder,
  getAccountBySessionId,
  listShopOrders,
  updateShopOrder,
} from '../petCareStore.ts';

export const shopOrdersRouter = Router();

shopOrdersRouter.get('/api/shop-orders', (req: Request, res: Response) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const acc = getAccountBySessionId(sid);
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : '';
  const phone = typeof req.query['phone'] === 'string' ? req.query['phone'] : '';
  const orders = listShopOrders({
    uid: acc?.uid,
    code,
    phone,
  });
  res.json({ orders });
});

shopOrdersRouter.post('/api/shop-orders', (req: Request, res: Response) => {
  if (!isAllowedPostRequest(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const acc = getAccountBySessionId(sid);
  const body = req.body as {
    orderCode?: unknown;
    customerName?: unknown;
    customerPhone?: unknown;
    shippingAddress?: Partial<DetailedShippingAddress>;
    items?: Array<{
      productId?: unknown;
      size?: unknown;
      quantity?: unknown;
      fittedOn?: unknown;
    }>;
    discountVnd?: unknown;
    transactionRef?: unknown;
    createdAt?: unknown;
  };

  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
  if (customerName.length < 2 || customerPhone.replace(/\D/g, '').length < 8) {
    res.status(400).json({
      error: 'INVALID_CUSTOMER_INFO',
      message: 'Vui lòng nhập đầy đủ họ tên và số điện thoại hợp lệ.',
    });
    return;
  }

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 30) {
    res.status(400).json({
      error: 'INVALID_ITEMS',
      message: 'Danh sách sản phẩm đơn hàng không hợp lệ.',
    });
    return;
  }

  let subtotalVnd = 0;
  const verifiedItems: ShopOrderItem[] = [];
  for (const rawItem of body.items) {
    const productId = typeof rawItem?.productId === 'string' ? rawItem.productId : '';
    const size = typeof rawItem?.size === 'string' ? rawItem.size : '';
    const quantity = Number(rawItem?.quantity);
    const catalogEntry = PRODUCT_CATALOG[productId];
    if (
      !catalogEntry ||
      !VALID_SIZES.has(size) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 99
    ) {
      res.status(400).json({
        error: 'INVALID_ORDER_ITEM',
        message: 'Thông tin sản phẩm hoặc số lượng không hợp lệ.',
      });
      return;
    }
    const lineTotalVnd = catalogEntry.priceVnd * quantity;
    subtotalVnd += lineTotalVnd;
    verifiedItems.push({
      productId: productId as ShopOrderItem['productId'],
      name: catalogEntry.name,
      size: size as ShopOrderItem['size'],
      quantity,
      unitPriceVnd: catalogEntry.priceVnd,
      lineTotalVnd,
      ...(typeof rawItem.fittedOn === 'string'
        ? { fittedOn: rawItem.fittedOn as ShopOrderItem['fittedOn'] }
        : {}),
    });
  }

  const requestedDiscount = Math.max(0, Math.floor(Number(body.discountVnd) || 0));
  const rawRewardToken = req.headers['x-pet-reward-token'];
  let discountVnd = 0;
  let updatedRewardState: ReturnType<typeof formatRewardState> | undefined;
  let updatedRewardToken: string | undefined;

  if (requestedDiscount > 0 && typeof rawRewardToken === 'string' && rawRewardToken.includes('.')) {
    const rewardPayload = verifyAndNormalizeRewardToken(rawRewardToken);
    const maxAllowedByOrder = Math.max(0, subtotalVnd - 2000);
    discountVnd = Math.min(
      requestedDiscount,
      rewardPayload.balanceVnd,
      MAX_DAILY_VND * 10,
      maxAllowedByOrder,
    );
    if (discountVnd > 0) {
      const nextPayload = {
        ...rewardPayload,
        balanceVnd: rewardPayload.balanceVnd - discountVnd,
        version: rewardPayload.version + 1,
      };
      walletVersionStore.set(nextPayload.id, nextPayload.version);
      updatedRewardState = formatRewardState(nextPayload);
      updatedRewardToken = signRewardToken(nextPayload);
    }
  }
  const totalAmountVnd = Math.max(0, subtotalVnd - discountVnd);
  const orderCode =
    typeof body.orderCode === 'string' && body.orderCode.trim()
      ? body.orderCode.trim().replace(/[^a-zA-Z0-9-]/g, '').slice(0, 32)
      : `PHC${Date.now().toString().slice(-6)}`;

  try {
    const created = createShopOrder(
      {
        orderCode,
        customerUid: acc?.uid,
        customerName,
        customerPhone,
        shippingAddress: {
          city: String(body.shippingAddress?.city || ''),
          district: String(body.shippingAddress?.district || ''),
          ward: String(body.shippingAddress?.ward || ''),
          streetAddress: String(body.shippingAddress?.streetAddress || ''),
          deliveryNote:
            typeof body.shippingAddress?.deliveryNote === 'string'
              ? body.shippingAddress.deliveryNote
              : undefined,
          fullAddress: String(body.shippingAddress?.fullAddress || ''),
        },
        items: verifiedItems,
        subtotalVnd,
        discountVnd,
        totalAmountVnd,
        paymentMethod: 'VietQR',
        transactionRef:
          typeof body.transactionRef === 'string' && body.transactionRef.trim()
            ? body.transactionRef.trim().slice(0, 40)
            : `QR${Date.now().toString().slice(-8)}`,
        status: 'Chờ xác nhận',
        createdAt:
          typeof body.createdAt === 'string' && body.createdAt.trim()
            ? body.createdAt.trim().slice(0, 40)
            : new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
        createdAtMs: Date.now(),
      },
      acc?.uid,
    );
    res.status(201).json({
      order: created,
      ...(updatedRewardState ? { rewardState: updatedRewardState } : {}),
      ...(updatedRewardToken ? { rewardToken: updatedRewardToken } : {}),
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'CREATE_ORDER_FAILED';
    res.status(400).json({
      error: code,
      message:
        code === 'INVALID_ADDRESS'
          ? 'Vui lòng chọn đầy đủ Tỉnh/TP, Quận/Huyện, Phường/Xã và số nhà giao hàng.'
          : 'Không thể lưu đơn hàng lúc này.',
    });
  }
});

shopOrdersRouter.patch('/api/shop-orders/:orderCode', (req: Request, res: Response) => {
  if (!isAllowedPostRequest(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const acc = getAccountBySessionId(sid);
  const body = req.body as {
    status?: ShopOrderStatus;
    shippingAddress?: Partial<DetailedShippingAddress>;
    customerName?: string;
    customerPhone?: string;
    verifyPhone?: string;
  };

  try {
    const updated = updateShopOrder({
      orderCode: String(req.params['orderCode'] || ''),
      actorUid: acc?.uid,
      verifyPhone: typeof body?.verifyPhone === 'string' ? body.verifyPhone : undefined,
      status: body?.status,
      shippingAddress: body?.shippingAddress,
      customerName: body?.customerName,
      customerPhone: body?.customerPhone,
    });
    res.json({ order: updated });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'UPDATE_ORDER_FAILED';
    const statusMap: Record<string, number> = {
      ORDER_NOT_FOUND: 404,
      FORBIDDEN_ORDER_ACCESS: 403,
    };
    const messageMap: Record<string, string> = {
      ORDER_NOT_FOUND: 'Không tìm thấy mã đơn hàng này.',
      FORBIDDEN_ORDER_ACCESS: 'Bạn không có quyền chỉnh sửa đơn hàng của tài khoản khác.',
      ORDER_LOCKED_FOR_ADDRESS_EDIT: 'Đơn hàng đã giao hoặc đã hủy, không thể đổi địa chỉ.',
      CANNOT_CANCEL_DELIVERED: 'Đơn hàng đã giao hoàn tất, không thể hủy.',
      INVALID_ADDRESS: 'Địa chỉ giao hàng chi tiết chưa đầy đủ.',
      INVALID_ORDER_STATUS: 'Trạng thái đơn hàng không hợp lệ.',
    };
    res.status(statusMap[code] || 400).json({
      error: code,
      message: messageMap[code] || 'Không thể cập nhật đơn hàng.',
    });
  }
});
