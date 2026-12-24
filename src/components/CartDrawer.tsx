import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Copy,
  Heart,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AccessoryId,
  CartItem,
  DetailedShippingAddress,
  PetSize,
  ProductItem,
  ShopOrderItem,
  ShopOrderRecord,
} from '../types/petCare';
import {
  VIETNAM_ADDRESS_CATALOG,
  formatDetailedShippingAddress,
  parseInitialAddressParts,
} from '../data/vietnamAddressData';
import { formatNowTime, formatVnd, getBreedLabelVi } from '../utils/formatters';
import { ProductThumbnail } from './ProductThumbnail';

interface OrderReceipt {
  orderCode: string;
  amount: number;
  discountVnd: number;
  items: ShopOrderItem[];
  customerName: string;
  customerPhone: string;
  shippingAddress: DetailedShippingAddress;
  paidAt: string;
  transactionRef: string;
}

interface SimulatedQrSession {
  orderCode: string;
  items: ShopOrderItem[];
  subtotalVnd: number;
  discountVnd: number;
  totalAmountVnd: number;
  shippingAddress: DetailedShippingAddress;
  description: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  products: ProductItem[];
  defaultPetSize?: PetSize;
  defaultCustomerName?: string;
  defaultCustomerPhone?: string;
  defaultCustomerAddress?: string;
  rewardBalanceVnd: number;
  onConsumeRewardDiscount?: (usedVnd: number) => void;
  onOrderPlaced?: (order: ShopOrderRecord) => Promise<void> | void;
  onOpenOrderManager?: () => void;
  onOpenPetCat: () => void;
  onAddProduct: (product: ProductItem, size: PetSize) => void;
  onUpdateQuantity: (productId: AccessoryId, size: PetSize, delta: number) => void;
  onRemoveItem: (productId: AccessoryId, size: PetSize) => void;
  onClearCart: () => void;
  onShowToast: (msg: string, tone?: 'success' | 'info' | 'urgent') => void;
}

const SEARCH_SUGGESTION_CHIPS: { id: string; label: string; query: string }[] = [
  { id: 'all', label: 'Tất cả', query: '' },
  { id: 'collar', label: 'Vòng cổ (4)', query: 'vòng cổ' },
  { id: 'tet', label: 'Áo Tết', query: 'áo tết' },
  { id: 'xmas', label: 'Áo Giáng sinh', query: 'giáng sinh' },
  { id: 'rain', label: 'Áo đi mưa', query: 'đi mưa' },
  { id: 'leash', label: 'Dây đeo & Dắt (2)', query: 'dây' },
];

