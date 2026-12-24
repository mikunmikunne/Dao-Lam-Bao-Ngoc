import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  ClipboardList,
  LayoutGrid,
  MessageCircleHeart,
  Send,
  Stethoscope,
} from 'lucide-react';
import { AppModule } from '../types/petCare';
import { MeoVangBeoCompactIcon } from './MeoVangBeoCompactIcon';
import homeVetVaccineImg from '../assets/images/home_vet_vaccine_opt.webp';
import homeVetVaccineImgSm from '../assets/images/home_vet_vaccine_sm.webp';
import petVaccineReminderImg from '../assets/images/pet_vaccine_reminder_opt.webp';
import petVaccineReminderImgSm from '../assets/images/pet_vaccine_reminder_sm.webp';
import happyPetsNewClothesImg from '../assets/images/happy_pets_new_clothes_opt.webp';
import happyPetsNewClothesImgSm from '../assets/images/happy_pets_new_clothes_sm.webp';

interface HomeServicesRunwayProps {
  hasOwnPets: boolean;
  petsCount: number;
  onSelectModule: (module: AppModule) => void;
  onOpenEmergencyBooking: () => void;
  onOpenMascotChat: () => void;
  onSwitchToGrid: () => void;
}

interface HomeServiceItem {
  id: string;
  indexLabel: string;
  title: string;
  caption: string;
  metaText: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  imageUrl?: string;
  imageSrcSet?: string;
  imageAlt?: string;
  imagePositionClass?: string;
  isChatPreview?: boolean;
  onPrimaryAction: () => void;
}

// Larger Nora Valle-inspired infinite 3D cover-flow drum constants with crisp per-service snap detent
const COVER_SIZE = 336;
const DRUM_RADIUS = 815;
const PERSPECTIVE_DIST = 1680;
const SLOT_COUNT = 12;
const ANGLE_STEP = 30; // 360 / 12
const REST_ANGLE = 30; // Exact slot 1 dead-center facing user so every detent locks squarely
const LOAD_OFFSET = 30;
const WHEEL_PX_PER_COVER = 350;
const SPRING_OMEGA = 11.2;

const snapToSlotAngle = (angleDeg: number) => Math.round(angleDeg / ANGLE_STEP) * ANGLE_STEP;

// Drum order repeating our 4 core services across 12 faces seamlessly (no adjacent duplicates)
const DRUM_SERVICE_ORDER = [1, 0, 3, 2, 0, 1, 2, 3, 1, 0, 3, 2];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function wrapMod(value: number, n: number): number {
  return ((value % n) + n) % n;
}

const MiniChatPreview: React.FC<{ isBack?: boolean }> = ({ isBack = false }) => (
  <div
    aria-hidden="true"
    className={`w-full h-full bg-[#F8FCFB] flex flex-col justify-between overflow-hidden ${
      isBack ? 'opacity-90' : ''
    }`}
  >
    <div className="bg-[#0B5D56] text-white px-3 py-2 flex items-center justify-between gap-1.5 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-6 h-6 rounded bg-white flex items-center justify-center shrink-0 overflow-hidden">
          <MeoVangBeoCompactIcon facingRight={true} size={24} />
        </div>
        <span className="text-xs font-bold truncate">Trợ lý Mèo Hồng AI</span>
      </div>
      <span className="w-2 h-2 rounded-full bg-emerald-300 shrink-0" />
    </div>

    <div className="flex-1 px-3 py-2.5 space-y-2 overflow-hidden flex flex-col justify-center">
      <div className="ml-auto max-w-[85%] rounded-md rounded-br-xs bg-[#0B5D56] text-white px-2.5 py-1.5 text-[11px] leading-snug font-medium">
        Bé mèo bỏ ăn, nôn nhẹ thì sao ạ?
      </div>
      <div className="mr-auto max-w-[92%] rounded-md rounded-bl-xs bg-white border border-[#CFECE6] text-[#102A28] px-2.5 py-1.5 text-[11px] leading-snug">
        Meow! Cho bé nhịn ăn 4h, theo dõi thêm nha.
      </div>
    </div>

    <div className="px-3 py-2 border-t border-[#E2F4EF] bg-white flex items-center justify-between gap-2 shrink-0">
      <span className="text-[10.5px] font-medium text-[#24423E] truncate">
        Nhập triệu chứng của bé...
      </span>
      <span className="w-5 h-5 rounded bg-[#0B5D56] text-white flex items-center justify-center shrink-0">
        <Send className="w-3 h-3" />
      </span>
    </div>
  </div>
);

