import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import { AccessoryId, ProductItem } from '../types/petCare';
import { formatVnd } from '../utils/formatters';

interface ShopProductRingShowcaseProps {
  products: ProductItem[];
  equipped: AccessoryId[];
  onSelectForPurchase: (product: ProductItem) => void;
}

const BASE_W = 1200;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function padTwo(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export const ShopProductRingShowcase: React.FC<ShopProductRingShowcaseProps> = ({
  products,
  equipped,
  onSelectForPurchase,
}) => {
  const [frontIndex, setFrontIndex] = useState<number>(0);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const shadowRef = useRef<HTMLDivElement | null>(null);

  const count = products.length;
  const step = count > 0 ? (Math.PI * 2) / count : 1;

  // Mutable physics state for butter-smooth 60fps animation without re-renders
  const animRef = useRef({
    base: 0,
    targetBase: null as number | null,
    dragging: false,
    pointerId: -1,
    lastClientX: 0,
    startClientX: 0,
    moved: 0,
    velocity: 0,
    fling: 0,
    paused: false,
    hovered: false,
    enteredAt: 0,
    lastFrame: 0,
    frontIdx: 0,
  });

  useEffect(() => {
    animRef.current.paused = isPaused;
  }, [isPaused]);

  useEffect(() => {
    animRef.current.hovered = hoverIndex !== null;
  }, [hoverIndex]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => setPrefersReducedMotion(mq.matches);
    mq.addEventListener?.('change', onMotion);

    const onResize = () => {
      const w = stageRef.current?.clientWidth || window.innerWidth;
      setIsMobile(w < 720 || window.innerWidth < 768);
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => {
      mq.removeEventListener?.('change', onMotion);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Rotate smoothly so product index i moves to front (cos = 1 => theta ≡ 0 mod 2π)
  const focusProductOnRing = useCallback(
    (idx: number) => {
      const st = animRef.current;
      const desiredMod = -idx * step;
      const current = st.base;
      let delta = (desiredMod - current) % (Math.PI * 2);
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      st.fling = 0;
      st.targetBase = current + delta;
    },
    [step],
  );

  // Main RAF 3D elliptical orbit showing ALL products simultaneously
  useEffect(() => {
    if (count === 0) return;
    let rafId = 0;
    animRef.current.enteredAt = performance.now();
    animRef.current.lastFrame = performance.now();

    const tick = (now: number) => {
      const st = animRef.current;
      const dtMs = Math.min(50, Math.max(0, now - st.lastFrame));
      const dt = dtMs / 1000;
      st.lastFrame = now;

      if (!st.dragging && !document.hidden) {
        if (st.targetBase !== null) {
          const diff = st.targetBase - st.base;
          st.base += diff * Math.min(1, dt * 8.5);
          if (Math.abs(diff) < 0.002) {
            st.base = st.targetBase;
            st.targetBase = null;
          }
        } else if (Math.abs(st.fling) > 0.0004) {
          st.base += st.fling * (dtMs / 16.67);
          st.fling *= Math.pow(0.92, dt * 60);
        } else if (!prefersReducedMotion && !st.paused && !st.hovered) {
          // Gentle continuous orbit (completes 1 item step every ~2.6s so all 24 glide clearly)
          st.base -= (step / 2.6) * dt;
        }
      }

      const stage = stageRef.current;
      if (stage) {
        const sw = stage.clientWidth || BASE_W;
        const sh = stage.clientHeight || 400;
        const mobile = sw < 720 || window.innerWidth < 768;

        // Wide elliptical orbit separating front and back arcs vertically so all 24 photos stay visible
        const cx = sw * 0.5;
        const cy = mobile ? sh * 0.42 : sh * 0.42;
        const rx = mobile ? Math.min(sw * 0.43, 210) : Math.min(sw * 0.445, 515);
        const ry = mobile ? 66 : 92;
        const cardW = mobile ? 104 : 148;
        const cardH = mobile ? 104 : 148;
        const entranceMs = prefersReducedMotion ? 2000 : now - st.enteredAt;

        let bestCos = -2;
        let bestIdx = 0;

        for (let i = 0; i < count; i++) {
          const el = itemRefs.current[i];
          if (!el) continue;

          const theta = st.base + i * step;
          const c = Math.cos(theta); // 1 = front, -1 = back
          const s = Math.sin(theta); // -1 = left, +1 = right
          const depth = (1 + c) / 2; // 0 (back) -> 1 (front)

          if (c > bestCos) {
            bestCos = c;
            bestIdx = i;
          }

          // Smooth elliptical coordinates (back items rise cleanly above front arc so every image shows!)
          const tx = cx + rx * s;
          const ty = cy + ry * c - (1 - depth) * (mobile ? 18 : 26);

          // Scale smoothly from crisp miniature at back to spotlight card at front
          const scale = mobile
            ? 0.44 + 0.64 * Math.pow(depth, 1.35)
            : 0.42 + 0.72 * Math.pow(depth, 1.35);

          // Subtle fanning tilt along the ellipse curve
          const rot = (mobile ? 8 : 10) * s * (0.4 + 0.6 * depth);

          // Smooth entrance stagger
          const enterRaw = clamp((entranceMs - (1 - depth) * 260) / 720, 0, 1);
          const enterEase = 1 - Math.pow(1 - enterRaw, 3);

          // Keep even the farthest back cards clearly visible (0.42 -> 1.0)
          const op = (0.42 + 0.58 * Math.pow(depth, 0.8)) * enterEase;
          const z = Math.round(depth * 30) + 2;

          el.style.width = `${cardW}px`;
          el.style.height = `${cardH}px`;
          el.style.marginLeft = `${-cardW / 2}px`;
          el.style.marginTop = `${-cardH / 2}px`;
          el.style.transform = `translate3d(${tx.toFixed(1)}px, ${(ty + (1 - enterEase) * 24).toFixed(1)}px, 0) scale(${(scale * (0.94 + 0.06 * enterEase)).toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;
          el.style.opacity = op.toFixed(3);
          el.style.zIndex = String(z);
        }

        if (bestIdx !== st.frontIdx) {
          st.frontIdx = bestIdx;
          setFrontIndex(bestIdx);
        }

        if (shadowRef.current) {
          const shadowW = mobile ? sw * 0.78 : Math.min(760, sw * 0.68);
          shadowRef.current.style.width = `${shadowW.toFixed(1)}px`;
          shadowRef.current.style.transform = `translate3d(${(cx - shadowW / 2).toFixed(1)}px, ${(cy + ry + cardH * 0.44).toFixed(1)}px, 0)`;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [count, step, prefersReducedMotion]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const st = animRef.current;
    st.dragging = true;
    st.targetBase = null;
    st.pointerId = e.pointerId;
    st.lastClientX = e.clientX;
    st.startClientX = e.clientX;
    st.moved = 0;
    st.velocity = 0;
    st.fling = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = animRef.current;
    if (!st.dragging || e.pointerId !== st.pointerId) return;
    const dx = e.clientX - st.lastClientX;
    st.lastClientX = e.clientX;
    st.moved = Math.max(st.moved, Math.abs(e.clientX - st.startClientX));
    if (st.moved > 6 && !e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setIsDragging(true);
    }
    if (st.moved > 6) {
      const sw = stageRef.current?.clientWidth || BASE_W;
      const dTheta = dx / Math.max(200, sw * 0.36);
      st.base += dTheta;
      st.velocity = st.velocity * 0.6 + dTheta * 0.4;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = animRef.current;
    if (!st.dragging || e.pointerId !== st.pointerId) return;
    st.dragging = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
    if (st.moved > 6) {
      st.fling = clamp(st.velocity, -0.09, 0.09);
    }
  };

  const stepRing = useCallback(
    (dir: 1 | -1) => {
      const nextIdx = (animRef.current.frontIdx + dir + count) % count;
      focusProductOnRing(nextIdx);
    },
    [count, focusProductOnRing],
  );

  const displayIdx = hoverIndex !== null ? hoverIndex : frontIndex;
  const displayProduct = products[displayIdx] || products[0];

  return (
    <div className="mb-6 relative z-0 isolate rounded-md border border-[#CFECE6] overflow-hidden shadow-[0_18px_42px_-18px_rgba(15,118,110,0.16)] bg-gradient-to-b from-[#EDF8F5] via-[#F7FCFA] to-[#FFFFFF]">
      {/* Top Bar */}
      <div className="px-4 sm:px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#4E6B68]">
          <Sparkles className="w-4 h-4 text-[#0F766E] shrink-0" />
          <span className="font-bold text-[#102A28]">
            Vòng xoay toàn bộ {count} phụ kiện &amp; trang phục
          </span>
          <span className="hidden md:inline" aria-hidden="true">·</span>
          <span className="hidden md:inline">
            Kéo thả để xoay · Nhấn vào bất kỳ món nào để đến mục mua hàng ngay
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Tiếp tục xoay vòng sản phẩm' : 'Tạm dừng xoay vòng sản phẩm'}
            className="px-2.5 py-1.5 rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] text-xs font-semibold text-[#102A28] inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            {isPaused ? (
              <>
                <Play className="w-3.5 h-3.5 text-[#0F766E]" />
                <span className="hidden sm:inline">Xoay tiếp</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 text-[#0F766E]" />
                <span className="hidden sm:inline">Tạm dừng</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => stepRing(-1)}
            aria-label="Xoay sang món trước"
            className="w-8 h-8 rounded-full border border-[#CFECE6] bg-white hover:border-[#0F766E] text-[#102A28] flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => stepRing(1)}
            aria-label="Xoay sang món tiếp theo"
            className="w-8 h-8 rounded-full border border-[#CFECE6] bg-white hover:border-[#0F766E] text-[#102A28] flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive 3D Elliptical Ring Stage — ALL 24 Products */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label={`Vòng xoay tương tác hiển thị tất cả ${count} sản phẩm phụ kiện thú cưng`}
        className={`relative z-0 isolate w-full overflow-hidden select-none touch-pan-y ${
          isMobile ? 'h-[310px]' : 'h-[385px]'
        } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        {/* Soft Elliptical Floor Shadow */}
        <div
          ref={shadowRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-10 rounded-full blur-[4px]"
          style={{
            background:
              'radial-gradient(closest-side, rgba(16,42,40,0.16) 0%, rgba(16,42,40,0.05) 60%, transparent 100%)',
          }}
        />

        {products.map((product, i) => {
          const isFront = i === displayIdx;
          const isEquipped = equipped.includes(product.id);
          const imgFailed = failedImages[product.id];

          return (
            <button
              key={product.id}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              type="button"
              onMouseEnter={() => setHoverIndex(i)}
              onMouseLeave={() => setHoverIndex(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (animRef.current.moved > 6) return;
                onSelectForPurchase(product);
              }}
              aria-label={`Chọn mua ${product.name} - ${formatVnd(product.priceVnd)}`}
              style={{ transformOrigin: 'center center', willChange: 'transform, opacity' }}
              className={`absolute top-0 left-0 rounded-xl overflow-hidden border bg-white text-left shadow-lg shadow-teal-950/12 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] cursor-pointer group ${
                isFront
                  ? 'border-[#0F766E] ring-2 ring-[#0F766E]/25 shadow-xl shadow-teal-950/20'
                  : isEquipped
                    ? 'border-[#0F766E]/75'
                    : 'border-[#CFECE6] hover:border-[#0F766E]'
              }`}
            >
              <div className="relative w-full h-full bg-[#F4FBF9]">
                {product.imageUrl && !imgFailed ? (
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    draggable={false}
                    loading="eager"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                    }
                    className="w-full h-full object-cover pointer-events-none transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center">
                    <span
                      style={{ backgroundColor: product.accentColor }}
                      className="w-8 h-8 rounded-full mb-1 shadow-sm"
                    />
                    <span className="font-display text-[11px] font-bold text-[#102A28] line-clamp-2">
                      {product.name}
                    </span>
                  </div>
                )}

                {isEquipped && (
                  <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#0F766E] text-white flex items-center justify-center shadow-sm">
                    <Check className="w-3 h-3" />
                  </span>
                )}

                {/* Subtle bottom scrim with price on hover or front focus */}
                <div
                  className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0C2623]/88 via-[#0C2623]/45 to-transparent px-2 pt-5 pb-1.5 text-white transition-opacity duration-200 ${
                    isFront ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <p className="font-display text-[11px] font-bold leading-tight truncate">
                    {product.name}
                  </p>
                  <p className="text-[10px] font-semibold text-[#CCFBF1] tabular-nums">
                    {formatVnd(product.priceVnd)}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Front Product Quick-Buy Action Bar */}
      {displayProduct && (
        <div className="px-4 sm:px-6 py-3 border-t border-[#E2F4EF] bg-white/95 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-2xl font-bold text-[#0F766E] tabular-nums shrink-0 leading-none">
              {padTwo(displayIdx + 1)}
              <span className="text-xs font-medium text-[#4E6B68]">/{count}</span>
            </span>
            <span className="w-px h-7 bg-[#CFECE6] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#0F766E] truncate">
                {displayProduct.category}
              </p>
              <p className="font-display text-sm sm:text-base font-bold text-[#102A28] truncate">
                {displayProduct.name} ·{' '}
                <span className="text-[#0F766E] tabular-nums">
                  {formatVnd(displayProduct.priceVnd)}
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Full Gallery Ribbon of ALL 24 Real Product Photos — Click any to jump right to purchase */}
      <div className="px-4 sm:px-6 py-3 border-t border-[#E2F4EF] bg-[#F7FCFA]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-bold text-[#4E6B68]">
            Xem nhanh tất cả {count} mẫu ảnh thật (chạm để đến mục mua ngay)
          </span>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1.5">
          {products.map((p, i) => {
            const active = i === displayIdx;
            const imgFailed = failedImages[p.id];
            return (
              <button
                key={`thumb-${p.id}`}
                type="button"
                onMouseEnter={() => {
                  setHoverIndex(i);
                  focusProductOnRing(i);
                }}
                onMouseLeave={() => setHoverIndex(null)}
                onClick={() => onSelectForPurchase(p)}
                title={`${p.name} — ${formatVnd(p.priceVnd)} (Nhấn để mua ngay)`}
                className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border shrink-0 bg-white cursor-pointer transition-all ${
                  active
                    ? 'border-[#0F766E] ring-2 ring-[#0F766E]/30 -translate-y-0.5 shadow-sm'
                    : 'border-[#CFECE6] hover:border-[#0F766E]'
                }`}
              >
                {p.imageUrl && !imgFailed ? (
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span
                    style={{ backgroundColor: p.accentColor }}
                    className="w-full h-full block"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