function normalizeSearchVi(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function buildSimulatedVietQrPayload(params: {
  accountNumber: string;
  amount: number;
  description: string;
}): string {
  const cleanAcc = params.accountNumber.replace(/\s+/g, '');
  const amountStr = String(Math.max(0, Math.round(params.amount)));
  const cleanMemo = normalizeSearchVi(params.description).toUpperCase().slice(0, 48);
  const tlv = (tag: string, value: string) =>
    `${tag}${String(value.length).padStart(2, '0')}${value}`;

  const bankInfo = `${tlv('00', 'A000000727')}${tlv('01', `${tlv('00', '970422')}${tlv('01', cleanAcc)}`)}${tlv('02', 'QRIBFTTA')}`;
  return [
    tlv('00', '01'),
    tlv('01', '12'),
    tlv('38', bankInfo),
    tlv('53', '704'),
    tlv('54', amountStr),
    tlv('58', 'VN'),
    tlv('62', tlv('08', cleanMemo)),
    '6304DEMO',
  ].join('');
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  products,
  defaultPetSize = 'M',
  defaultCustomerName,
  defaultCustomerPhone,
  defaultCustomerAddress,
  rewardBalanceVnd,
  onConsumeRewardDiscount,
  onOrderPlaced,
  onOpenOrderManager,
  onOpenPetCat,
  onAddProduct,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onShowToast,
}) => {
  const initialAddr = useMemo(
    () => parseInitialAddressParts(defaultCustomerAddress),
    [defaultCustomerAddress],
  );

  const [customerName, setCustomerName] = useState<string>(defaultCustomerName || 'Minh Anh');
  const [customerPhone, setCustomerPhone] = useState<string>(
    defaultCustomerPhone || '0908 456 789',
  );
  const [addrCity, setAddrCity] = useState<string>(initialAddr.city);
  const [addrDistrict, setAddrDistrict] = useState<string>(initialAddr.district);
  const [addrWard, setAddrWard] = useState<string>(initialAddr.ward);
  const [customWardText, setCustomWardText] = useState<string>('');
  const [streetAddress, setStreetAddress] = useState<string>(initialAddr.streetAddress);
  const [deliveryNote, setDeliveryNote] = useState<string>('');
  const [applyPetReward, setApplyPetReward] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAllSuggestions, setShowAllSuggestions] = useState<boolean>(false);
  const [quickSizes, setQuickSizes] = useState<Partial<Record<AccessoryId, PetSize>>>({});

  const [paymentSession, setPaymentSession] = useState<SimulatedQrSession | null>(null);
  const [focusedItemIdx, setFocusedItemIdx] = useState<number | 'all'>('all');
  const [qrImageDataUrl, setQrImageDataUrl] = useState<string>('');
  const [paidReceipt, setPaidReceipt] = useState<OrderReceipt | null>(null);
  const [copiedField, setCopiedField] = useState<'account' | 'desc' | null>(null);

  useEffect(() => {
    if (defaultCustomerName) {
      setCustomerName(defaultCustomerName);
    }
  }, [defaultCustomerName]);

  useEffect(() => {
    if (defaultCustomerPhone) {
      setCustomerPhone(defaultCustomerPhone);
    }
  }, [defaultCustomerPhone]);

  useEffect(() => {
    if (defaultCustomerAddress) {
      const parsed = parseInitialAddressParts(defaultCustomerAddress);
      setAddrCity(parsed.city);
      setAddrDistrict(parsed.district);
      setAddrWard(parsed.ward);
      setStreetAddress(parsed.streetAddress);
    }
  }, [defaultCustomerAddress]);

  const currentCityEntry = useMemo(
    () =>
      VIETNAM_ADDRESS_CATALOG.find((c) => c.name === addrCity) ||
      VIETNAM_ADDRESS_CATALOG[0],
    [addrCity],
  );

  const currentDistrictEntry = useMemo(
    () =>
      currentCityEntry.districts.find((d) => d.name === addrDistrict) ||
      currentCityEntry.districts[0],
    [currentCityEntry, addrDistrict],
  );

  const effectiveWard =
    addrWard === 'Nhập Phường / Xã cụ thể...'
      ? customWardText.trim()
      : addrWard;

  const formattedShippingAddress = useMemo(
    () =>
      formatDetailedShippingAddress({
        city: addrCity,
        district: addrDistrict,
        ward: effectiveWard,
        streetAddress,
        deliveryNote,
      }),
    [addrCity, addrDistrict, effectiveWard, streetAddress, deliveryNote],
  );

  const productById = useMemo(() => {
    const map = new Map<AccessoryId, ProductItem>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const matchedProducts = useMemo(() => {
    const q = normalizeSearchVi(searchQuery.trim());
    if (!q) {
      const priorityIds: AccessoryId[] = [
        'collar_leather_tag',
        'collar_ribbon_pastel',
        'collar_reflective_sport',
        'outfit_tet',
        'outfit_christmas',
        'outfit_raincoat',
        'leash_harness_y',
        'leash_retractable',
      ];
      const prioritized = priorityIds
        .map((id) => productById.get(id))
        .filter((p): p is ProductItem => Boolean(p));
      const others = products.filter((p) => !priorityIds.includes(p.id));
      return [...prioritized, ...others];
    }
    return products.filter((p) =>
      normalizeSearchVi(`${p.name} ${p.category} ${p.description} ${p.material}`).includes(q),
    );
  }, [products, productById, searchQuery]);

  const activeQrTarget = useMemo(() => {
    if (!paymentSession) return null;
    if (focusedItemIdx === 'all' || !paymentSession.items[focusedItemIdx]) {
      return {
        label: 'Toàn bộ giỏ hàng',
        amount: paymentSession.totalAmountVnd,
        memo: paymentSession.description,
      };
    }
    const item = paymentSession.items[focusedItemIdx];
    return {
      label: `${item.name} (Size ${item.size} · SL ${item.quantity})`,
      amount: item.lineTotalVnd,
      memo: `${paymentSession.description} SP${focusedItemIdx + 1}`,
    };
  }, [paymentSession, focusedItemIdx]);

  // Generate crisp QR PNG locally for either the full cart or a selected item amount
  useEffect(() => {
    if (!paymentSession || !activeQrTarget) {
      setQrImageDataUrl('');
      return;
    }
    let cancelled = false;
    const payload = buildSimulatedVietQrPayload({
      accountNumber: paymentSession.accountNumber,
      amount: activeQrTarget.amount,
      description: activeQrTarget.memo,
    });

    QRCode.toDataURL(payload, {
      width: 260,
      margin: 2,
      color: {
        dark: '#102A28',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrImageDataUrl(url);
      })
      .catch((err) => {
        console.error('QR generation failed:', err);
        if (!cancelled) setQrImageDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [paymentSession, activeQrTarget]);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.priceVnd * item.quantity, 0);
  const applicableDiscountVnd =
    applyPetReward && rewardBalanceVnd > 0
      ? Math.min(rewardBalanceVnd, Math.max(0, subtotal - 2000))
      : 0;
  const payableTotal = Math.max(0, subtotal - applicableDiscountVnd);

  const handleCreateSimulatedQr = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    if (customerName.trim().length < 2) {
      onShowToast('Vui lòng nhập họ tên người nhận hợp lệ.', 'urgent');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 8) {
      onShowToast('Vui lòng nhập số điện thoại nhận hàng tối thiểu 8 chữ số.', 'urgent');
      return;
    }
    if (!effectiveWard || streetAddress.trim().length < 4) {
      onShowToast(
        'Vui lòng chọn đầy đủ Phường/Xã và nhập số nhà, tên đường chi tiết.',
        'urgent',
      );
      return;
    }

    const orderCode = `PHC${Date.now().toString().slice(-6)}`;
    const sessionItems: ShopOrderItem[] = items.map((item) => ({
      productId: item.productId,
      name: item.name,
      size: item.size,
      quantity: item.quantity,
      unitPriceVnd: item.priceVnd,
      lineTotalVnd: item.priceVnd * item.quantity,
      fittedOn: item.fittedOn,
    }));

    setFocusedItemIdx('all');
    setPaymentSession({
      orderCode,
      items: sessionItems,
      subtotalVnd: subtotal,
      discountVnd: applicableDiscountVnd,
      totalAmountVnd: payableTotal,
      shippingAddress: formattedShippingAddress,
      description: `PHC ${orderCode}`,
      bankName: 'MB Bank (Ngân hàng Quân đội)',
      accountNumber: '0907 416 315',
      accountName: 'PET HEALTH CARE',
    });
    onShowToast(`Đã tạo mã QR thanh toán cho đơn #${orderCode}.`, 'info');
  };

  const handleCompleteSimulatedTransfer = () => {
    if (!paymentSession) return;
    if (paymentSession.discountVnd > 0) {
      onConsumeRewardDiscount?.(paymentSession.discountVnd);
    }

    const paidAt = formatNowTime();
    const transactionRef = `QR${Date.now().toString().slice(-8)}`;
    const cleanName = customerName.trim() || 'Quý khách';
    const cleanPhone = customerPhone.trim() || '0908 456 789';

    const receipt: OrderReceipt = {
      orderCode: paymentSession.orderCode,
      amount: paymentSession.totalAmountVnd,
      discountVnd: paymentSession.discountVnd,
      items: paymentSession.items,
      customerName: cleanName,
      customerPhone: cleanPhone,
      shippingAddress: paymentSession.shippingAddress,
      paidAt,
      transactionRef,
    };

    const orderRecord: ShopOrderRecord = {
      orderCode: paymentSession.orderCode,
      customerName: cleanName,
      customerPhone: cleanPhone,
      shippingAddress: paymentSession.shippingAddress,
      items: paymentSession.items,
      subtotalVnd: paymentSession.subtotalVnd,
      discountVnd: paymentSession.discountVnd,
      totalAmountVnd: paymentSession.totalAmountVnd,
      paymentMethod: 'VietQR',
      transactionRef,
      status: 'Chờ xác nhận',
      createdAt: paidAt,
      createdAtMs: Date.now(),
    };

    void onOrderPlaced?.(orderRecord);
    setPaidReceipt(receipt);
    setPaymentSession(null);
    setQrImageDataUrl('');
    onClearCart();
    onShowToast(`Đã đặt thành công đơn hàng #${receipt.orderCode}!`, 'success');
  };

  const handleCancelQrSession = () => {
    setPaymentSession(null);
    setQrImageDataUrl('');
    setFocusedItemIdx('all');
  };

  const handleCopyText = async (text: string, field: 'account' | 'desc') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleCloseDrawer = () => {
    if (paidReceipt) {
      setPaidReceipt(null);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Giỏ hàng phụ kiện"
    >
      <div className="bg-white w-full max-w-md h-full flex flex-col border-l border-[#CFECE6] shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#CFECE6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {paymentSession && !paidReceipt ? (
              <QrCode className="w-5 h-5 text-[#0F766E]" />
            ) : (
              <ShoppingBag className="w-5 h-5 text-[#0F766E]" />
            )}
            <h2 className="font-display text-xl font-bold text-[#102A28]">
              {paidReceipt
                ? 'Đã đặt thành công'
                : paymentSession
                  ? 'Thanh toán mã QR VietQR'
                  : 'Giỏ hàng phụ kiện'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label="Đóng giỏ hàng"
            className="p-2 rounded-xl hover:bg-[#E6F8F4] text-[#4E6B68] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {paidReceipt ? (
            <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-md p-5 sm:p-6 text-center space-y-4 mt-2">
              <div className="w-14 h-14 rounded-md bg-[#047857] text-white flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-display text-2xl font-extrabold text-[#065F46]">
                  Đã đặt thành công!
                </h3>
                <p className="mt-1.5 text-xs font-semibold text-[#047857] inline-flex items-center gap-1.5 bg-white px-3 py-1 rounded-full border border-[#A7F3D0]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Đã hoàn tất thanh toán chuyển khoản QR
                </p>
              </div>

              {/* Order Summary & Itemized Breakdown */}
              <div className="bg-white/95 rounded-md border border-[#A7F3D0] p-4 text-left text-xs text-[#065F46] space-y-2.5">
                <div className="flex justify-between gap-2">
                  <span>Mã đơn hàng:</span>
                  <strong className="tabular-nums">#{paidReceipt.orderCode}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Mã giao dịch QR:</span>
                  <strong className="tabular-nums">{paidReceipt.transactionRef}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Thời gian xác nhận:</span>
                  <strong className="tabular-nums">{paidReceipt.paidAt}</strong>
                </div>

                <div className="pt-2 border-t border-[#D1FAE5] space-y-1.5">
                  <p className="font-bold text-[#047857]">Sản phẩm đã đặt ({paidReceipt.items.length}):</p>
                  {paidReceipt.items.map((it, idx) => (
                    <div key={`${it.name}-${idx}`} className="flex justify-between gap-2 text-[11px]">
                      <span className="truncate">
                        {it.name} (Size {it.size} × {it.quantity})
                      </span>
                      <strong className="tabular-nums shrink-0">{formatVnd(it.lineTotalVnd)}</strong>
                    </div>
                  ))}
                  {paidReceipt.discountVnd > 0 && (
                    <div className="flex justify-between gap-2 text-[11px] text-[#0F766E]">
                      <span>Giảm giá Vuốt Mèo 3D:</span>
                      <strong className="tabular-nums">-{formatVnd(paidReceipt.discountVnd)}</strong>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[#D1FAE5] flex justify-between gap-2 text-sm">
                  <span className="font-bold">Tổng đã thanh toán:</span>
                  <strong className="tabular-nums text-[#047857]">
                    {formatVnd(paidReceipt.amount)}
                  </strong>
                </div>
              </div>

              <div className="bg-white/90 rounded-md border border-[#A7F3D0] p-3.5 text-left text-xs text-[#065F46] space-y-1.5">
                <p className="font-bold text-[#047857] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>Địa chỉ giao hàng đã xác nhận</span>
                </p>
                <p>
                  <strong>Người nhận:</strong> {paidReceipt.customerName} · {paidReceipt.customerPhone}
                </p>
                <p>
                  <strong>Địa chỉ chi tiết:</strong> {paidReceipt.shippingAddress.fullAddress}
                </p>
                {paidReceipt.shippingAddress.deliveryNote && (
                  <p>
                    <strong>Ghi chú giao hàng:</strong> {paidReceipt.shippingAddress.deliveryNote}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                {onOpenOrderManager && (
                  <button
                    type="button"
                    onClick={() => {
                      setPaidReceipt(null);
                      onClose();
                      onOpenOrderManager();
                    }}
                    className="w-full py-2.5 px-5 rounded-xl bg-white border-2 border-[#047857] text-[#047857] hover:bg-[#ECFDF5] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <ClipboardList className="w-4 h-4" />
                    <span>Tra cứu &amp; Quản lý đơn hàng 3D</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPaidReceipt(null);
                    onClose();
                  }}
                  className="w-full py-3 px-5 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-sm font-bold cursor-pointer transition-colors"
                >
                  Tiếp tục thử đồ 3D
                </button>
              </div>
            </div>
          ) : paymentSession && activeQrTarget ? (
            <div className="space-y-4">
              {/* Itemized Breakdown + Click to Preview QR per Item or Full Order */}
              <div className="rounded-md border border-[#CFECE6] bg-[#F4FBF9] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#102A28]">
                    Chi tiết số tiền từng món đã chọn
                  </span>
                  <span className="text-[11px] font-semibold text-[#0F766E] tabular-nums">
                    #{paymentSession.orderCode}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {paymentSession.items.map((item, idx) => {
                    const isFocused = focusedItemIdx === idx;
                    return (
                      <button
                        key={`${item.name}-${item.size}-${idx}`}
                        type="button"
                        onClick={() => setFocusedItemIdx(isFocused ? 'all' : idx)}
                        className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                          isFocused
                            ? 'bg-[#E6F8F4] border-[#0F766E] text-[#102A28]'
                            : 'bg-white border-[#CFECE6] text-[#102A28] hover:border-[#14B8A6]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold truncate">
                            {item.name} <span className="font-medium text-[#4E6B68]">({item.size} × {item.quantity})</span>
                          </p>
                          <p className="text-[11px] text-[#0F766E] font-medium">
                            {isFocused ? 'Đang hiển thị QR riêng món này' : 'Nhấp để xem QR riêng món này'}
                          </p>
                        </div>
                        <span className="font-extrabold text-[#0F766E] tabular-nums shrink-0">
                          {formatVnd(item.lineTotalVnd)}
                        </span>
                      </button>
                    );
                  })}

                  {paymentSession.discountVnd > 0 && (
                    <div className="px-3 py-1.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-between text-xs text-[#047857] font-semibold">
                      <span>Giảm giá Vuốt Mèo 3D</span>
                      <span className="tabular-nums">-{formatVnd(paymentSession.discountVnd)}</span>
                    </div>
                  )}

                  {paymentSession.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setFocusedItemIdx('all')}
                      className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between text-xs font-bold transition-colors cursor-pointer ${
                        focusedItemIdx === 'all'
                          ? 'bg-[#0F766E] border-[#0F766E] text-white'
                          : 'bg-white border-[#CFECE6] text-[#102A28] hover:border-[#0F766E]'
                      }`}
                    >
                      <span>Tổng cộng toàn đơn ({paymentSession.items.length} món)</span>
                      <span className="tabular-nums">{formatVnd(paymentSession.totalAmountVnd)}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Simulated VietQR Card */}
              <div className="rounded-md border border-[#CFECE6] bg-[#F4FBF9] p-5 text-center space-y-3 shadow-sm">
                <div className="flex items-center justify-between text-xs text-[#4E6B68]">
                  <span className="font-semibold text-[#102A28]">Mã QR Chuyển khoản VietQR</span>
                  <span className="tabular-nums font-semibold text-[#0F766E]">
                    {focusedItemIdx === 'all' ? 'Tổng đơn' : `Món #${focusedItemIdx + 1}`}
                  </span>
                </div>

                <div className="mx-auto w-[224px] h-[224px] rounded-md border border-[#CFECE6] bg-white p-2.5 flex items-center justify-center">
                  {qrImageDataUrl ? (
                    <img
                      src={qrImageDataUrl}
                      alt={`Mã QR thanh toán cho ${activeQrTarget.label}`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-xs text-[#4E6B68]">Đang tạo mã QR...</span>
                  )}
                </div>

                <div>
                  <p className="text-xs text-[#4E6B68] truncate px-2">{activeQrTarget.label}</p>
                  <p className="font-display text-2xl font-extrabold text-[#0F766E] tabular-nums mt-0.5">
                    {formatVnd(activeQrTarget.amount)}
                  </p>
                  <p className="text-[11px] text-[#4E6B68] mt-1">
                    Quét mã QR bằng ứng dụng Ngân hàng hoặc Ví điện tử
                  </p>
                </div>
              </div>

              {/* Delivery Address Recap on QR Screen */}
              <div className="rounded-md border border-[#CFECE6] bg-white p-3.5 space-y-1.5 text-xs">
                <p className="font-bold text-[#102A28] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                  <span>Thông tin giao hàng đơn #{paymentSession.orderCode}</span>
                </p>
                <p className="text-[#4E6B68]">
                  <strong className="text-[#102A28]">{customerName}</strong> · {customerPhone}
                </p>
                <p className="text-[#102A28] font-medium leading-relaxed">
                  {paymentSession.shippingAddress.fullAddress}
                </p>
                {paymentSession.shippingAddress.deliveryNote && (
                  <p className="text-[11px] text-[#0F766E]">
                    Ghi chú: {paymentSession.shippingAddress.deliveryNote}
                  </p>
                )}
              </div>

              {/* Simulated Bank Account Details */}
              <div className="rounded-md border border-[#CFECE6] bg-[#F4FBF9] p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4E6B68]">Ngân hàng:</span>
                  <span className="font-semibold text-[#102A28] text-right">
                    {paymentSession.bankName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4E6B68]">Chủ tài khoản:</span>
                  <span className="font-semibold text-[#102A28] text-right">
                    {paymentSession.accountName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4E6B68]">Số tài khoản:</span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(paymentSession.accountNumber.replace(/\s+/g, ''), 'account')}
                    className="font-bold text-[#102A28] tabular-nums inline-flex items-center gap-1 hover:text-[#0F766E] cursor-pointer"
                  >
                    <span>{paymentSession.accountNumber}</span>
                    {copiedField === 'account' ? (
                      <Check className="w-3.5 h-3.5 text-[#047857]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#4E6B68]" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4E6B68]">Nội dung CK:</span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(activeQrTarget.memo, 'desc')}
                    className="font-bold text-[#0F766E] tabular-nums inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
                  >
                    <span>{activeQrTarget.memo}</span>
                    {copiedField === 'desc' ? (
                      <Check className="w-3.5 h-3.5 text-[#047857]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#4E6B68]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Action controls — Click to complete transfer immediately */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={handleCompleteSimulatedTransfer}
                  className="w-full py-3 px-4 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Nếu bạn đã hoàn tất thủ tục chuyển khoản</span>
                </button>

                <button
                  type="button"
                  onClick={handleCancelQrSession}
                  className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-[#4E6B68] hover:text-[#C81E2B] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Quay lại chỉnh sửa giỏ hàng</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Search & Product Suggestions Bar inside Cart Drawer */}
              <div className="rounded-md border border-[#CFECE6] bg-gradient-to-br from-[#F4FBF9] to-[#E6F8F4] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#102A28]">
                    <Sparkles className="w-3.5 h-3.5 text-[#0F766E]" />
                    <span>Gợi ý &amp; Tìm kiếm sản phẩm nhanh</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllSuggestions((prev) => !prev)}
                    className="text-[11px] font-semibold text-[#0F766E] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>
                      {showAllSuggestions || searchQuery.trim()
                        ? 'Thu gọn'
                        : `Xem tất cả (${products.length})`}
                    </span>
                    {showAllSuggestions || searchQuery.trim() ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search className="w-4 h-4 text-[#4E6B68] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (e.target.value.trim()) {
                        setShowAllSuggestions(true);
                      }
                    }}
                    placeholder="Tìm vòng cổ, áo Tết, Giáng sinh, áo mưa, dây dắt..."
                    className="w-full pl-9 pr-8 py-2 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28] placeholder:text-[#4E6B68]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Xóa từ khóa tìm kiếm trong giỏ"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#4E6B68] hover:text-[#102A28] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Quick Suggestion Keyword Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {SEARCH_SUGGESTION_CHIPS.map((chip) => {
                    const active =
                      chip.query === ''
                        ? searchQuery.trim() === ''
                        : normalizeSearchVi(searchQuery.trim()) === normalizeSearchVi(chip.query);
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => {
                          setSearchQuery(chip.query);
                          setShowAllSuggestions(true);
                        }}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0F766E] border-[#0F766E] text-white'
                            : 'bg-white border-[#CFECE6] text-[#102A28] hover:border-[#0F766E]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>

                {/* Suggested Products List with Real Images */}
                {(items.length === 0 || showAllSuggestions || searchQuery.trim().length > 0) && (
                  <div className="space-y-2 pt-1 max-h-64 overflow-y-auto pr-0.5">
                    {matchedProducts.length === 0 ? (
                      <div className="rounded bg-white border border-[#CFECE6] p-3 text-center text-xs text-[#4E6B68]">
                        Không tìm thấy sản phẩm cho &ldquo;{searchQuery}&rdquo;.{' '}
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="font-semibold text-[#0F766E] hover:underline cursor-pointer"
                        >
                          Xem tất cả
                        </button>
                      </div>
                    ) : (
                      (showAllSuggestions || searchQuery.trim()
                        ? matchedProducts
                        : matchedProducts.slice(0, 4)
                      ).map((product) => {
                        const chosenSize = quickSizes[product.id] || defaultPetSize;
                        return (
                          <div
                            key={product.id}
                            className="p-2.5 rounded bg-white border border-[#CFECE6] flex items-center gap-2.5"
                          >
                            <ProductThumbnail
                              product={product}
                              className="w-16 h-12 rounded border border-[#CFECE6] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-[#102A28] truncate">
                                {product.name}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-xs font-bold text-[#0F766E] tabular-nums">
                                  {formatVnd(product.priceVnd)}
                                </span>
                                <div className="flex items-center gap-1">
                                  {product.sizes.map((sz) => (
                                    <button
                                      key={sz}
                                      type="button"
                                      onClick={() =>
                                        setQuickSizes((prev) => ({ ...prev, [product.id]: sz }))
                                      }
                                      className={`w-5 h-5 rounded text-[10px] font-bold border cursor-pointer ${
                                        chosenSize === sz
                                          ? 'bg-[#102A28] border-[#102A28] text-white'
                                          : 'bg-[#F4FBF9] border-[#CFECE6] text-[#4E6B68]'
                                      }`}
                                    >
                                      {sz}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onAddProduct(product, chosenSize)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Thêm</span>
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {items.length === 0 ? (
                <div className="text-center py-6 space-y-1.5">
                  <p className="font-display text-lg font-bold text-[#102A28]">
                    Giỏ hàng đang trống
                  </p>
                  <p className="text-xs text-[#4E6B68]">
                    Chọn nhanh vòng cổ, áo Tết, áo Giáng sinh, áo mưa hay dây dắt ở thanh gợi ý phía trên nhé!
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {items.map((item) => {
                      const prod = productById.get(item.productId);
                      return (
                        <div
                          key={`${item.productId}-${item.size}`}
                          className="p-3.5 rounded-md border border-[#CFECE6] bg-[#F4FBF9] flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            {prod && (
                              <ProductThumbnail
                                product={prod}
                                className="w-16 h-14 rounded border border-[#CFECE6] shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-[#102A28] leading-snug">
                                {item.name}
                              </p>
                              <p className="text-xs text-[#4E6B68] mt-0.5">
                                Size {item.size} · Đã thử trên {getBreedLabelVi(item.fittedOn)}
                              </p>
                              <p className="text-sm font-bold text-[#0F766E] mt-1 tabular-nums">
                                {formatVnd(item.priceVnd * item.quantity)}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.productId, item.size)}
                              aria-label={`Xóa ${item.name}`}
                              className="text-[#4E6B68] hover:text-[#C81E2B] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>

                            <div className="flex items-center gap-1.5 bg-white border border-[#CFECE6] rounded px-1.5 py-1">
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.productId, item.size, -1)}
                                aria-label="Giảm số lượng"
                                className="w-6 h-6 flex items-center justify-center text-[#102A28] hover:text-[#0F766E] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-xs font-bold w-5 text-center text-[#102A28] tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.productId, item.size, 1)}
                                aria-label="Tăng số lượng"
                                className="w-6 h-6 flex items-center justify-center text-[#102A28] hover:text-[#0F766E] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    id="cart-checkout-form"
                    onSubmit={handleCreateSimulatedQr}
                    className="pt-4 border-t border-[#CFECE6] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#102A28]">
                        Thông tin nhận hàng &amp; Địa chỉ chi tiết
                      </p>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E]">
                        <QrCode className="w-3.5 h-3.5" />
                        VietQR
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4E6B68] mb-1">
                          Họ tên người nhận *
                        </label>
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="VD: Nguyễn Minh Anh"
                          className="w-full px-3 py-2 rounded border border-[#CFECE6] bg-[#F3FBF9] text-xs sm:text-sm text-[#102A28]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4E6B68] mb-1">
                          Số điện thoại nhận hàng *
                        </label>
                        <input
                          type="tel"
                          required
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="VD: 0908 456 789"
                          className="w-full px-3 py-2 rounded border border-[#CFECE6] bg-[#F3FBF9] text-xs sm:text-sm text-[#102A28] tabular-nums"
                        />
                      </div>
                    </div>

                    {/* Structured Detailed Address Selector */}
                    <div className="rounded-md border border-[#CFECE6] bg-[#F4FBF9] p-3 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F766E]">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>Chọn địa chỉ giao hàng chi tiết</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#4E6B68] mb-1">
                            Tỉnh / Thành phố *
                          </label>
                          <select
                            value={addrCity}
                            onChange={(e) => {
                              const nextCity =
                                VIETNAM_ADDRESS_CATALOG.find((c) => c.name === e.target.value) ||
                                VIETNAM_ADDRESS_CATALOG[0];
                              const nextDist = nextCity.districts[0];
                              setAddrCity(nextCity.name);
                              setAddrDistrict(nextDist.name);
                              setAddrWard(nextDist.wards[0]);
                              setCustomWardText('');
                            }}
                            className="w-full px-2.5 py-2 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                          >
                            {VIETNAM_ADDRESS_CATALOG.map((city) => (
                              <option key={city.name} value={city.name}>
                                {city.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#4E6B68] mb-1">
                            Quận / Huyện / TP *
                          </label>
                          <select
                            value={currentDistrictEntry.name}
                            onChange={(e) => {
                              const nextDist =
                                currentCityEntry.districts.find((d) => d.name === e.target.value) ||
                                currentCityEntry.districts[0];
                              setAddrDistrict(nextDist.name);
                              setAddrWard(nextDist.wards[0]);
                              setCustomWardText('');
                            }}
                            className="w-full px-2.5 py-2 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                          >
                            {currentCityEntry.districts.map((dist) => (
                              <option key={dist.name} value={dist.name}>
                                {dist.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#4E6B68] mb-1">
                          Phường / Xã *
                        </label>
                        <select
                          value={addrWard}
                          onChange={(e) => setAddrWard(e.target.value)}
                          className="w-full px-2.5 py-2 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                        >
                          {currentDistrictEntry.wards.map((ward) => (
                            <option key={ward} value={ward}>
                              {ward}
                            </option>
                          ))}
                        </select>
                        {addrWard === 'Nhập Phường / Xã cụ thể...' && (
                          <input
                            type="text"
                            required
                            value={customWardText}
                            onChange={(e) => setCustomWardText(e.target.value)}
                            placeholder="Nhập tên Phường / Xã..."
                            className="mt-2 w-full px-3 py-2 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#4E6B68] mb-1">
                          Số nhà, tên đường, tòa nhà / chung cư *
                        </label>
                        <input
                          type="text"
                          required
                          value={streetAddress}
                          onChange={(e) => setStreetAddress(e.target.value)}
                          placeholder="VD: 141 Điện Biên Phủ, Lầu 3..."
                          className="w-full px-3 py-2 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#4E6B68] mb-1">
                          Ghi chú cho shipper (tùy chọn)
                        </label>
                        <input
                          type="text"
                          value={deliveryNote}
                          onChange={(e) => setDeliveryNote(e.target.value)}
                          placeholder="VD: Gọi trước 15 phút, để tại lễ tân..."
                          className="w-full px-3 py-2 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                        />
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {['Gọi trước khi giao', 'Giao giờ hành chính', 'Để tại lễ tân / bảo vệ'].map(
                            (preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setDeliveryNote(preset)}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border cursor-pointer transition-colors ${
                                  deliveryNote === preset
                                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                                    : 'bg-white border-[#CFECE6] text-[#4E6B68] hover:border-[#0F766E]'
                                }`}
                              >
                                {preset}
                              </button>
                            ),
                          )}
                        </div>
                      </div>

                      {/* Live Address Preview */}
                      <div className="rounded bg-white border border-[#99F6E4] px-3 py-2 text-[11px] text-[#102A28]">
                        <span className="font-bold text-[#0F766E] block">
                          Địa chỉ đầy đủ sẽ giao tới:
                        </span>
                        <span className="leading-snug">
                          {formattedShippingAddress.fullAddress || 'Vui lòng điền số nhà & chọn khu vực'}
                        </span>
                      </div>
                    </div>
                  </form>

                  {/* 3D Cat Petting Voucher Selector */}
                  <div className="rounded-md border border-[#99F6E4] bg-[#EBFBF7] p-3 text-xs">
                    {rewardBalanceVnd > 0 ? (
                      <label className="flex items-start justify-between gap-2.5 cursor-pointer">
                        <span className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            checked={applyPetReward}
                            onChange={(e) => setApplyPetReward(e.target.checked)}
                            className="mt-0.5 accent-[#0F766E] cursor-pointer"
                          />
                          <span>
                            <strong className="text-[#102A28] block">
                              Dùng điểm Vuốt Mèo 3D ({formatVnd(rewardBalanceVnd)})
                            </strong>
                            <span className="text-[11px] text-[#4E6B68]">
                              Giảm trừ trực tiếp vào mã QR thanh toán
                            </span>
                          </span>
                        </span>
                        <span className="font-bold text-[#0F766E] tabular-nums shrink-0">
                          -{formatVnd(applicableDiscountVnd)}
                        </span>
                      </label>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#4E6B68] flex items-center gap-1.5">
                          <Heart className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>Vuốt mèo 3D để giảm tới 1.500đ/ngày</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenPetCat();
                          }}
                          className="font-bold text-[#0F766E] hover:underline shrink-0 cursor-pointer"
                        >
                          Vuốt ngay
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && !paidReceipt && !paymentSession && (
          <div className="p-5 border-t border-[#CFECE6] bg-[#F4FBF9] space-y-2.5">
            {applicableDiscountVnd > 0 && (
              <div className="space-y-1 text-xs text-[#4E6B68]">
                <div className="flex items-center justify-between">
                  <span>Tạm tính</span>
                  <span className="tabular-nums">{formatVnd(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-[#0F766E] font-semibold">
                  <span>Giảm giá Vuốt Mèo 3D</span>
                  <span className="tabular-nums">-{formatVnd(applicableDiscountVnd)}</span>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#4E6B68]">Tổng thanh toán</span>
              <span className="font-display text-2xl font-bold text-[#0F766E] tabular-nums">
                {formatVnd(payableTotal)}
              </span>
            </div>
            <button
              type="submit"
              form="cart-checkout-form"
              className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <QrCode className="w-4 h-4" />
              <span>Thanh toán qua mã QR</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
