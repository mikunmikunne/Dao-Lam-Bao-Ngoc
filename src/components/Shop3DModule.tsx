import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardList,
  Eraser,
  Heart,
  Ruler,
  Scale,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AccessoryId,
  DetailedShippingAddress,
  PetModelBreed,
  PetProfile,
  PetSize,
  ProductItem,
  ShopOrderItem,
  ShopOrderRecord,
  ShopOrderStatus,
} from '../types/petCare';
import {
  formatVnd,
  getSuggestedSizeByMeasurements,
} from '../utils/formatters';
import { BREED_SPECS, PetFittingStage3D } from './PetFittingStage3D';
import { ProductThumbnail } from './ProductThumbnail';
import { ShopOrderManagerPanel } from './ShopOrderManagerPanel';
import { ShopProductRingShowcase } from './ShopProductRingShowcase';

interface Shop3DModuleProps {
  products: ProductItem[];
  activePet: PetProfile;
  rewardBalanceVnd: number;
  orders: ShopOrderRecord[];
  openOrdersKey?: number;
  onLookupOrders: (query: string) => Promise<ShopOrderRecord[]>;
  onUpdateOrderStatus: (orderCode: string, status: ShopOrderStatus) => Promise<void>;
  onUpdateOrderAddress: (
    orderCode: string,
    address: DetailedShippingAddress,
    phone?: string,
  ) => Promise<void>;
  onReorderItems: (items: ShopOrderItem[]) => void;
  onOpenPetCat: () => void;
  onAddToCart: (product: ProductItem, size: PetSize, fittedOn: PetModelBreed) => void;
  onOpenCart: () => void;
  cartCount: number;
}

const DOG_BREEDS: { id: PetModelBreed; label: string }[] = [
  { id: 'golden_dog', label: 'Golden Retriever' },
  { id: 'corgi_dog', label: 'Corgi Pembroke' },
  { id: 'poodle_dog', label: 'Poodle Nâu Đỏ' },
  { id: 'husky_dog', label: 'Husky Sibir' },
];

const CAT_BREEDS: { id: PetModelBreed; label: string }[] = [
  { id: 'calico_cat', label: 'Mèo Ta Tam Thể' },
  { id: 'gray_cat', label: 'Mèo Anh Lông Ngắn' },
  { id: 'orange_tabby', label: 'Mèo Mướp Vàng' },
  { id: 'ragdoll_cat', label: 'Mèo Ragdoll' },
];

type ShopCategoryTab =
  | 'all'
  | 'luxury'
  | 'seasonal'
  | 'collars'
  | 'outfits'
  | 'leashes'
  | 'accessories';

const LUXURY_IDS: AccessoryId[] = [
  'tuxedo_velvet',
  'dress_silk_pearl',
  'beret_paris_wool',
  'collar_pearl_velvet',
];

const SEASONAL_IDS: AccessoryId[] = [
  'coat_trench_beige',
  'scarf_cashmere_winter',
  'kimono_spring_sakura',
  'shirt_linen_summer',
  'sweater_cable_emerald',
  'cape_velvet_midautumn',
  'outfit_tet',
  'outfit_christmas',
  'outfit_raincoat',
];

