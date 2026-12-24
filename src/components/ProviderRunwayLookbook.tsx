import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  ServiceProvider,
  TimeSlot,
  TreatmentHourTier,
  VaccineAgeStage,
  VaccineOption,
  VetServiceCategory,
} from '../types/petCare';
import { getTreatmentTierForTime } from '../data/petCareData';
import {
  formatDateVi,
  formatVnd,
  isSlotPassedInVietnam,
  VietnamNowInfo,
} from '../utils/formatters';

interface ProviderRunwayLookbookProps {
  providers: ServiceProvider[];
  roleTab: 'vet' | 'sitter';
  vetCategory: VetServiceCategory;
  emergencyMode: boolean;
  browseDate: string;
  vnNow: VietnamNowInfo;
  selectedVaccine: VaccineOption;
  selectedAgeStageObj: VaccineAgeStage;
  activeBrowseTreatmentTier: TreatmentHourTier;
  treatmentDurationHours: number;
  onViewProfile: (provider: ServiceProvider) => void;
  onBookProvider: (provider: ServiceProvider) => void;
  onSlotClick: (provider: ServiceProvider, slot: TimeSlot) => void;
  onSwitchToGrid?: () => void;
}

// 7-stop depth interpolation table inspired by runway lookbook depth mechanics
// Depth d ranges from -1 (exiting front-right) to 5 (deep distance haze on the left)
const DEPTH_X = [1.16, 0.725, 0.485, 0.34, 0.23, 0.145, 0.08];
const DEPTH_FLOOR_Y = [1.02, 0.875, 0.79, 0.725, 0.675, 0.64, 0.615];
const DEPTH_HEIGHT = [0.98, 0.72, 0.51, 0.385, 0.295, 0.228, 0.172];
const DEPTH_BLUR = [0, 0, 1.3, 3.6, 7.2, 11, 15.5];
const DEPTH_OPACITY = [1, 1, 1, 0.96, 0.84, 0.52, 0];

const PORTRAIT_ASPECT = 0.82; // width / height ratio suited for studio square head-and-shoulders portraits
const BASE_STAGE_WIDTH = 760;
const BASE_STAGE_HEIGHT = 560;
const MOBILE_BREAKPOINT = 860;

function wrapMod(value: number, n: number): number {
  if (n <= 0) return 0;
  return ((value % n) + n) % n;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sampleTable(table: number[], depth: number): number {
  const k = clamp(depth + 1, 0, table.length - 1);
  const idx = Math.floor(k);
  const next = Math.min(idx + 1, table.length - 1);
  const t = k - idx;
  return table[idx] + (table[next] - table[idx]) * t;
}

function padIndex(num: number): string {
  return num < 10 ? `0${num}` : `${num}`;
}

function getProviderPriceSummary(
  provider: ServiceProvider,
  vetCategory: VetServiceCategory,
  selectedVaccine: VaccineOption,
  selectedAgeStageObj: VaccineAgeStage,
  activeBrowseTreatmentTier: TreatmentHourTier,
  treatmentDurationHours: number,
): { mainPrice: string; unitLabel: string; subNote: string } {
  if (provider.role === 'vet' && vetCategory === 'vaccine') {
    return {
      mainPrice: formatVnd(selectedVaccine.priceVnd),
      unitLabel: `/ mũi (${selectedAgeStageObj.label})`,
      subNote: selectedVaccine.name,
    };
  }
  if (provider.role === 'vet' && vetCategory === 'treatment') {
    const total = Math.round(
      (provider.priceVnd + activeBrowseTreatmentTier.surchargeVnd) * treatmentDurationHours,
    );
    return {
      mainPrice: formatVnd(total),
      unitLabel: `/ ${treatmentDurationHours}h (${activeBrowseTreatmentTier.shortLabel})`,
      subNote: `Đơn giá chuẩn ${formatVnd(provider.priceVnd)}/giờ`,
    };
  }
  return {
    mainPrice: formatVnd(provider.priceVnd),
    unitLabel: '/ lượt',
    subNote: provider.priceNote,
  };
}

const PortraitFallback: React.FC<{
  provider: ServiceProvider;
  className?: string;
  compact?: boolean;
}> = ({ provider, className = '', compact = false }) => {
  const initials = provider.name
    .replace(/^BS\.\s*/i, '')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <div
      style={{ backgroundColor: provider.avatarColor || '#E6F8F4' }}
      className={`flex flex-col items-center justify-center text-[#0F766E] select-none ${className}`}
    >
      <div
        style={{ backgroundColor: provider.avatarAccent || '#0F766E' }}
        className={`${
          compact ? 'w-8 h-8 text-xs' : 'w-20 h-20 text-2xl'
        } rounded-full flex items-center justify-center text-white font-display font-bold shadow-sm`}
      >
        {initials}
      </div>
      {!compact && (
        <p className="mt-3 px-4 text-center font-display text-base font-bold text-[#102A28]">
          {provider.name}
        </p>
      )}
    </div>
  );
};

