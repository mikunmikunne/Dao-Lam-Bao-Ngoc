import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Loader2,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import {
  DetailedShippingAddress,
  ProductItem,
  ShopOrderItem,
  ShopOrderRecord,
  ShopOrderStatus,
} from '../types/petCare';
import {
  VIETNAM_ADDRESS_CATALOG,
  formatDetailedShippingAddress,
} from '../data/vietnamAddressData';
import { formatVnd } from '../utils/formatters';
import { ProductThumbnail } from './ProductThumbnail';

interface ShopOrderManagerPanelProps {
  orders: ShopOrderRecord[];
  products: ProductItem[];
  onBackToShop: () => void;
  onLookupOrders: (query: string) => Promise<ShopOrderRecord[]>;
  onUpdateOrderStatus: (orderCode: string, status: ShopOrderStatus) => Promise<void>;
  onUpdateOrderAddress: (
    orderCode: string,
    address: DetailedShippingAddress,
    phone?: string,
  ) => Promise<void>;
  onReorderItems: (items: ShopOrderItem[]) => void;
}

const STATUS_TABS: Array<'Tất cả' | ShopOrderStatus> = [
  'Tất cả',
  'Chờ xác nhận',
  'Đang đóng gói',
  'Đang giao hàng',
  'Đã giao hàng',
  'Đã hủy',
];

const PROGRESS_STEPS: ShopOrderStatus[] = [
  'Chờ xác nhận',
  'Đang đóng gói',
  'Đang giao hàng',
  'Đã giao hàng',
];

function getNextProgressStatus(status: ShopOrderStatus): ShopOrderStatus | null {
  if (status === 'Chờ xác nhận') return 'Đang đóng gói';
  if (status === 'Đang đóng gói') return 'Đang giao hàng';
  if (status === 'Đang giao hàng') return 'Đã giao hàng';
  return null;
}

function getStatusBadgeStyle(status: ShopOrderStatus): string {
  switch (status) {
    case 'Đã giao hàng':
      return 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]';
    case 'Đang giao hàng':
      return 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]';
    case 'Đang đóng gói':
      return 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]';
    case 'Đã hủy':
      return 'bg-[#FFF5F5] border-[#FFD6D9] text-[#C81E2B]';
    default:
      return 'bg-[#E6F8F4] border-[#99F6E4] text-[#0F766E]';
  }
}