function normalizeVi(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function matchesCategoryTab(product: ProductItem, tab: ShopCategoryTab): boolean {
  if (tab === 'all') return true;
  if (tab === 'luxury') return LUXURY_IDS.includes(product.id);
  if (tab === 'seasonal') return SEASONAL_IDS.includes(product.id);
  if (tab === 'collars') return product.id.startsWith('collar_');
  if (tab === 'outfits') {
    return (
      product.id === 'hoodie_orange' ||
      product.id.startsWith('outfit_') ||
      product.id === 'tuxedo_velvet' ||
      product.id === 'coat_trench_beige' ||
      product.id === 'dress_silk_pearl' ||
      product.id === 'kimono_spring_sakura' ||
      product.id === 'shirt_linen_summer' ||
      product.id === 'sweater_cable_emerald' ||
      product.id === 'cape_velvet_midautumn'
    );
  }
  if (tab === 'leashes') return product.id.startsWith('leash_');
  return (
    product.id === 'party_hat' ||
    product.id === 'sunglasses' ||
    product.id === 'bowtie' ||
    product.id === 'space_backpack' ||
    product.id === 'scarf_cashmere_winter' ||
    product.id === 'beret_paris_wool'
  );
}

function inferBreedFromPet(pet: PetProfile): PetModelBreed {
  const lower = pet.breed.toLowerCase();
  if (pet.species === 'dog') {
    if (lower.includes('corgi')) return 'corgi_dog';
    if (lower.includes('poodle')) return 'poodle_dog';
    if (lower.includes('husky')) return 'husky_dog';
    return 'golden_dog';
  }
  if (lower.includes('xám') || lower.includes('anh')) return 'gray_cat';
  if (lower.includes('mướp') || lower.includes('vàng')) return 'orange_tabby';
  if (lower.includes('ragdoll')) return 'ragdoll_cat';
  return 'calico_cat';
}

export const Shop3DModule: React.FC<Shop3DModuleProps> = ({
  products,
  activePet,
  rewardBalanceVnd,
  orders,
  openOrdersKey = 0,
  onLookupOrders,
  onUpdateOrderStatus,
  onUpdateOrderAddress,
  onReorderItems,
  onOpenPetCat,
  onAddToCart,
  onOpenCart,
  cartCount,
}) => {
  const initialBreed = inferBreedFromPet(activePet);
  const initialSpec = BREED_SPECS[initialBreed];

  const [viewMode, setViewMode] = useState<'fitting' | 'orders'>('fitting');
  const bagButtonRef = useRef<HTMLButtonElement | null>(null);
  const fittingStageRef = useRef<HTMLDivElement | null>(null);
  const [highlightedProductId, setHighlightedProductId] = useState<AccessoryId | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (openOrdersKey > 0) {
      setViewMode('orders');
    }
  }, [openOrdersKey]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const [speciesTab, setSpeciesTab] = useState<'dog' | 'cat'>(
    activePet.species === 'dog' ? 'dog' : 'cat',
  );
  const [breed, setBreed] = useState<PetModelBreed>(initialBreed);
  const [weightKg, setWeightKg] = useState<number>(
    activePet.weightKg || initialSpec.refWeightKg,
  );
  const [heightCm, setHeightCm] = useState<number>(
    activePet.heightCm || initialSpec.refHeightCm,
  );

  const [equipped, setEquipped] = useState<AccessoryId[]>(['collar_bell']);
  const [selectedSizes, setSelectedSizes] = useState<Partial<Record<AccessoryId, PetSize>>>(() => {
    const suggested = getSuggestedSizeByMeasurements(
      activePet.weightKg || initialSpec.refWeightKg,
      activePet.heightCm || initialSpec.refHeightCm,
    );
    const map: Partial<Record<AccessoryId, PetSize>> = {};
    products.forEach((p) => {
      map[p.id] = suggested;
    });
    return map;
  });

  const [categoryTab, setCategoryTab] = useState<ShopCategoryTab>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const suggestedSize = getSuggestedSizeByMeasurements(weightKg, heightCm);

  const categoryTabs = useMemo(() => {
    const countFor = (id: ShopCategoryTab) =>
      products.filter((p) => matchesCategoryTab(p, id)).length;
    return [
      { id: 'all' as ShopCategoryTab, label: `Tất cả (${countFor('all')})` },
      { id: 'luxury' as ShopCategoryTab, label: `Sang trọng & Tiệc (${countFor('luxury')})` },
      { id: 'seasonal' as ShopCategoryTab, label: `Theo mùa (${countFor('seasonal')})` },
      { id: 'collars' as ShopCategoryTab, label: `Vòng cổ (${countFor('collars')})` },
      { id: 'outfits' as ShopCategoryTab, label: `Áo quần (${countFor('outfits')})` },
      { id: 'leashes' as ShopCategoryTab, label: `Dây đeo (${countFor('leashes')})` },
      { id: 'accessories' as ShopCategoryTab, label: `Phụ kiện khác (${countFor('accessories')})` },
    ];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = normalizeVi(searchTerm.trim());
    return products.filter((p) => {
      if (!matchesCategoryTab(p, categoryTab)) return false;
      if (!q) return true;
      return normalizeVi(`${p.name} ${p.category} ${p.description} ${p.material}`).includes(q);
    });
  }, [products, categoryTab, searchTerm]);

  const handleSelectBreed = (nextBreed: PetModelBreed) => {
    setBreed(nextBreed);
    const spec = BREED_SPECS[nextBreed];
    setWeightKg(spec.refWeightKg);
    setHeightCm(spec.refHeightCm);
    setSpeciesTab(spec.species);
  };

  const handleApplyActivePetMeasurements = () => {
    const inferred = inferBreedFromPet(activePet);
    const spec = BREED_SPECS[inferred];
    setSpeciesTab(spec.species);
    setBreed(inferred);
    setWeightKg(activePet.weightKg);
    setHeightCm(activePet.heightCm || spec.refHeightCm);
  };

  const toggleEquip = (id: AccessoryId) => {
    setEquipped((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSizeChange = (id: AccessoryId, size: PetSize) => {
    setSelectedSizes((prev) => ({ ...prev, [id]: size }));
  };

  const handleSelectProductForPurchase = (product: ProductItem) => {
    setCategoryTab('all');
    setSearchTerm('');
    setHighlightedProductId(product.id);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedProductId((prev) => (prev === product.id ? null : prev));
    }, 2800);

    window.setTimeout(() => {
      const cardEl = document.getElementById(`product-buy-${product.id}`);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const buyBtn = cardEl.querySelector<HTMLButtonElement>('[data-buy-btn="true"]');
        buyBtn?.focus({ preventScroll: true });
      }
    }, 80);
  };

  const visibleBreeds = speciesTab === 'dog' ? DOG_BREEDS : CAT_BREEDS;

  return (
    <section id="shop-3d-module" aria-label="Gian hàng phụ kiện và phòng thử đồ 3D 360 độ" className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#102A28] tracking-tight text-balance leading-[1.18]">
            Gian hàng Phụ kiện & Phòng thử đồ 3D 360°
          </h1>
          <p className="mt-1.5 text-sm sm:text-base font-medium text-[#B93D22]">
            Chọn giống thú cưng và nhập cân nặng, chiều cao để xem đồ trực quan trước khi chọn size.
          </p>
        </div>

        <div id="shop-3d-actions" role="group" aria-label="Tác vụ gian hàng 3D" className="flex flex-wrap items-center gap-2.5 self-start">
          <button
            id="shop-toggle-orders-button"
            name="toggle-shop-orders"
            type="button"
            aria-pressed={viewMode === 'orders'}
            aria-label={`Tra cứu và quản lý đơn hàng (${orders.length} đơn)`}
            onClick={() =>
              setViewMode((prev) => (prev === 'orders' ? 'fitting' : 'orders'))
            }
            className={`px-4 py-2.5 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
              viewMode === 'orders'
                ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-sm'
                : 'bg-white border-[#CFECE6] hover:border-[#0F766E] text-[#102A28]'
            }`}
          >
            <ClipboardList className={`w-4 h-4 ${viewMode === 'orders' ? 'text-white' : 'text-[#0F766E]'}`} aria-hidden="true" />
            <span className="tabular-nums">
              Tra cứu &amp; Quản lý đơn hàng ({orders.length})
            </span>
          </button>

          <button
            id="shop-open-petcat-button"
            name="open-petcat-reward"
            type="button"
            aria-label="Mở trang vuốt mèo để tích điểm giảm giá"
            onClick={onOpenPetCat}
            className="px-4 py-2.5 rounded-xl bg-[#E6F8F4] border border-[#99F6E4] hover:bg-[#D5F3EB] text-sm font-semibold text-[#102A28] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Heart className="w-4 h-4 text-[#0F766E] fill-[#0F766E]" aria-hidden="true" />
            <span>
              Vuốt mèo giảm giá{' '}
              {rewardBalanceVnd > 0 ? `(Có ${formatVnd(rewardBalanceVnd)})` : '(+300đ/100 lượt)'}
            </span>
          </button>

          <button
            id="shop-open-cart-button"
            name="open-cart-drawer"
            ref={bagButtonRef}
            type="button"
            aria-label={`Xem giỏ hàng (${cartCount} sản phẩm)`}
            onClick={onOpenCart}
            className="px-4 py-2.5 rounded-xl bg-white border border-[#CFECE6] hover:border-[#0F766E] text-sm font-semibold text-[#102A28] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
          >
            <ShoppingBag className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            <span className="tabular-nums">Xem giỏ hàng ({cartCount})</span>
          </button>
        </div>
      </div>

      {viewMode === 'orders' ? (
        <ShopOrderManagerPanel
          orders={orders}
          products={products}
          onBackToShop={() => setViewMode('fitting')}
          onLookupOrders={onLookupOrders}
          onUpdateOrderStatus={onUpdateOrderStatus}
          onUpdateOrderAddress={onUpdateOrderAddress}
          onReorderItems={(orderItems) => {
            onReorderItems(orderItems);
            onOpenCart();
          }}
        />
      ) : (
        <>
          {/* Interactive Rotating Product Ring Showcase (All products, click to buy) */}
          <ShopProductRingShowcase
            products={products}
            equipped={equipped}
            onSelectForPurchase={handleSelectProductForPurchase}
          />

          {/* Main 3D Stage + Product Catalog Split */}
          <div
            ref={fittingStageRef}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start scroll-mt-20"
          >
        {/* Left: 3D Stage & Customizer Controls */}
        <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-3.5">
          {/* Species Tabs + Breed Pills + Clear Accessories */}
          <div className="bg-white/95 rounded-md border border-[#CFECE6] p-3.5 space-y-3 shadow-sm shadow-teal-900/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#E6F8F4] rounded">
                <button
                  type="button"
                  onClick={() => {
                    setSpeciesTab('dog');
                    if (BREED_SPECS[breed].species !== 'dog') {
                      handleSelectBreed('golden_dog');
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    speciesTab === 'dog'
                      ? 'bg-[#0F766E] text-white shadow-sm'
                      : 'text-[#4E6B68] hover:text-[#102A28]'
                  }`}
                >
                  🐕 Giống Chó (4)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSpeciesTab('cat');
                    if (BREED_SPECS[breed].species !== 'cat') {
                      handleSelectBreed('calico_cat');
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    speciesTab === 'cat'
                      ? 'bg-[#0F766E] text-white shadow-sm'
                      : 'text-[#4E6B68] hover:text-[#102A28]'
                  }`}
                >
                  🐈 Giống Mèo (4)
                </button>
              </div>

              <button
                type="button"
                onClick={() => setEquipped([])}
                disabled={equipped.length === 0}
                className="px-3 py-1.5 rounded-xl border border-[#CFECE6] hover:border-[#0F766E] text-xs font-semibold text-[#4E6B68] hover:text-[#102A28] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Tháo tất cả ({equipped.length})</span>
              </button>
            </div>

            {/* 4 Breed Options */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {visibleBreeds.map((item) => {
                const active = breed === item.id;
                const refSpec = BREED_SPECS[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectBreed(item.id)}
                    className={`px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EBFBF7] border-[#0F766E] text-[#102A28]'
                        : 'bg-white border-[#CFECE6] text-[#4E6B68] hover:border-[#14B8A6] hover:text-[#102A28]'
                    }`}
                  >
                    <p className="text-xs font-bold truncate">{item.label}</p>
                    <p className="text-[11px] opacity-80 tabular-nums">
                      ~{refSpec.refWeightKg}kg · {refSpec.refHeightCm}cm
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <PetFittingStage3D
            breed={breed}
            weightKg={weightKg}
            heightCm={heightCm}
            equippedAccessories={equipped}
          />

          {/* Custom Height & Weight Measurement Toolbar */}
          <div className="bg-white/95 rounded-md border border-[#CFECE6] p-4 space-y-3 shadow-sm shadow-teal-900/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#102A28]">
                Số đo của bé (Tự chỉnh)
              </p>
              <button
                type="button"
                onClick={handleApplyActivePetMeasurements}
                className="text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
              >
                Lấy số đo của {activePet.name} ({activePet.weightKg}kg)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Weight (kg) */}
              <div className="p-3 rounded bg-[#F4FBF9] border border-[#CFECE6] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pet-weight-input"
                    className="text-xs font-semibold text-[#102A28] inline-flex items-center gap-1.5"
                  >
                    <Scale className="w-3.5 h-3.5 text-[#0F766E]" />
                    <span>Cân nặng (kg)</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id="pet-weight-input"
                      type="number"
                      min={1}
                      max={45}
                      step={0.5}
                      value={weightKg}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          setWeightKg(Math.max(1, Math.min(45, val)));
                        }
                      }}
                      className="w-16 px-2 py-1 rounded border border-[#CFECE6] bg-white text-xs font-bold text-right text-[#102A28] tabular-nums"
                    />
                    <span className="text-xs text-[#4E6B68]">kg</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={1}
                  max={45}
                  step={0.5}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  aria-label="Thanh trượt cân nặng kg"
                  className="w-full accent-[#0F766E] cursor-pointer"
                />
              </div>

              {/* Height (cm) */}
              <div className="p-3 rounded bg-[#F4FBF9] border border-[#CFECE6] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pet-height-input"
                    className="text-xs font-semibold text-[#102A28] inline-flex items-center gap-1.5"
                  >
                    <Ruler className="w-3.5 h-3.5 text-[#0F766E]" />
                    <span>Chiều cao vai (cm)</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id="pet-height-input"
                      type="number"
                      min={15}
                      max={75}
                      step={1}
                      value={heightCm}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          setHeightCm(Math.max(15, Math.min(75, val)));
                        }
                      }}
                      className="w-16 px-2 py-1 rounded border border-[#CFECE6] bg-white text-xs font-bold text-right text-[#102A28] tabular-nums"
                    />
                    <span className="text-xs text-[#4E6B68]">cm</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={15}
                  max={75}
                  step={1}
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                  aria-label="Thanh trượt chiều cao cm"
                  className="w-full accent-[#0F766E] cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#4E6B68] flex items-center gap-1.5 tabular-nums">
                <Sparkles className="w-4 h-4 text-[#0F766E] shrink-0" />
                Thông số đang thử: <strong className="text-[#102A28]">{weightKg} kg · cao {heightCm} cm</strong>
              </span>
              <span className="font-bold text-[#0F766E]">
                Gợi ý chọn Size {suggestedSize}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Filter & Wearable Products Grid */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white/95 rounded-md border border-[#CFECE6] p-3.5 space-y-2.5 shadow-sm shadow-teal-900/5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#4E6B68] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm nhanh: vest nhung, váy lụa, trench coat, kimono, áo Tết, vòng cổ..."
                className="w-full pl-9 pr-9 py-2 rounded border border-[#CFECE6] bg-[#F4FBF9] text-xs sm:text-sm text-[#102A28] placeholder:text-[#4E6B68]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#4E6B68] hover:text-[#102A28] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categoryTabs.map((tab) => {
                const active = categoryTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryTab(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F766E] border-[#0F766E] text-white'
                        : 'bg-[#F4FBF9] border-[#CFECE6] text-[#4E6B68] hover:text-[#102A28] hover:border-[#14B8A6]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredProducts.map((product) => {
              const isEquipped = equipped.includes(product.id);
              const isHighlighted = highlightedProductId === product.id;
              const currentSize = selectedSizes[product.id] || suggestedSize;

              return (
                <article
                  id={`product-buy-${product.id}`}
                  key={product.id}
                  className={`group bg-white/95 rounded-md border p-4 flex flex-col justify-between transition-all duration-300 scroll-mt-24 ${
                    isHighlighted
                      ? 'border-[#0F766E] ring-4 ring-[#0F766E]/25 shadow-lg shadow-teal-900/15 -translate-y-0.5'
                      : isEquipped
                        ? 'border-[#0F766E] shadow-sm shadow-teal-900/10'
                        : 'border-[#CFECE6] hover:border-[#14B8A6]'
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleEquip(product.id)}
                      aria-label={`${isEquipped ? 'Tháo' : 'Thử'} ${product.name} lên mô hình 3D`}
                      className="relative w-full aspect-[4/3] rounded-md overflow-hidden border border-[#CFECE6] bg-[#F4FBF9] mb-3 block cursor-pointer"
                    >
                      <ProductThumbnail
                        product={product}
                        className="w-full h-full"
                        imgClassName="transition-transform duration-300 group-hover:scale-105"
                      />
                      {isEquipped && (
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-white/95 backdrop-blur-sm border border-[#0F766E] text-[11px] font-bold text-[#0F766E] inline-flex items-center gap-1 shadow-sm">
                          <Check className="w-3 h-3" />
                          Đang thử 3D
                        </span>
                      )}
                    </button>

                    <div className="flex items-center justify-between gap-2 text-xs text-[#4E6B68]">
                      <span>{product.category}</span>
                    </div>

                    <h2 className="font-display text-lg font-bold text-[#102A28] mt-1">
                      {product.name}
                    </h2>

                    <p className="font-display text-xl font-bold text-[#0F766E] mt-1 tabular-nums">
                      {formatVnd(product.priceVnd)}
                    </p>

                    <p className="mt-1.5 text-xs text-[#4E6B68] line-clamp-1">
                      {product.description}
                    </p>

                    {/* Size Selector */}
                    <div className="mt-3 flex items-center gap-1.5">
                      <span className="text-xs text-[#4E6B68] mr-1">Size:</span>
                      {product.sizes.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => handleSizeChange(product.id, sz)}
                          className={`w-8 h-8 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                            currentSize === sz
                              ? 'bg-[#102A28] border-[#102A28] text-white'
                              : 'bg-[#F4FBF9] border-[#CFECE6] text-[#102A28] hover:border-[#0F766E]'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                      {currentSize === suggestedSize && (
                        <span className="ml-1 text-[11px] font-semibold text-[#047857]">
                          Vừa bé
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 pt-3 border-t border-[#E2F4EF] grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => toggleEquip(product.id)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        isEquipped
                          ? 'bg-[#E6F8F4] border-[#0F766E] text-[#0F766E]'
                          : 'bg-white border-[#CFECE6] text-[#102A28] hover:border-[#0F766E]'
                      }`}
                    >
                      {isEquipped ? 'Tháo món này' : 'Thử lên bé'}
                    </button>
                    <button
                      type="button"
                      data-buy-btn="true"
                      onClick={() => onAddToCart(product, currentSize, breed)}
                      className="py-2 px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Thêm vào giỏ
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {filteredProducts.length === 0 && (
            <div className="bg-white/95 rounded-md border border-[#CFECE6] p-8 text-center space-y-2">
              <p className="font-display text-lg font-bold text-[#102A28]">
                Không tìm thấy sản phẩm phù hợp
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategoryTab('all');
                  setSearchTerm('');
                }}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Xem tất cả {products.length} phụ kiện
              </button>
            </div>
          )}
        </div>
      </div>
        </>
      )}
    </section>
  );
};