export const ProviderRunwayLookbook: React.FC<ProviderRunwayLookbookProps> = ({
  providers,
  roleTab,
  vetCategory,
  emergencyMode,
  browseDate,
  vnNow,
  selectedVaccine,
  selectedAgeStageObj,
  activeBrowseTreatmentTier,
  treatmentDurationHours,
  onViewProfile,
  onBookProvider,
  onSlotClick,
  onSwitchToGrid,
}) => {
  const count = providers.length;
  const providerKey = useMemo(() => providers.map((p) => p.id).join('|'), [providers]);
  const counterDigits = useMemo(() => {
    const base = providers.map((_, idx) => padIndex(idx + 1));
    return [...base, padIndex(1)];
  }, [providers]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const figureRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const shadowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const railCardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const counterTrackRef = useRef<HTMLDivElement | null>(null);

  const pRef = useRef<number>(0);
  const targetRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const wheelLockUntilRef = useRef<number>(0);
  const wheelAccumRef = useRef<number>(0);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startRound: number;
    startTarget: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startRound: 0,
    startTarget: 0,
    moved: false,
  });

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isMobileLayout, setIsMobileLayout] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= MOBILE_BREAKPOINT : false,
  );
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  // Sync reduced motion & viewport breakpoint
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotion = () => setPrefersReducedMotion(mq.matches);
    mq.addEventListener?.('change', handleMotion);

    const updateLayout = () => {
      const width = containerRef.current?.clientWidth || window.innerWidth;
      setIsMobileLayout(width < 780 || window.innerWidth <= MOBILE_BREAKPOINT);
    };
    updateLayout();
    window.addEventListener('resize', updateLayout);
    return () => {
      mq.removeEventListener?.('change', handleMotion);
      window.removeEventListener('resize', updateLayout);
    };
  }, []);

  // Reset position when filtered provider list changes
  useEffect(() => {
    pRef.current = 0;
    targetRef.current = 0;
    setActiveIndex(0);
  }, [providerKey]);

  // Core render loop using compositor-only transform/opacity/filter
  const renderScene = useCallback(
    (p: number) => {
      if (count === 0) return;
      const stage = stageRef.current;
      const rail = railRef.current;
      if (!stage) return;

      const stageW = stage.clientWidth || BASE_STAGE_WIDTH;
      const stageH = stage.clientHeight || BASE_STAGE_HEIGHT;
      const scaleFactor = Math.min(stageW / BASE_STAGE_WIDTH, stageH / BASE_STAGE_HEIGHT);

      // Compute depth positions for each specialist portrait
      for (let i = 0; i < count; i++) {
        const fig = figureRefs.current[i];
        const shadow = shadowRefs.current[i];
        if (!fig) continue;

        let depth = 0;
        if (count === 1) {
          depth = 0;
        } else if (count === 2) {
          let rel = wrapMod(i - p, 2);
          if (rel > 1.35) rel -= 2;
          depth = rel;
        } else if (count === 3) {
          let rel = wrapMod(i - p, 3);
          if (rel > 2.15) rel -= 3;
          depth = rel;
        } else {
          let rel = wrapMod(i - p, count);
          if (rel > count - 1) rel -= count;
          depth = rel;
        }

        let centerX: number;
        let floorY: number;
        let cardH: number;
        let blurPx: number;
        let opacity: number;

        if (count === 1) {
          centerX = stageW * 0.5;
          floorY = stageH * 0.875;
          cardH = stageH * 0.74;
          blurPx = 0;
          opacity = 1;
        } else if (count === 2) {
          // Graceful 2-card depth staging
          centerX = stageW * (0.64 - depth * 0.28);
          floorY = stageH * (0.875 - depth * 0.08);
          cardH = stageH * (0.72 - depth * 0.2);
          blurPx = depth > 0.2 ? (depth - 0.2) * 2.2 : 0;
          opacity = clamp(1 - Math.max(0, depth - 0.9) * 0.8, 0.25, 1);
        } else {
          centerX = sampleTable(DEPTH_X, depth) * stageW;
          floorY = sampleTable(DEPTH_FLOOR_Y, depth) * stageH;
          cardH = sampleTable(DEPTH_HEIGHT, depth) * stageH;
          blurPx = sampleTable(DEPTH_BLUR, depth) * Math.max(0.75, scaleFactor);
          opacity = sampleTable(DEPTH_OPACITY, depth);
        }

        const baseCardH = Math.max(180, stageH * 0.74);
        const baseCardW = baseCardH * PORTRAIT_ASPECT;
        const scale = cardH / baseCardH;
        const x = centerX - (baseCardW * scale) / 2;
        const y = floorY - baseCardH * scale;
        const compensatedBlur = blurPx > 0.12 && scale > 0.05 ? blurPx / scale : 0;
        const zIndex = Math.max(2, 24 - Math.round(depth * 3));

        fig.style.width = `${baseCardW}px`;
        fig.style.height = `${baseCardH}px`;
        fig.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        fig.style.opacity = opacity.toFixed(3);
        fig.style.filter = compensatedBlur > 0.15 ? `blur(${compensatedBlur.toFixed(2)}px)` : 'none';
        fig.style.zIndex = String(zIndex);
        fig.style.pointerEvents = opacity > 0.15 ? 'auto' : 'none';

        if (shadow) {
          const shadowW = baseCardW * scale * 0.92;
          const shadowH = Math.max(10, 18 * scale);
          shadow.style.width = `${shadowW.toFixed(1)}px`;
          shadow.style.height = `${shadowH.toFixed(1)}px`;
          shadow.style.transform = `translate3d(${(centerX - shadowW / 2).toFixed(1)}px, ${(floorY - shadowH * 0.35).toFixed(1)}px, 0)`;
          shadow.style.opacity = (opacity * 0.45).toFixed(3);
          shadow.style.zIndex = String(Math.max(1, zIndex - 1));
        }
      }

      // Synchronize rolling look index number (bottom-left)
      const wrappedIndex = wrapMod(p, count);
      const rounded = wrapMod(Math.round(p), count);
      if (counterTrackRef.current) {
        const lineH = 44;
        counterTrackRef.current.style.transform = `translate3d(0, ${(-wrappedIndex * lineH).toFixed(2)}px, 0)`;
      }
      setActiveIndex((prev) => (prev === rounded ? prev : rounded));

      // Synchronize looping right rail (desktop vertical / mobile horizontal)
      if (!rail) return;
      const railW = rail.clientWidth;
      const railH = rail.clientHeight;
      if (railW <= 0 || railH <= 0) return;

      const visibleSlots = isMobileLayout ? Math.min(2, count) : Math.min(3, count);
      if (isMobileLayout) {
        const cardW = railW / Math.max(1, visibleSlots === 1 ? 1 : 1.15);
        const totalW = count * cardW;
        for (let i = 0; i < count; i++) {
          const card = railCardRefs.current[i];
          if (!card) continue;
          let x = count === 1 ? 0 : wrapMod(i * cardW - p * cardW, totalW);
          if (count > 1 && x > totalW - cardW) x -= totalW;
          card.style.width = `${cardW.toFixed(1)}px`;
          card.style.height = `${railH}px`;
          card.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
          card.style.opacity = '1';
        }
      } else {
        const cardH = railH / Math.max(1, visibleSlots);
        const totalH = count * cardH;
        for (let i = 0; i < count; i++) {
          const card = railCardRefs.current[i];
          if (!card) continue;
          let y = count === 1 ? 0 : wrapMod(i * cardH - p * cardH, totalH);
          if (count > 1 && y > totalH - cardH) y -= totalH;
          card.style.width = `${railW}px`;
          card.style.height = `${cardH.toFixed(1)}px`;
          card.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
          card.style.opacity = '1';
        }
      }
    },
    [count, isMobileLayout],
  );

  // Drive RAF exponential chase toward targetRef
  useEffect(() => {
    if (count === 0) return;

    const tick = (now: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = now;
      const dt = Math.min(50, Math.max(0, now - lastTimeRef.current));
      lastTimeRef.current = now;

      const diff = targetRef.current - pRef.current;
      if (prefersReducedMotion || Math.abs(diff) < 0.0004) {
        pRef.current = targetRef.current;
      } else {
        pRef.current += diff * (1 - Math.exp(-dt * 0.0108));
      }

      renderScene(pRef.current);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    lastTimeRef.current = 0;
    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [count, prefersReducedMotion, renderScene]);

  const stepBy = useCallback(
    (delta: number) => {
      if (count <= 1) return;
      targetRef.current = Math.round(targetRef.current) + delta;
    },
    [count],
  );

  const jumpToIndex = useCallback(
    (index: number) => {
      if (count <= 1) return;
      const currentWrapped = wrapMod(targetRef.current, count);
      let diff = index - currentWrapped;
      if (diff > count / 2) diff -= count;
      if (diff < -count / 2) diff += count;
      targetRef.current = Math.round(targetRef.current + diff);
    },
    [count],
  );

  // Pointer drag handlers on stage — clamps each swipe to ±1 specialist so user pauses cleanly on each person
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    const baseRound = Math.round(targetRef.current);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startRound: baseRound,
      startTarget: targetRef.current,
      moved: false,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 6) drag.moved = true;
    const stageW = stageRef.current?.clientWidth || BASE_STAGE_WIDTH;
    const rawStep = dx / Math.max(150, stageW * 0.25);
    targetRef.current = drag.startRound + clamp(rawStep, -0.85, 0.85);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || e.pointerId !== drag.pointerId) return;
    drag.active = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
    if (drag.moved) {
      const dx = e.clientX - drag.startX;
      const stepDir = dx > 32 ? 1 : dx < -32 ? -1 : 0;
      targetRef.current = drag.startRound + stepDir;
    } else {
      targetRef.current = drag.startRound;
    }
  };

  // Native non-passive wheel listener: locks strictly 1 specialist per scroll gesture
  useEffect(() => {
    if (count <= 1) return;
    const stageEl = stageRef.current;
    const railEl = railRef.current;

    const handleNativeWheel = (e: WheelEvent) => {
      const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(rawDelta) < 4) return;
      e.preventDefault();

      const now = performance.now();
      if (now < wheelLockUntilRef.current) return;
      wheelAccumRef.current += rawDelta;
      if (Math.abs(wheelAccumRef.current) < 28) return;

      const dir = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      wheelLockUntilRef.current = now + 260;
      targetRef.current = Math.round(targetRef.current) + dir;
    };

    stageEl?.addEventListener('wheel', handleNativeWheel, { passive: false });
    railEl?.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => {
      stageEl?.removeEventListener('wheel', handleNativeWheel);
      railEl?.removeEventListener('wheel', handleNativeWheel);
    };
  }, [count, isMobileLayout, providerKey]);

  // Keyboard navigation
  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      stepBy(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      stepBy(-1);
    }
  };

  if (count === 0) return null;

  const activeProvider = providers[activeIndex] || providers[0];
  const activePrice = getProviderPriceSummary(
    activeProvider,
    vetCategory,
    selectedVaccine,
    selectedAgeStageObj,
    activeBrowseTreatmentTier,
    treatmentDurationHours,
  );

  return (
    <div ref={containerRef} className="space-y-4">
      {/* Compact Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm text-[#4E6B68] min-w-0">
          <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0F766E] shrink-0" />
          <span className="leading-snug">
            Lướt từng người để dừng xem kỹ thông tin{' '}
            <strong className="text-[#102A28]">
              {roleTab === 'vet' ? 'bác sĩ thú y' : 'chuyên viên chăm sóc'}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {count > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepBy(-1)}
                aria-label="Xem người trước"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#CFECE6] bg-white hover:border-[#0F766E] hover:bg-[#F2FBF8] text-[#102A28] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepBy(1)}
                aria-label="Xem người tiếp theo"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#CFECE6] bg-white hover:border-[#0F766E] hover:bg-[#F2FBF8] text-[#102A28] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {onSwitchToGrid && (
            <button
              type="button"
              onClick={onSwitchToGrid}
              className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] hover:bg-[#F2FBF8] text-[11px] sm:text-sm font-semibold text-[#102A28] inline-flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0F766E]" />
              <span>Dạng lưới</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Runway Split Container */}
      <div className="relative z-0 isolate rounded-md border border-[#CFECE6] bg-white overflow-hidden shadow-sm shadow-teal-900/5">
        <div
          className={`flex ${isMobileLayout ? 'flex-col' : 'flex-row items-stretch'} relative`}
        >
          {/* Left: Receding Depth Runway Stage */}
          <div
            ref={stageRef}
            tabIndex={0}
            role="region"
            aria-label="Sân khấu duyệt chân dung bác sĩ và chuyên viên"
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            onKeyDown={handleStageKeyDown}
            className={`relative z-0 isolate flex-1 overflow-hidden select-none touch-pan-y focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F766E] ${
              isMobileLayout ? 'h-[390px] sm:h-[440px]' : 'h-[580px] lg:h-[620px]'
            } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{
              background:
                'linear-gradient(180deg, #E8F6F2 0%, #F4FBF9 58%, #FFFFFF 76%, #EDF7F4 100%)',
            }}
          >
            {/* Subtle Floor Horizon Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-[21%] h-px bg-gradient-to-r from-transparent via-[#B7E1D7] to-transparent"
            />

            {/* Top-left quiet stage label */}
            <div className="pointer-events-none absolute top-4 left-4 sm:top-5 sm:left-6 z-30 max-w-[260px]">
              <p className="text-xs font-medium text-[#4E6B68]">
                {roleTab === 'vet' ? 'Đội ngũ Bác sĩ Thú y' : 'Đội ngũ Chuyên viên Chăm sóc'}
                {emergencyMode ? ' · Trực 24/7' : ''}
              </p>
              <p className="font-display text-lg sm:text-xl font-bold text-[#102A28] leading-tight mt-0.5 truncate">
                {activeProvider.name}
              </p>
            </div>

            {/* Portraits in Depth Line */}
            {providers.map((provider, i) => {
              const isFront = i === activeIndex;
              const imgFailed = failedImages[provider.id];
              return (
                <React.Fragment key={provider.id}>
                  {/* Floor elliptical shadow */}
                  <div
                    ref={(el) => {
                      shadowRefs.current[i] = el;
                    }}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-0 rounded-full"
                    style={{
                      background:
                        'radial-gradient(ellipse at center, rgba(16,42,40,0.22) 0%, rgba(16,42,40,0.06) 52%, transparent 78%)',
                    }}
                  />

                  {/* Portrait card */}
                  <button
                    ref={(el) => {
                      figureRefs.current[i] = el;
                    }}
                    type="button"
                    aria-label={
                      isFront
                        ? `Xem hồ sơ ${provider.name}`
                        : `Chuyển tới ${provider.name}`
                    }
                    onClick={(e) => {
                      if (dragStateRef.current.moved) {
                        e.preventDefault();
                        return;
                      }
                      if (isFront) {
                        onViewProfile(provider);
                      } else {
                        jumpToIndex(i);
                      }
                    }}
                    style={{ transformOrigin: '0 0', willChange: 'transform, opacity, filter' }}
                    className={`absolute top-0 left-0 rounded-md overflow-hidden border bg-white text-left shadow-xl shadow-teal-950/12 focus:outline-none ${
                      isFront
                        ? 'border-[#0F766E]/60 ring-1 ring-[#0F766E]/15'
                        : 'border-[#CFECE6]'
                    }`}
                  >
                    <div className="relative w-full h-full bg-[#F4FBF9]">
                      {provider.avatarUrl && !imgFailed ? (
                        <img
                          src={provider.avatarUrl}
                          alt={`Chân dung ${provider.name}`}
                          draggable={false}
                          referrerPolicy="no-referrer"
                          decoding="async"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [provider.id]: true }))
                          }
                          className="w-full h-full object-cover object-top pointer-events-none"
                        />
                      ) : (
                        <PortraitFallback provider={provider} className="w-full h-full" />
                      )}

                      {/* Bottom measured contrast scrim with identity caption */}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0C2623]/90 via-[#0C2623]/52 to-transparent px-4 pt-12 pb-3.5 text-white">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#CCFBF1]">
                          {provider.verified && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
                          <span className="truncate">
                            {provider.experienceYears} năm KN
                            {provider.is247 ? ' · Trực 24/7' : ''}
                          </span>
                        </div>
                        <p className="font-display text-lg font-bold leading-tight truncate mt-0.5">
                          {provider.name}
                        </p>
                        <p className="text-xs text-white/85 truncate mt-0.5">
                          {provider.title}
                        </p>
                      </div>
                    </div>
                  </button>
                </React.Fragment>
              );
            })}

            {/* Bottom-left Rolling Look Index Number + Quick Action */}
            <div className="absolute bottom-4 left-4 sm:bottom-5 sm:left-6 z-30 flex items-end gap-4">
              <div className="pointer-events-none flex items-baseline gap-1.5 text-[#102A28]">
                <div className="h-[44px] overflow-hidden">
                  <div
                    ref={counterTrackRef}
                    className="flex flex-col font-display text-[38px] font-extrabold leading-[44px] tabular-nums tracking-tight"
                    style={{ willChange: 'transform' }}
                  >
                    {counterDigits.map((digit, idx) => (
                      <span key={`${digit}-${idx}`} className="h-[44px] block">
                        {digit}
                      </span>
                    ))}
                  </div>
                </div>
                <span className="font-display text-base font-semibold text-[#4E6B68] tabular-nums mb-1">
                  / {padIndex(count)}
                </span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onViewProfile(activeProvider);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="mb-1 px-3.5 py-2 rounded-xl bg-white/95 hover:bg-[#0F766E] text-[#102A28] hover:text-white border border-[#CFECE6] hover:border-[#0F766E] text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                Xem hồ sơ
              </button>
            </div>

          </div>

          {/* Right (Desktop) / Bottom (Mobile): Synchronized Looping Vertical Specialist Rail */}
          <aside
            ref={railRef}
            aria-label="Danh sách bác sĩ, chuyên viên và bảng giá"
            className={`relative z-10 isolate overflow-hidden bg-white shrink-0 ${
              isMobileLayout
                ? 'w-full h-[214px] border-t border-[#CFECE6]'
                : 'w-[348px] lg:w-[382px] xl:w-[404px] h-[580px] lg:h-[620px] border-l border-[#CFECE6]'
            }`}
          >
            {providers.map((provider, i) => {
              const isSelected = i === activeIndex;
              const price = getProviderPriceSummary(
                provider,
                vetCategory,
                selectedVaccine,
                selectedAgeStageObj,
                activeBrowseTreatmentTier,
                treatmentDurationHours,
              );
              const imgFailed = failedImages[provider.id];
              const isOdd = i % 2 === 1;

              return (
                <div
                  key={provider.id}
                  ref={(el) => {
                    railCardRefs.current[i] = el;
                  }}
                  style={{ willChange: 'transform' }}
                  onClick={() => {
                    if (!isSelected) jumpToIndex(i);
                  }}
                  className={`absolute top-0 left-0 flex flex-col justify-between transition-colors ${
                    isMobileLayout
                      ? 'p-3 border-r border-[#DCEFE9]'
                      : 'px-5 py-4 border-b border-[#DCEFE9]'
                  } ${
                    isSelected
                      ? 'bg-[#E5F7F2] ring-2 ring-inset ring-[#0F766E]/45'
                      : isOdd
                        ? 'bg-[#FFFFFF] hover:bg-[#F5FBF9] cursor-pointer'
                        : 'bg-[#F5FBF9] hover:bg-[#ECF8F4] cursor-pointer'
                  }`}
                >
                  {/* Top: Index + Avatar + Identity */}
                  <div className="min-w-0">
                    <div className="flex items-start gap-3">
                      <div className="relative w-12 h-14 rounded-md overflow-hidden border border-[#CFECE6] bg-[#F4FBF9] shrink-0">
                        {provider.avatarUrl && !imgFailed ? (
                          <img
                            src={provider.avatarUrl}
                            alt={`Ảnh ${provider.name}`}
                            referrerPolicy="no-referrer"
                            decoding="async"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [provider.id]: true }))
                            }
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <PortraitFallback provider={provider} compact className="w-full h-full" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#4E6B68]">
                          <span className="truncate flex items-center gap-1 font-semibold text-[#047857]">
                            {provider.verified && (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                Đã xác minh
                              </>
                            )}
                            {provider.is247 && (
                              <span className="text-[#C81E2B]">
                                {provider.verified ? '· ' : ''}24/7
                              </span>
                            )}
                          </span>
                          <span className="font-display font-bold text-[#0F766E] tabular-nums shrink-0">
                            {padIndex(i + 1)}
                          </span>
                        </div>

                        <h3 className="font-display text-base font-bold text-[#102A28] leading-snug truncate mt-0.5">
                          {provider.name}
                        </h3>
                        <p className="text-xs font-medium text-[#0F766E] line-clamp-1">
                          {provider.specialty}
                        </p>
                      </div>
                    </div>

                    {/* Unboxed Clean Metadata Row */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#4E6B68]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#102A28] tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                        {provider.rating} ({provider.reviewCount})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 truncate max-w-[165px]">
                        <MapPin className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                        <span className="truncate">{provider.districts.slice(0, 2).join(', ')}</span>
                      </span>
                      {!isMobileLayout && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                            {provider.etaMinutes}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Bottom: Existing Pricing & Select/Book Actions */}
                  <div className="mt-2.5 pt-2.5 border-t border-[#D6ECE6] flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-lg sm:text-xl font-bold text-[#0F766E] tabular-nums leading-tight">
                        {price.mainPrice}{' '}
                        <span className="text-[11px] font-normal text-[#4E6B68]">
                          {price.unitLabel}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#4E6B68] truncate mt-0.5">
                        {price.subNote}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isMobileLayout && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewProfile(provider);
                          }}
                          className="px-2.5 py-2 rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] hover:bg-[#F2FBF8] text-xs font-semibold text-[#102A28] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Hồ sơ
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onBookProvider(provider);
                        }}
                        className={`px-3 py-2 rounded-xl text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          emergencyMode && provider.is247
                            ? 'bg-[#C81E2B] hover:bg-[#A81622]'
                            : 'bg-[#0F766E] hover:bg-[#115E59]'
                        }`}
                      >
                        {emergencyMode ? 'Đặt ngay' : 'Chọn lịch'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </aside>
        </div>
      </div>

      {/* Active Specialist Detail & Quick Slot Strip (pulses cleanly whenever locked on a specialist) */}
      <div
        key={activeProvider.id}
        className="rounded-xl border-2 border-[#7ED8C8] bg-[#F7FDFA] p-3.5 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4 phc-card-lock"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-[#4E6B68]">
            <span className="font-bold text-[#0F766E]">
              Đang dừng ở ({padIndex(activeIndex + 1)}/{padIndex(count)}): {activeProvider.name}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {activeProvider.rating} sao ({activeProvider.reviewCount} đánh giá)
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeProvider.etaMinutes}</span>
          </div>
          <p className="text-xs sm:text-sm text-[#102A28] mt-1 leading-relaxed line-clamp-2">
            {activeProvider.bio}
          </p>

          {/* Quick time slots for browseDate */}
          <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-[#4E6B68] tabular-nums w-full sm:w-auto">
              Khung giờ ngày {formatDateVi(browseDate)}:
            </span>
            {activeProvider.slots.map((slot) => {
              const isPast = isSlotPassedInVietnam(slot.time, browseDate, vnNow);
              const slotTier = getTreatmentTierForTime(slot.time);
              const isPeakSlot =
                activeProvider.role === 'vet' &&
                vetCategory === 'treatment' &&
                slotTier.surchargeVnd > 0;
              return (
                <button
                  key={slot.time}
                  type="button"
                  disabled={isPast}
                  onClick={() => onSlotClick(activeProvider, slot)}
                  className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-semibold tabular-nums transition-colors border ${
                    isPast
                      ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                      : slot.isBooked
                        ? 'bg-slate-50 text-[#64748B] border-slate-200 line-through hover:bg-[#FFF8EB] hover:border-[#FCD34D] cursor-pointer'
                        : slot.period === 'Đêm 24/7'
                          ? 'bg-[#FFF5F5] text-[#C81E2B] border-[#FFD6D9] hover:bg-[#C81E2B] hover:text-white cursor-pointer'
                          : isPeakSlot
                            ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A] hover:bg-[#F59E0B] hover:text-white cursor-pointer'
                            : 'bg-[#F2FBF8] text-[#102A28] border-[#CFECE6] hover:bg-[#0F766E] hover:border-[#0F766E] hover:text-white cursor-pointer'
                  }`}
                >
                  {slot.time}
                  {isPast
                    ? ' · Đã qua'
                    : slot.isBooked
                      ? ' · Kín'
                      : isPeakSlot
                        ? slotTier.id === 'peak_night'
                          ? ' · Đêm 24/7'
                          : ' · Cao điểm'
                        : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary Price + Primary CTA */}
        <div className="shrink-0 flex flex-wrap sm:flex-nowrap lg:flex-col items-center lg:items-end justify-between gap-2.5 sm:gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[#CBECE3] lg:pl-5 w-full lg:w-auto">
          <div className="lg:text-right">
            <p className="font-display text-lg sm:text-2xl font-bold text-[#0F766E] tabular-nums leading-tight">
              {activePrice.mainPrice}
            </p>
            <p className="text-[11px] sm:text-xs text-[#4E6B68] mt-0.5">{activePrice.unitLabel}</p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => onViewProfile(activeProvider)}
              className="px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-lg sm:rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] hover:bg-[#F2FBF8] text-xs sm:text-sm font-semibold text-[#102A28] transition-colors cursor-pointer whitespace-nowrap"
            >
              Xem hồ sơ
            </button>
            <button
              type="button"
              onClick={() => onBookProvider(activeProvider)}
              className={`px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-lg sm:rounded-xl text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                emergencyMode && activeProvider.is247
                  ? 'bg-[#C81E2B] hover:bg-[#A81622]'
                  : 'bg-[#0F766E] hover:bg-[#115E59]'
              }`}
            >
              {emergencyMode ? 'Đặt khẩn cấp' : 'Đặt lịch ngay'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