export const ShopOrderManagerPanel: React.FC<ShopOrderManagerPanelProps> = ({
  orders,
  products,
  onBackToShop,
  onLookupOrders,
  onUpdateOrderStatus,
  onUpdateOrderAddress,
  onReorderItems,
}) => {
  const [searchInput, setSearchInput] = useState<string>('');
  const [activeStatusTab, setActiveStatusTab] = useState<'Tất cả' | ShopOrderStatus>('Tất cả');
  const [remoteMatches, setRemoteMatches] = useState<ShopOrderRecord[] | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  // Inline address editor state
  const [editingOrderCode, setEditingOrderCode] = useState<string | null>(null);
  const [editCity, setEditCity] = useState<string>(VIETNAM_ADDRESS_CATALOG[0].name);
  const [editDistrict, setEditDistrict] = useState<string>(
    VIETNAM_ADDRESS_CATALOG[0].districts[0].name,
  );
  const [editWard, setEditWard] = useState<string>(
    VIETNAM_ADDRESS_CATALOG[0].districts[0].wards[0],
  );
  const [editCustomWard, setEditCustomWard] = useState<string>('');
  const [editStreet, setEditStreet] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');
  const [editPhone, setEditPhone] = useState<string>('');
  const [savingOrderCode, setSavingOrderCode] = useState<string | null>(null);
  const [confirmCancelCode, setConfirmCancelCode] = useState<string | null>(null);

  const productMap = useMemo(() => {
    const map = new Map<string, ProductItem>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const combinedOrders = useMemo(() => {
    const byCode = new Map<string, ShopOrderRecord>();
    for (const o of orders) {
      byCode.set(o.orderCode, o);
    }
    if (remoteMatches) {
      for (const o of remoteMatches) {
        if (!byCode.has(o.orderCode)) {
          byCode.set(o.orderCode, o);
        }
      }
    }
    return Array.from(byCode.values()).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  }, [orders, remoteMatches]);

  const filteredOrders = useMemo(() => {
    const q = searchInput.replace(/^#/, '').trim().toLowerCase();
    const qDigits = searchInput.replace(/\D/g, '');
    return combinedOrders.filter((order) => {
      if (activeStatusTab !== 'Tất cả' && order.status !== activeStatusTab) {
        return false;
      }
      if (!q) return true;
      const codeMatch = order.orderCode.toLowerCase().includes(q);
      const nameMatch = order.customerName.toLowerCase().includes(q);
      const phoneMatch =
        qDigits.length >= 3 && order.customerPhone.replace(/\D/g, '').includes(qDigits);
      const addrMatch = order.shippingAddress.fullAddress.toLowerCase().includes(q);
      return codeMatch || nameMatch || phoneMatch || addrMatch;
    });
  }, [combinedOrders, activeStatusTab, searchInput]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setRemoteMatches(null);
      return;
    }
    setIsSearching(true);
    try {
      const results = await onLookupOrders(trimmed);
      setRemoteMatches(results);
    } finally {
      setIsSearching(false);
    }
  };

  const openAddressEditor = (order: ShopOrderRecord) => {
    const matchedCity =
      VIETNAM_ADDRESS_CATALOG.find((c) => c.name === order.shippingAddress.city) ||
      VIETNAM_ADDRESS_CATALOG[0];
    const matchedDist =
      matchedCity.districts.find((d) => d.name === order.shippingAddress.district) ||
      matchedCity.districts[0];
    const hasWardInList = matchedDist.wards.includes(order.shippingAddress.ward);

    setEditingOrderCode(order.orderCode);
    setEditCity(matchedCity.name);
    setEditDistrict(matchedDist.name);
    setEditWard(hasWardInList ? order.shippingAddress.ward : 'Nhập Phường / Xã cụ thể...');
    setEditCustomWard(hasWardInList ? '' : order.shippingAddress.ward);
    setEditStreet(order.shippingAddress.streetAddress);
    setEditNote(order.shippingAddress.deliveryNote || '');
    setEditPhone(order.customerPhone);
  };

  const currentEditCity =
    VIETNAM_ADDRESS_CATALOG.find((c) => c.name === editCity) || VIETNAM_ADDRESS_CATALOG[0];
  const currentEditDistrict =
    currentEditCity.districts.find((d) => d.name === editDistrict) ||
    currentEditCity.districts[0];

  const handleSaveAddressEdit = async (orderCode: string) => {
    const finalWard =
      editWard === 'Nhập Phường / Xã cụ thể...' ? editCustomWard.trim() : editWard;
    if (!finalWard || editStreet.trim().length < 4) return;
    setSavingOrderCode(orderCode);
    try {
      const nextAddress = formatDetailedShippingAddress({
        city: editCity,
        district: editDistrict,
        ward: finalWard,
        streetAddress: editStreet,
        deliveryNote: editNote,
      });
      await onUpdateOrderAddress(orderCode, nextAddress, editPhone.trim() || undefined);
      setEditingOrderCode(null);
    } finally {
      setSavingOrderCode(null);
    }
  };

  const handleStatusAction = async (orderCode: string, nextStatus: ShopOrderStatus) => {
    setSavingOrderCode(orderCode);
    try {
      await onUpdateOrderStatus(orderCode, nextStatus);
      setConfirmCancelCode(null);
    } finally {
      setSavingOrderCode(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Banner & Search Bar */}
      <div className="bg-white/95 rounded-md border border-[#CFECE6] p-5 shadow-sm shadow-teal-900/5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-md bg-[#E6F8F4] border border-[#99F6E4] flex items-center justify-center text-[#0F766E]">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#102A28]">
                Tra cứu &amp; Quản lý đơn hàng 3D
              </h2>
              <p className="text-xs text-[#4E6B68]">
                Tìm theo mã đơn (#PHC...) hoặc số điện thoại để xem tiến trình giao, sửa địa chỉ hoặc hủy đơn.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToShop}
            className="px-4 py-2 rounded-xl border border-[#CFECE6] bg-[#F4FBF9] hover:border-[#0F766E] text-xs sm:text-sm font-bold text-[#102A28] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#0F766E]" />
            <span>Quay lại thử đồ 3D</span>
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4E6B68] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (!e.target.value.trim()) setRemoteMatches(null);
              }}
              placeholder="Nhập mã đơn (VD: PHC123456), số điện thoại hoặc tên người nhận..."
              className="w-full pl-10 pr-9 py-2.5 rounded border border-[#CFECE6] bg-[#F4FBF9] text-sm text-[#102A28] placeholder:text-[#4E6B68]"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setRemoteMatches(null);
                }}
                aria-label="Xóa tìm kiếm đơn hàng"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#4E6B68] hover:text-[#102A28] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors shrink-0"
          >
            {isSearching ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>Tra cứu đơn hàng</span>
          </button>
        </form>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => {
            const count =
              tab === 'Tất cả'
                ? combinedOrders.length
                : combinedOrders.filter((o) => o.status === tab).length;
            const active = activeStatusTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveStatusTab(tab)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : 'bg-[#F4FBF9] border-[#CFECE6] text-[#4E6B68] hover:text-[#102A28] hover:border-[#14B8A6]'
                }`}
              >
                {tab} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white/95 rounded-md border border-[#CFECE6] p-10 text-center space-y-3">
          <Package className="w-10 h-10 text-[#0F766E] mx-auto opacity-80" />
          <p className="font-display text-lg font-bold text-[#102A28]">
            {searchInput.trim()
              ? `Không tìm thấy đơn hàng khớp "${searchInput.trim()}"`
              : 'Chưa có đơn hàng phụ kiện nào'}
          </p>
          <p className="text-xs sm:text-sm text-[#4E6B68] max-w-md mx-auto">
            Sau khi chọn phụ kiện trên mô hình 3D và hoàn tất thanh toán mã QR VietQR trong giỏ hàng, đơn hàng sẽ hiển thị tại đây để bạn theo dõi và quản lý.
          </p>
          <button
            type="button"
            onClick={onBackToShop}
            className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            Chọn phụ kiện 3D ngay
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const nextStatus = getNextProgressStatus(order.status);
            const canEditOrCancel =
              order.status === 'Chờ xác nhận' || order.status === 'Đang đóng gói';
            const isEditingAddr = editingOrderCode === order.orderCode;
            const isBusy = savingOrderCode === order.orderCode;
            const stepIndex = PROGRESS_STEPS.indexOf(order.status);

            return (
              <article
                key={order.orderCode}
                className="bg-white/95 rounded-md border border-[#CFECE6] p-5 shadow-sm shadow-teal-900/5 space-y-4"
              >
                {/* Order Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2F4EF]">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-lg font-extrabold text-[#102A28] tabular-nums">
                        Đơn #{order.orderCode}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded border text-xs font-bold ${getStatusBadgeStyle(
                          order.status,
                        )}`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#4E6B68]">
                      Đặt lúc: <strong>{order.createdAt}</strong> · Thanh toán {order.paymentMethod} (Mã GD:{' '}
                      <span className="tabular-nums font-semibold">{order.transactionRef}</span>)
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-[#4E6B68]">Tổng đã thanh toán</p>
                    <p className="font-display text-xl font-extrabold text-[#0F766E] tabular-nums">
                      {formatVnd(order.totalAmountVnd)}
                    </p>
                  </div>
                </div>

                {/* Progress Tracker */}
                {order.status !== 'Đã hủy' && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {PROGRESS_STEPS.map((step, idx) => {
                      const reached = stepIndex >= idx;
                      return (
                        <div key={step} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              reached ? 'bg-[#0F766E]' : 'bg-[#E2F4EF]'
                            }`}
                          />
                          <p
                            className={`text-[11px] font-semibold leading-tight ${
                              reached ? 'text-[#0F766E]' : 'text-[#4E6B68]/70'
                            }`}
                          >
                            {step}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Items List */}
                  <div className="lg:col-span-7 space-y-2">
                    <p className="text-xs font-bold text-[#102A28]">
                      Sản phẩm đã đặt ({order.items.length})
                    </p>
                    <div className="space-y-2">
                      {order.items.map((item, idx) => {
                        const prod = productMap.get(item.productId);
                        return (
                          <div
                            key={`${order.orderCode}-${item.productId}-${item.size}-${idx}`}
                            className="p-2.5 rounded-md border border-[#CFECE6] bg-[#F4FBF9] flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {prod && (
                                <ProductThumbnail
                                  product={prod}
                                  className="w-14 h-12 rounded border border-[#CFECE6] shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-bold text-[#102A28] truncate">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-[#4E6B68]">
                                  Size {item.size} × {item.quantity} · Đơn giá{' '}
                                  <span className="tabular-nums">{formatVnd(item.unitPriceVnd)}</span>
                                </p>
                              </div>
                            </div>
                            <span className="text-xs sm:text-sm font-extrabold text-[#0F766E] tabular-nums shrink-0">
                              {formatVnd(item.lineTotalVnd)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {order.discountVnd > 0 && (
                      <div className="px-3 py-2 rounded bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-between text-xs text-[#047857] font-semibold">
                        <span>Đã áp dụng giảm giá Vuốt Mèo 3D</span>
                        <span className="tabular-nums">-{formatVnd(order.discountVnd)}</span>
                      </div>
                    )}
                  </div>

                  {/* Detailed Shipping Address & Recipient Card */}
                  <div className="lg:col-span-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#102A28] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Địa chỉ nhận hàng chi tiết</span>
                      </p>
                      {canEditOrCancel && !isEditingAddr && (
                        <button
                          type="button"
                          onClick={() => openAddressEditor(order)}
                          className="text-xs font-bold text-[#0F766E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Sửa địa chỉ</span>
                        </button>
                      )}
                    </div>

                    {isEditingAddr ? (
                      <div className="rounded-md border border-[#0F766E] bg-[#F4FBF9] p-3 space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={editCity}
                            onChange={(e) => {
                              const nextCity =
                                VIETNAM_ADDRESS_CATALOG.find((c) => c.name === e.target.value) ||
                                VIETNAM_ADDRESS_CATALOG[0];
                              const nextDist = nextCity.districts[0];
                              setEditCity(nextCity.name);
                              setEditDistrict(nextDist.name);
                              setEditWard(nextDist.wards[0]);
                              setEditCustomWard('');
                            }}
                            className="px-2 py-1.5 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                          >
                            {VIETNAM_ADDRESS_CATALOG.map((c) => (
                              <option key={c.name} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={currentEditDistrict.name}
                            onChange={(e) => {
                              const nextDist =
                                currentEditCity.districts.find((d) => d.name === e.target.value) ||
                                currentEditCity.districts[0];
                              setEditDistrict(nextDist.name);
                              setEditWard(nextDist.wards[0]);
                              setEditCustomWard('');
                            }}
                            className="px-2 py-1.5 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                          >
                            {currentEditCity.districts.map((d) => (
                              <option key={d.name} value={d.name}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <select
                          value={editWard}
                          onChange={(e) => setEditWard(e.target.value)}
                          className="w-full px-2 py-1.5 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                        >
                          {currentEditDistrict.wards.map((w) => (
                            <option key={w} value={w}>
                              {w}
                            </option>
                          ))}
                        </select>

                        {editWard === 'Nhập Phường / Xã cụ thể...' && (
                          <input
                            type="text"
                            value={editCustomWard}
                            onChange={(e) => setEditCustomWard(e.target.value)}
                            placeholder="Nhập Phường / Xã cụ thể..."
                            className="w-full px-2.5 py-1.5 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                          />
                        )}

                        <input
                          type="text"
                          value={editStreet}
                          onChange={(e) => setEditStreet(e.target.value)}
                          placeholder="Số nhà, tên đường..."
                          className="w-full px-2.5 py-1.5 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                        />

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="tel"
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            placeholder="SĐT người nhận"
                            className="px-2.5 py-1.5 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28] tabular-nums"
                          />
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            placeholder="Ghi chú giao hàng"
                            className="px-2.5 py-1.5 rounded border border-[#CFECE6] bg-white text-xs text-[#102A28]"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingOrderCode(null)}
                            className="px-3 py-1.5 rounded-lg border border-[#CFECE6] bg-white text-xs font-semibold text-[#4E6B68] cursor-pointer"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSaveAddressEdit(order.orderCode)}
                            className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            {isBusy ? 'Đang lưu...' : 'Lưu địa chỉ'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-md border border-[#CFECE6] bg-[#F4FBF9] p-3.5 space-y-1.5 text-xs">
                        <p className="font-bold text-[#102A28] flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                          <span>
                            {order.customerName} ·{' '}
                            <span className="tabular-nums">{order.customerPhone}</span>
                          </span>
                        </p>
                        <p className="text-[#102A28] leading-relaxed">
                          {order.shippingAddress.fullAddress}
                        </p>
                        <p className="text-[11px] text-[#4E6B68]">
                          Khu vực: {order.shippingAddress.ward}, {order.shippingAddress.district},{' '}
                          {order.shippingAddress.city}
                        </p>
                        {order.shippingAddress.deliveryNote && (
                          <p className="text-[11px] font-semibold text-[#0F766E]">
                            Ghi chú: {order.shippingAddress.deliveryNote}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Order Management Action Bar */}
                <div className="pt-3 border-t border-[#E2F4EF] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {nextStatus && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusAction(order.orderCode, nextStatus)}
                        className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        {nextStatus === 'Đã giao hàng' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : nextStatus === 'Đang giao hàng' ? (
                          <Truck className="w-3.5 h-3.5" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {nextStatus === 'Đã giao hàng'
                            ? 'Xác nhận đã nhận hàng'
                            : `Cập nhật: ${nextStatus}`}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onReorderItems(order.items)}
                      className="px-3.5 py-2 rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] text-xs font-bold text-[#102A28] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Mua lại đơn này</span>
                    </button>
                  </div>

                  {order.status !== 'Đã giao hàng' && order.status !== 'Đã hủy' && (
                    <div>
                      {confirmCancelCode === order.orderCode ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusAction(order.orderCode, 'Đã hủy')}
                            className="px-3 py-1.5 rounded-xl bg-[#C81E2B] hover:bg-[#A61B26] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            Xác nhận hủy đơn
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelCode(null)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#CFECE6] bg-white text-xs font-semibold text-[#4E6B68] cursor-pointer"
                          >
                            Giữ lại
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelCode(order.orderCode)}
                          className="px-3.5 py-2 rounded-xl border border-[#FFD6D9] bg-[#FFF5F5] hover:bg-[#FFE8EA] text-xs font-bold text-[#C81E2B] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Hủy đơn hàng</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