export const HomeServicesRunway: React.FC<HomeServicesRunwayProps> = ({
  hasOwnPets,
  petsCount,
  onSelectModule,
  onOpenMascotChat,
  onSwitchToGrid,
}) => {
  const services: HomeServiceItem[] = useMemo(
    () => [
      {
        id: 'booking',
        indexLabel: '01',
        title: 'Đặt Bác sĩ / Người trông giữ tại nhà',
        caption: '01 — Đặt Bác sĩ / Trông giữ 24/7',
        metaText: 'Khẩn cấp 24/7',
        description:
          'Bác sĩ thú y & chuyên viên chăm sóc tận tâm có mặt tại nhà nhanh chóng trong 15–30 phút.',
        icon: Stethoscope,
        imageUrl: homeVetVaccineImg,
        imageSrcSet: `${homeVetVaccineImgSm} 280w, ${homeVetVaccineImg} 480w`,
        imageAlt: 'Bác sĩ thú y tiêm phòng nhẹ nhàng cho thú cưng tại nhà',
        imagePositionClass: 'object-[center_35%]',
        onPrimaryAction: () => onSelectModule('booking'),
      },
      {
        id: 'profiles',
        indexLabel: '02',
        title: 'Hồ sơ Sức khỏe & Nhắc lịch',
        caption: '02 — Hồ sơ Sức khỏe & Nhắc lịch',
        metaText: hasOwnPets ? `${petsCount} hồ sơ của bạn` : 'Ví dụ mẫu · Bé Bi',
        description:
          'Theo dõi cân nặng, nhật ký triệu chứng 1 chạm và tự động nhắc lịch tiêm phòng định kỳ.',
        icon: ClipboardList,
        imageUrl: petVaccineReminderImg,
        imageSrcSet: `${petVaccineReminderImgSm} 280w, ${petVaccineReminderImg} 480w`,
        imageAlt: 'Minh họa lịch nhắc tái tiêm phòng và sổ sức khỏe thú cưng',
        imagePositionClass: 'object-[center_45%]',
        onPrimaryAction: () => onSelectModule('profiles'),
      },
      {
        id: 'chat',
        indexLabel: '03',
        title: 'Hỏi Trợ lý Mèo Hồng AI',
        caption: '03 — Trợ lý Mèo Hồng AI',
        metaText: 'Phản hồi nhanh 24/7',
        description:
          'Tư vấn sàng lọc triệu chứng tức thì và định hướng chăm sóc an toàn cho bé yêu.',
        icon: MessageCircleHeart,
        isChatPreview: true,
        onPrimaryAction: onOpenMascotChat,
      },
      {
        id: 'shop3d',
        indexLabel: '04',
        title: 'Gian hàng Phụ kiện & Thử đồ 3D',
        caption: '04 — Phụ kiện & Thử đồ 3D',
        metaText: '',
        description:
          'Ướm thử quần áo, vòng cổ và phụ kiện trực tiếp trên mô hình 3D xoay mọi góc trước khi mua.',
        icon: Box,
        imageUrl: happyPetsNewClothesImg,
        imageSrcSet: `${happyPetsNewClothesImgSm} 280w, ${happyPetsNewClothesImg} 480w`,
        imageAlt: 'Chú chó và mèo hạnh phúc khi mặc áo mới',
        imagePositionClass: 'object-[center_35%]',
        onPrimaryAction: () => onSelectModule('shop3d'),
      },
    ],
    [hasOwnPets, petsCount, onSelectModule, onOpenMascotChat],
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const drumPivotRef = useRef<HTMLDivElement | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [activeServiceIdx, setActiveServiceIdx] = useState<number>(
    DRUM_SERVICE_ORDER[1],
  );
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
  const [spotPos, setSpotPos] = useState<{ x: number; y: number }>({ x: 68, y: 48 });
  const [layout, setLayout] = useState<{
    k: number;
    cx: number;
    cy: number;
    stageH: number;
    isPortraitMobile: boolean;
  }>({
    k: 0.92,
    cx: 680,
    cy: 300,
    stageH: 600,
    isPortraitMobile: false,
  });

  const prefersReducedMotionRef = useRef<boolean>(false);
  const kRef = useRef<number>(0.92);

  // Physics state with firm per-service detent lock (never drifts or slips past)
  const animRef = useRef({
    angle: REST_ANGLE - LOAD_OFFSET,
    target: REST_ANGLE,
    velocity: 0,
    dragging: false,
    pointerId: -1,
    lastY: 0,
    startY: 0,
    startAngle: REST_ANGLE,
    lastMoveAt: 0,
    moved: false,
    lastRenderedAngle: Number.NaN,
    lastReportedSlot: -1,
    lastFrame: 0,
    wheelLockUntil: 0,
    wheelAccum: 0,
  });

  const applyDrumTransform = useCallback((angleDeg: number) => {
    const pivot = drumPivotRef.current;
    if (!pivot) return;
    const radius = DRUM_RADIUS * kRef.current;
    pivot.style.transform = `translate3d(0, 0, ${(-radius).toFixed(2)}px) rotateX(${angleDeg.toFixed(3)}deg)`;

    const rawSlot = Math.round(angleDeg / ANGLE_STEP);
    const wrappedSlot = wrapMod(rawSlot, SLOT_COUNT);
    if (wrappedSlot !== animRef.current.lastReportedSlot) {
      animRef.current.lastReportedSlot = wrappedSlot;
      const serviceIdx = DRUM_SERVICE_ORDER[wrappedSlot] ?? 0;
      setActiveServiceIdx(serviceIdx);
    }
  }, []);

  // Responsive layout scale k & axis center (cx, cy)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    prefersReducedMotionRef.current = mq.matches;
    if (mq.matches) {
      animRef.current.angle = REST_ANGLE;
      animRef.current.target = REST_ANGLE;
      animRef.current.velocity = 0;
    }

    const applyWidth = (measuredWidth: number) => {
      const sw = measuredWidth || 1024;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isPortraitMobile = vw < 820 && vh >= vw * 0.9;

      if (isPortraitMobile) {
        const stageH = clamp(Math.round(vh * 0.66), 500, 680);
        const k = clamp(
          Math.min((stageH + 140) / 860, (sw * 0.8) / COVER_SIZE),
          0.72,
          1.02,
        );
        kRef.current = k;
        setLayout({
          k,
          cx: sw * 0.5,
          cy: stageH * 0.52,
          stageH,
          isPortraitMobile: true,
        });
      } else {
        const stageH = clamp(Math.round(vh * 0.78), 560, 700);
        const k = clamp(
          Math.min(stageH / 740, (sw * 0.4) / COVER_SIZE),
          0.62,
          1.06,
        );
        kRef.current = k;
        setLayout({
          k,
          cx: sw * 0.71,
          cy: stageH * 0.5,
          stageH,
          isPortraitMobile: false,
        });
      }
      applyDrumTransform(animRef.current.angle);
    };

    const stage = stageRef.current;
    let lastWidth = 0;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && stage
        ? new ResizeObserver((entries) => {
            const entry = entries[0];
            if (!entry) return;
            const w = entry.contentRect.width;
            if (Math.abs(w - lastWidth) < 1) return;
            lastWidth = w;
            applyWidth(w);
          })
        : null;
    if (resizeObserver && stage) {
      resizeObserver.observe(stage);
    }

    const onMotion = () => {
      prefersReducedMotionRef.current = mq.matches;
    };
    mq.addEventListener?.('change', onMotion);
    return () => {
      resizeObserver?.disconnect();
      mq.removeEventListener?.('change', onMotion);
    };
  }, [applyDrumTransform]);

  // Critically damped spring RAF loop (ω = 8.5 rad/s, sub-steps <= 4ms, dt clamped <= 64ms)
  useEffect(() => {
    let rafId = 0;
    animRef.current.lastFrame = performance.now();

    const tick = (now: number) => {
      const st = animRef.current;
      const frameDtMs = clamp(now - st.lastFrame, 0, 64);
      st.lastFrame = now;

      if (!st.dragging) {
        if (prefersReducedMotionRef.current) {
          st.angle = st.target;
          st.velocity = 0;
        } else {
          let remaining = frameDtMs / 1000;
          while (remaining > 0) {
            const subDt = Math.min(remaining, 0.004);
            const acc =
              SPRING_OMEGA * SPRING_OMEGA * (st.target - st.angle) -
              2 * SPRING_OMEGA * st.velocity;
            st.velocity += acc * subDt;
            st.angle += st.velocity * subDt;
            remaining -= subDt;
          }
          if (
            Math.abs(st.target - st.angle) < 0.0005 &&
            Math.abs(st.velocity) < 0.01
          ) {
            st.angle = st.target;
            st.velocity = 0;
          }
        }
      }

      if (Math.abs(st.angle - st.lastRenderedAngle) > 0.0005 || Number.isNaN(st.lastRenderedAngle)) {
        st.lastRenderedAngle = st.angle;
        applyDrumTransform(st.angle);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [applyDrumTransform]);

  // Non-passive wheel listener: crisp single-service detent step so scrolling locks squarely on each service
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16;
      else if (e.deltaMode === 2) dy *= window.innerHeight;
      if (Math.abs(dy) < 4) return;

      const now = performance.now();
      const st = animRef.current;
      if (now < st.wheelLockUntil) return;

      st.wheelAccum += dy;
      if (Math.abs(st.wheelAccum) < 28) return;

      const dir = st.wheelAccum > 0 ? 1 : -1;
      st.wheelAccum = 0;
      st.wheelLockUntil = now + 260;

      const currentSlot = Math.round(st.target / ANGLE_STEP);
      st.target = (currentSlot + dir) * ANGLE_STEP;
      if (prefersReducedMotionRef.current) {
        st.angle = st.target;
        st.velocity = 0;
      }
    };

    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const st = animRef.current;
    st.dragging = true;
    st.pointerId = e.pointerId;
    st.startY = e.clientY;
    st.lastY = e.clientY;
    st.startAngle = snapToSlotAngle(st.target);
    st.lastMoveAt = performance.now();
    st.moved = false;
    st.target = st.angle;
    st.velocity = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setSpotPos({
        x: clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100),
        y: clamp(((e.clientY - rect.top) / rect.height) * 100, 0, 100),
      });
    }

    const st = animRef.current;
    if (!st.dragging || e.pointerId !== st.pointerId) return;
    const now = performance.now();
    const dy = e.clientY - st.lastY;
    st.lastY = e.clientY;
    if (!st.moved && Math.abs(e.clientY - st.startY) > 6) {
      st.moved = true;
      setIsDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (st.moved) {
      const degPerPx = ANGLE_STEP / (WHEEL_PX_PER_COVER * kRef.current);
      const dAngle = -dy * degPerPx;
      st.angle += dAngle;
      st.target = st.angle;
      const dtSec = Math.max(0.008, (now - st.lastMoveAt) / 1000);
      const instVel = dAngle / dtSec;
      st.velocity = instVel * 0.6 + st.velocity * 0.4;
    }
    st.lastMoveAt = now;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = animRef.current;
    if (!st.dragging || e.pointerId !== st.pointerId) return;
    st.dragging = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
    if (st.moved) {
      const dragDelta = st.angle - st.startAngle;
      let stepDir = 0;
      if (dragDelta > 6 || st.velocity > 18) stepDir = 1;
      else if (dragDelta < -6 || st.velocity < -18) stepDir = -1;
      st.target = st.startAngle + stepDir * ANGLE_STEP;
      st.velocity = 0;
    } else {
      st.velocity = 0;
      st.target = snapToSlotAngle(st.angle);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      animRef.current.target = (Math.round(animRef.current.target / ANGLE_STEP) + 1) * ANGLE_STEP;
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      animRef.current.target = (Math.round(animRef.current.target / ANGLE_STEP) - 1) * ANGLE_STEP;
    }
  };

  const activeService = services[activeServiceIdx] || services[0];
  const coverPx = COVER_SIZE * layout.k;
  const radiusPx = DRUM_RADIUS * layout.k;
  const perspectivePx = PERSPECTIVE_DIST * layout.k;
  const captionFontPx = Math.max(11.5, 13 * layout.k);

  return (
    <div className="space-y-3">
      {/* Subtle Top Utility Row (No bulky header/buttons) */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.24em] text-[#0F766E]">
          Dịch vụ Pet Health Care
        </p>
        <button
          type="button"
          onClick={onSwitchToGrid}
          className="text-xs sm:text-sm font-semibold text-[#2A5B55] hover:text-[#0F766E] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Xem dạng lưới</span>
        </button>
      </div>

      {/* Nora Valle Infinite 3D Cover-Flow Drum Stage (Soft Light Jade Radiant + Hover Spotlight) */}
      <div
        ref={stageRef}
        tabIndex={0}
        role="region"
        aria-label="Trình chiếu trụ tròn 3D vô hạn 4 dịch vụ chăm sóc thú cưng"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => {
          setIsHovered(false);
          setHoveredSlot(null);
        }}
        onKeyDown={handleKeyDown}
        style={{
          height: `${layout.stageH}px`,
          perspective: `${perspectivePx.toFixed(1)}px`,
          perspectiveOrigin: `${layout.cx.toFixed(1)}px ${layout.cy.toFixed(1)}px`,
          background:
            'radial-gradient(ellipse 68% 72% at 68% 48%, #D8F5EE 0%, #E8F9F4 38%, #F3FCF9 72%, #FFFFFF 100%)',
        }}
        className={`relative w-full rounded-3xl border overflow-hidden select-none touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] transition-all duration-300 ${
          isHovered
            ? 'border-[#5EEAD4] shadow-[0_0_44px_-8px_rgba(20,184,166,0.42),0_22px_50px_-24px_rgba(15,118,110,0.34)]'
            : 'border-[#BFE6DC] shadow-[0_18px_46px_-24px_rgba(15,118,110,0.28)]'
        } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        {/* Subtle Dynamic Hover Spotlight Lamp (behind drum so doctor photos stay crisp) */}
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(210px circle at ${spotPos.x.toFixed(1)}% ${spotPos.y.toFixed(1)}%, rgba(255,255,255,0.28) 0%, rgba(153,246,228,0.12) 42%, transparent 74%)`,
          }}
          className={`pointer-events-none absolute inset-0 z-0 transition-opacity duration-300 ${
            isHovered ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Minimal Identity Block — Desktop Left Highlight Card / Portrait Mobile Top Header */}
        <div
          key={activeService.id}
          className={`pointer-events-none z-20 transition-all duration-500 ${
            layout.isPortraitMobile
              ? 'relative px-5 pt-4 pb-3 bg-[#EAF8F4]/92 backdrop-blur-xs border-b border-[#CBECE3]'
              : `absolute left-7 lg:left-11 top-1/2 -translate-y-1/2 max-w-[395px] lg:max-w-[455px] rounded-2xl p-6 lg:p-7 border transition-all duration-300 phc-card-lock ${
                  isHovered
                    ? 'bg-white/80 backdrop-blur-sm border-[#5EEAD4] shadow-[0_18px_44px_-16px_rgba(15,118,110,0.34),0_0_24px_-6px_rgba(45,212,191,0.32)] scale-[1.02]'
                    : 'bg-white/55 backdrop-blur-xs border-[#CFECE6]/80 shadow-[0_12px_30px_-18px_rgba(15,118,110,0.22)]'
                }`
          }`}
        >
          <p className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.28em] text-[#0F766E]">
            DỊCH VỤ NỔI BẬT · {activeService.indexLabel} / 04
          </p>
          <h2
            className={`font-display font-extrabold leading-[1.15] tracking-tight phc-metallic-title ${
              isHovered ? 'phc-metallic-title-hover' : ''
            } ${
              layout.isPortraitMobile
                ? 'mt-1.5 text-2xl sm:text-[26px] line-clamp-2'
                : 'mt-3 text-[32px] lg:text-[40px]'
            }`}
          >
            {activeService.title}
          </h2>
          {!layout.isPortraitMobile && (
            <>
              <p className="mt-3.5 text-[15px] lg:text-[17px] font-medium text-[#1F4540] leading-relaxed">
                {activeService.description}
              </p>
              <p className="mt-4 text-xs sm:text-[13px] font-semibold text-[#0F766E]">
                Cuộn từng nấc để xem kỹ · Nhấn trực tiếp vào ảnh để mở ngay
              </p>
            </>
          )}
          {layout.isPortraitMobile && (
            <p className="mt-1.5 text-xs font-medium text-[#2A5B55]">
              Vuốt từng mục để xem kỹ · Chạm vào ảnh để mở
            </p>
          )}
        </div>

        {/* 3D Horizontal Cylinder Drum Pivot (12 square faces looping endlessly) */}
        <div
          style={{
            position: 'absolute',
            left: `${layout.cx.toFixed(1)}px`,
            top: `${layout.cy.toFixed(1)}px`,
            width: 0,
            height: 0,
            transformStyle: 'preserve-3d',
          }}
        >
          <div
            ref={drumPivotRef}
            style={{
              width: 0,
              height: 0,
              transformStyle: 'preserve-3d',
              transform: `translate3d(0, 0, ${(-radiusPx).toFixed(2)}px) rotateX(${REST_ANGLE}deg)`,
              willChange: 'transform',
            }}
          >
            {DRUM_SERVICE_ORDER.map((svcIdx, slotIdx) => {
              const service = services[svcIdx] || services[0];
              const Icon = service.icon;
              const imgFailed = failedImages[service.id];
              const faceRotX = -ANGLE_STEP * slotIdx;

              const renderPhoto = (isBack: boolean) => {
                if (service.isChatPreview) {
                  return <MiniChatPreview isBack={isBack} />;
                }
                if (service.imageUrl && !imgFailed) {
                  return (
                    <img
                      src={service.imageUrl}
                      srcSet={service.imageSrcSet}
                      sizes="340px"
                      width={480}
                      height={358}
                      loading={isBack ? 'lazy' : 'eager'}
                      alt={service.imageAlt || service.title}
                      draggable={false}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [service.id]: true }))
                      }
                      className={`w-full h-full object-cover pointer-events-none ${
                        service.imagePositionClass || 'object-center'
                      }`}
                    />
                  );
                }
                    return (
                  <div className="w-full h-full bg-[#B8DDD5] flex flex-col items-center justify-center p-4 text-center text-[#0B3530]">
                    <Icon className="w-10 h-10 mb-2" />
                    <span className="font-display text-sm font-bold">{service.title}</span>
                  </div>
                );
              };

              return (
                <div
                  key={`drum-slot-${slotIdx}`}
                  style={{
                    position: 'absolute',
                    left: `${(-coverPx / 2).toFixed(2)}px`,
                    top: `${(-coverPx / 2).toFixed(2)}px`,
                    width: `${coverPx.toFixed(2)}px`,
                    height: `${coverPx.toFixed(2)}px`,
                    transformStyle: 'preserve-3d',
                    transform: `rotateX(${faceRotX}deg) translateZ(${radiusPx.toFixed(2)}px)`,
                  }}
                >
                  {/* Front Cover Face (clickable directly — lights up on hover!) */}
                  <button
                    type="button"
                    aria-label={`Mở dịch vụ: ${service.title}`}
                    onMouseEnter={() => setHoveredSlot(slotIdx)}
                    onMouseLeave={() => setHoveredSlot((prev) => (prev === slotIdx ? null : prev))}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (animRef.current.moved) {
                        e.preventDefault();
                        return;
                      }
                      service.onPrimaryAction();
                    }}
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                    className="group relative block w-full h-full bg-[#B8DDD5] rounded-xl overflow-visible focus:outline-none cursor-pointer text-left"
                  >
                    <div
                      className={`relative w-full h-full rounded-xl overflow-hidden border transition-all duration-300 ${
                        hoveredSlot === slotIdx
                          ? 'border-[#5EEAD4] ring-2 ring-[#2DD4BF]/80 shadow-[0_0_38px_rgba(45,212,191,0.55),0_20px_38px_-14px_rgba(11,53,48,0.34)] scale-[1.03]'
                          : 'border-[#0F766E]/15 shadow-[0_14px_30px_-14px_rgba(11,53,48,0.28)]'
                      }`}
                    >
                      {renderPhoto(false)}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent transition-opacity duration-300 ${
                          hoveredSlot === slotIdx ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                    </div>

                    {/* Editorial caption in cover's own 3D plane (bottom-left) */}
                    <span
                      style={{
                        left: `${(-6 * layout.k).toFixed(1)}px`,
                        top: `calc(100% + ${(10 * layout.k).toFixed(1)}px)`,
                        fontSize: `${captionFontPx.toFixed(1)}px`,
                        lineHeight: 1.1,
                        letterSpacing: '0.01em',
                      }}
                      className="pointer-events-none absolute whitespace-nowrap text-[#1E4D47] font-semibold"
                    >
                      {service.caption}
                    </span>
                  </button>

                  {/* Back Cover Face — renders upright slivers peeking through gaps behind front covers */}
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      transform: 'rotateX(180deg)',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                    className="pointer-events-none rounded-xl overflow-hidden bg-[#B8DDD5] opacity-80"
                  >
                    {renderPhoto(true)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
