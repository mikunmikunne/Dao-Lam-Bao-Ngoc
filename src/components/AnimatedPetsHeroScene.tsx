import React, { useEffect, useRef, useState } from 'react';
import dogBaseSrc from '../assets/images/hero_dog_base_1798010132943_opt.webp';
import dogWalkASrc from '../assets/images/hero_dog_walk_a_1798010162554_opt.webp';
import dogWalkBSrc from '../assets/images/hero_dog_walk_b_1798010163583_opt.webp';
import catBaseSrc from '../assets/images/hero_cat_base_1798010135742_opt.webp';
import catWalkASrc from '../assets/images/hero_cat_walk_a_1798010166321_opt.webp';
import catWalkBSrc from '../assets/images/hero_cat_walk_b_1798010165208_opt.webp';

interface AnimatedPetsHeroSceneProps {
  onBookNow: () => void;
  onOpenShop: () => void;
}

const DOG_QUOTES = [
  {
    text: 'Ba mẹ ơi nếu không có thời gian chăm sóc tụi con thì hãy đặt lịch ngay nhé!',
    cta: 'Đặt lịch ngay →',
  },
  {
    text: 'Đến kỳ tiêm phòng rồi đó ba mẹ ơi, gọi bác sĩ tới nhà cho tụi con đỡ sợ nha!',
    cta: 'Đặt tiêm phòng →',
  },
  {
    text: 'Ở nhà một mình tụi con buồn lắm, ba mẹ đặt cô chú trông giữ qua chơi nha!',
    cta: 'Đặt trông giữ →',
  },
  {
    text: 'Mũi nhắc lại sắp tới rồi nè, tiêm tại nhà vừa nhẹ nhàng vừa an toàn đó ba mẹ!',
    cta: 'Giữ lịch tiêm →',
  },
  {
    text: 'Cuối tuần này khám sức khỏe định kỳ ngay tại nhà cùng bác sĩ riêng nhé ba mẹ!',
    cta: 'Đặt bác sĩ 24/7 →',
  },
];

const CAT_QUOTES = [
  {
    text: 'Mẹ ơi sắp đến Đông rồi con muốn được mua áo mới!',
    cta: 'Chọn áo mới →',
  },
  {
    text: 'Áo hoodie với khăn choàng mùa Đông xinh xỉu, mẹ thử đồ 3D cho con nha!',
    cta: 'Thử đồ 3D →',
  },
  {
    text: 'Sắm thêm vòng cổ chuông lấp lánh để con đi chơi cuối năm thiệt nổi bật đi mẹ!',
    cta: 'Xem phụ kiện →',
  },
  {
    text: 'Áo len ấm áp đang chờ tụi con nè, mẹ ghé xem rồi chọn cho con một bộ nhé!',
    cta: 'Sắm đồ ấm →',
  },
  {
    text: 'Đi tiêm xong thưởng cho con một bộ đồ mới thiệt sang chảnh nha ba mẹ!',
    cta: 'Ghé cửa hàng →',
  },
];

interface CutoutSprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  // Tight non-transparent bounds so paws always sit accurately on groundY
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

type SpriteKey =
  | 'dogSit'
  | 'dogWalkA'
  | 'dogWalkB'
  | 'catSit'
  | 'catWalkA'
  | 'catWalkB';

const SPRITE_SOURCES: Record<SpriteKey, string> = {
  dogSit: dogBaseSrc,
  dogWalkA: dogWalkASrc,
  dogWalkB: dogWalkBSrc,
  catSit: catBaseSrc,
  catWalkA: catWalkASrc,
  catWalkB: catWalkBSrc,
};

const MOOD_PALETTES = [
  { r: 220, g: 235, b: 221 }, // Soft mint (#DCEBDD)
  { r: 255, g: 244, b: 229 }, // Warm cream (#FFF4E5)
  { r: 245, g: 216, b: 199 }, // Soft peach (#F5D8C7)
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Chroma-keys pure green studio backdrop into crisp transparent alpha with
 * edge despill (inspired by the Basker Brews shader green-key technique).
 * Preserves deep teal / muted sage collars and fine cream/white fur highlights.
 */
function keyGreenScreenImage(img: HTMLImageElement, targetWidth = 500): CutoutSprite {
  const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
  const w = Math.round(targetWidth);
  const h = Math.round(targetWidth * aspect);

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { canvas: off, w, h, minX: 0, maxX: w, minY: 0, maxY: h };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Sample average studio green corners to measure real backdrop green dominance
  const sampleOffsets = [
    (2 * w + 2) * 4,
    (2 * w + (w - 3)) * 4,
    ((h - 3) * w + 2) * 4,
    ((h - 3) * w + (w - 3)) * 4,
  ];
  let avgBgD = 0;
  for (const offIdx of sampleOffsets) {
    const sr = data[offIdx] / 255;
    const sg = data[offIdx + 1] / 255;
    const sb = data[offIdx + 2] / 255;
    avgBgD += sg - Math.max(sr, sb);
  }
  avgBgD /= sampleOffsets.length;

  // Adaptive soft key thresholds tailored to studio chroma screen while protecting collars
  const lowKey = clamp(avgBgD * 0.22, 0.065, 0.14);
  const highKey = clamp(avgBgD * 0.56, 0.18, 0.34);

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;

    const maxRB = Math.max(r, b);
    const d = g - maxRB;

    // Preserve dark neutral shadows / nose / teal collar (where blue approaches green)
    let alpha = 1 - smoothstep(lowKey, highKey, d);

    // Extra soft cleanup for faint green studio floor bounce under paws
    const isBrightGreenCast = g > 0.34 && d > lowKey * 0.88 && r < 0.72;
    if (isBrightGreenCast) {
      alpha *= 1 - smoothstep(lowKey * 0.78, highKey * 0.82, d);
    }

    // Clamp tiny haze to pure zero for razor-clean contact edges
    if (alpha < 0.05) {
      data[i + 3] = 0;
      continue;
    }

    // Green despill (mix(max(r,b), max(0.95*r,b), 0.7)) — keeps white paws snowy & golden fur warm
    if (d > 0.015 && alpha < 0.995) {
      const cap = maxRB * 0.3 + Math.max(0.95 * r, b) * 0.7;
      const cleanG = Math.min(g, cap);
      data[i + 1] = Math.round(cleanG * 255);
    } else if (d > 0.045) {
      // Gentle despill on inner fur fringes touching chroma screen
      const cap = maxRB * 0.35 + Math.max(0.96 * r, b) * 0.65;
      const cleanG = lerp(g, Math.min(g, cap), smoothstep(0.045, 0.14, d));
      data[i + 1] = Math.round(cleanG * 255);
    }

    data[i + 3] = Math.round(clamp(alpha, 0, 1) * 255);

    if (alpha > 0.35) {
      const px = (i / 4) % w;
      const py = Math.floor(i / 4 / w);
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  if (maxX <= minX || maxY <= minY) {
    return { canvas: off, w, h, minX: 0, maxX: w, minY: 0, maxY: h };
  }
  return { canvas: off, w, h, minX, maxX, minY, maxY };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawSpriteGrounded(
  ctx: CanvasRenderingContext2D,
  sprite: CutoutSprite,
  centerX: number,
  groundY: number,
  targetHeight: number,
  options: {
    alpha?: number;
    scaleX?: number;
    scaleY?: number;
    rotation?: number;
    flipX?: boolean;
  } = {},
) {
  const {
    alpha = 1,
    scaleX = 1,
    scaleY = 1,
    rotation = 0,
    flipX = false,
  } = options;
  if (alpha <= 0.005) return;

  const cropW = Math.max(1, sprite.maxX - sprite.minX);
  const cropH = Math.max(1, sprite.maxY - sprite.minY);
  const drawScale = targetHeight / cropH;
  const drawW = cropW * drawScale;
  const drawH = cropH * drawScale;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(centerX, groundY);
  if (rotation !== 0) ctx.rotate(rotation);
  ctx.scale((flipX ? -1 : 1) * scaleX, scaleY);
  // Draw anchored exactly at bottom-center (paws grounded!)
  ctx.drawImage(
    sprite.canvas,
    sprite.minX,
    sprite.minY,
    cropW,
    cropH,
    -drawW / 2,
    -drawH,
    drawW,
    drawH,
  );
  ctx.restore();
}

function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  rx: number,
  ry: number,
  alpha: number,
) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(1, ry / Math.max(1, rx));
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0, `rgba(36, 69, 54, ${(alpha * 0.9).toFixed(3)})`);
  grad.addColorStop(0.55, `rgba(36, 69, 54, ${(alpha * 0.35).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(36, 69, 54, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export const AnimatedPetsHeroScene: React.FC<AnimatedPetsHeroSceneProps> = ({
  onBookNow,
  onOpenShop,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spritesRef = useRef<Partial<Record<SpriteKey, CutoutSprite>>>({});
  const isSittingRef = useRef<boolean>(true);
  const quoteIndexRef = useRef<number>(0);
  const [ready, setReady] = useState(false);
  const [showBubbles, setShowBubbles] = useState(true);
  const [quoteIndex, setQuoteIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const keys = Object.keys(SPRITE_SOURCES) as SpriteKey[];

    let renderFrameRef: ((now: number) => void) | null = null;

    const yieldToMain = () =>
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, 0);
      });

    // Load & chroma-key base poses first at responsive size, yielding between tasks to keep TBT low
    const loadAll = async () => {
      try {
        const isSmallScreen =
          typeof window !== 'undefined' && window.innerWidth < 640;
        const dogWidth = isSmallScreen ? 400 : 540;
        const catWidth = isSmallScreen ? 340 : 460;

        const [dogSitImg, catSitImg] = await Promise.all([
          loadImage(SPRITE_SOURCES.dogSit),
          loadImage(SPRITE_SOURCES.catSit),
        ]);
        if (cancelled) return;
        spritesRef.current.dogSit = keyGreenScreenImage(dogSitImg, dogWidth);
        await yieldToMain();
        if (cancelled) return;
        spritesRef.current.catSit = keyGreenScreenImage(catSitImg, catWidth);
        setReady(true);
        if (prefersReduced && renderFrameRef) {
          renderFrameRef(performance.now());
        }

        // Load and key walking stride poses sequentially after first paint settles
        if (!prefersReduced) {
          await new Promise<void>((resolve) => {
            window.setTimeout(resolve, 180);
          });
          const walkKeys: SpriteKey[] = ['dogWalkA', 'dogWalkB', 'catWalkA', 'catWalkB'];
          for (const k of walkKeys) {
            if (cancelled) return;
            const img = await loadImage(SPRITE_SOURCES[k]);
            if (cancelled) return;
            spritesRef.current[k] = keyGreenScreenImage(
              img,
              k.startsWith('dog') ? dogWidth : catWidth,
            );
            await yieldToMain();
          }
        }
      } catch {
        void keys;
      }
    };

    // Total loop duration: 11.8s seamless physical loop (NO popping or teleporting)
    // 0.0 -> 3.6s : Sitting hold facing viewer with lively greeting sway & speech bubbles
    // 3.6 -> 5.3s : Dog walks smoothly right off stage; Cat strolls left off stage (bubbles fade out)
    // 5.3 -> 8.0s : Backdrop mood shifts smoothly; Dog walks in from left, Cat strolls in from right
    // 8.0 -> 11.8s : Smooth settle back into sitting poses side by side with next rotating quotes
    const LOOP_MS = 11800;
    let startTime: number | null = null;
    let cachedW = 540;
    let cachedH = 380;
    let isVisible = true;
    const canvasEl = canvasRef.current;

    const syncCanvasSize = (w: number, h: number) => {
      if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
      cachedW = Math.max(300, Math.round(w));
      cachedH = Math.max(240, Math.round(h));
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const pw = Math.round(cachedW * dpr);
      const ph = Math.round(cachedH * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && canvasEl
        ? new ResizeObserver((entries) => {
            const entry = entries[0];
            if (!entry) return;
            syncCanvasSize(entry.contentRect.width, entry.contentRect.height);
            if (prefersReduced && renderFrameRef) {
              renderFrameRef(performance.now());
            }
          })
        : null;
    if (resizeObserver && canvasEl) {
      resizeObserver.observe(canvasEl);
    }

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined' && canvasEl
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (entry) {
                isVisible = entry.isIntersecting;
              }
            },
            { threshold: 0.01 },
          )
        : null;
    if (intersectionObserver && canvasEl) {
      intersectionObserver.observe(canvasEl);
    }

    const renderFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        if (!prefersReduced) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
        return;
      }
      if (!prefersReduced && (document.hidden || !isVisible)) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }

      if (startTime === null) {
        startTime = now;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cw = cachedW;
      const ch = cachedH;

      const targetPW = Math.round(cw * dpr);
      const targetPH = Math.round(ch * dpr);
      if (canvas.width !== targetPW || canvas.height !== targetPH) {
        canvas.width = targetPW;
        canvas.height = targetPH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const sp = spritesRef.current;
      const elapsedMs = prefersReduced ? 500 : Math.max(0, now - startTime);
      const elapsedSec = elapsedMs / 1000;
      const loopCycle = Math.max(0, Math.floor(elapsedMs / LOOP_MS));
      const t = prefersReduced ? 0.5 : (elapsedMs % LOOP_MS) / 1000;

      // Subtle Basker-Brews-inspired backdrop colour blend across cycles
      const paletteLen = MOOD_PALETTES.length;
      const pFrom = MOOD_PALETTES[loopCycle % paletteLen] ?? MOOD_PALETTES[0];
      const pTo = MOOD_PALETTES[(loopCycle + 1) % paletteLen] ?? MOOD_PALETTES[0];
      const bgMix = prefersReduced ? 0 : smoothstep(4.2, 7.8, t);
      const mr = Math.round(lerp(pFrom.r, pTo.r, bgMix));
      const mg = Math.round(lerp(pFrom.g, pTo.g, bgMix));
      const mb = Math.round(lerp(pFrom.b, pTo.b, bgMix));

      // Warm organic radial aura behind the dog & cat (zero extra props)
      const auraGrad = ctx.createRadialGradient(
        cw * 0.52,
        ch * 0.48,
        cw * 0.05,
        cw * 0.52,
        ch * 0.5,
        cw * 0.54,
      );
      auraGrad.addColorStop(0, `rgba(${mr}, ${mg}, ${mb}, 0.9)`);
      auraGrad.addColorStop(0.62, `rgba(${mr}, ${mg}, ${mb}, 0.36)`);
      auraGrad.addColorStop(1, 'rgba(247, 248, 242, 0)');
      ctx.fillStyle = auraGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Soft curved floor tint (subtle stage horizon, zero clutter)
      const groundY = ch * 0.88;
      const floorGrad = ctx.createLinearGradient(0, groundY - 22, 0, ch);
      floorGrad.addColorStop(0, 'rgba(220, 235, 221, 0)');
      floorGrad.addColorStop(0.45, 'rgba(220, 235, 221, 0.34)');
      floorGrad.addColorStop(1, 'rgba(220, 235, 221, 0.08)');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, groundY - 22, cw, ch - (groundY - 22));

      // Responsive character sizes keeping natural real-life Dog : Cat ratio
      const isCompact = cw < 460;
      const dogRestH = isCompact ? Math.min(ch * 0.8, cw * 0.43) : Math.min(ch * 0.72, cw * 0.52);
      const dogWalkH = dogRestH * 0.82;
      const catRestH = dogRestH * 0.62;
      const catWalkH = catRestH * 0.86;

      const dogRestX = cw * 0.36;
      const catRestX = cw * 0.68;

      const walkReady = Boolean(sp.dogWalkA && sp.dogWalkB && sp.catWalkA && sp.catWalkB);

      const dogBreath = prefersReduced ? 1 : 1 + Math.sin(elapsedSec * 2.9) * 0.022;
      const catBreath = prefersReduced ? 1 : 1 + Math.sin(elapsedSec * 3.3 + 0.8) * 0.025;

      let dogX = dogRestX;
      let dogWalkWeight = 0;
      let dogBob = 0;
      let dogStridePhase = 0;
      let dogTilt = 0;
      const dogOpacity = 1;

      let catX = catRestX;
      let catWalkWeight = 0;
      let catBob = 0;
      let catStridePhase = 0;
      let catTilt = 0;
      const catOpacity = 1;

      // Sync speech bubbles with sitting-and-swaying phase (only trigger React state when changed)
      const isSittingNow = prefersReduced || !walkReady || t < 3.45 || t >= 8.05;
      const nextQuoteIndex = prefersReduced
        ? 0
        : (loopCycle * 2 + (t >= 8.05 ? 1 : 0)) % DOG_QUOTES.length;

      if (isSittingNow !== isSittingRef.current) {
        isSittingRef.current = isSittingNow;
        setShowBubbles(isSittingNow);
      }
      if (isSittingNow && nextQuoteIndex !== quoteIndexRef.current) {
        quoteIndexRef.current = nextQuoteIndex;
        setQuoteIndex(nextQuoteIndex);
      }

      if (!prefersReduced && walkReady) {
        if (t < 3.6) {
          // Hold 1: cheerful playful welcome wiggle & happy greeting bounce
          const greetWaveD = Math.sin(elapsedSec * 5.2);
          const greetWaveC = Math.sin(elapsedSec * 5.6 + 0.7);
          dogTilt = greetWaveD * 0.055;
          dogBob = -Math.abs(greetWaveD) * 4.2;
          catTilt = greetWaveC * 0.064;
          catBob = -Math.abs(greetWaveC) * 4.8;
        } else if (t < 5.35) {
          // Walk Out in exact natural facing direction (dog -> right, cat -> left)
          const dogOutP = smoothstep(3.75, 5.3, t);
          const dogTransition = smoothstep(3.6, 3.92, t);
          dogX = lerp(dogRestX, cw * 1.32, dogOutP);
          dogWalkWeight = dogTransition;
          dogStridePhase = (t - 3.6) * 2.45;
          dogBob = -Math.abs(Math.sin(dogStridePhase * Math.PI)) * 6.5 * dogWalkWeight;
          dogTilt = Math.sin(dogStridePhase * Math.PI * 2) * 0.014 * dogWalkWeight;

          const catOutP = smoothstep(3.95, 5.32, t);
          const catTransition = smoothstep(3.78, 4.08, t);
          catX = lerp(catRestX, -cw * 0.28, catOutP);
          catWalkWeight = catTransition;
          catStridePhase = (t - 3.78) * 2.75;
          catBob = -Math.abs(Math.sin(catStridePhase * Math.PI)) * 5.2 * catWalkWeight;
          catTilt = Math.sin(catStridePhase * Math.PI * 2) * 0.015 * catWalkWeight;
        } else if (t < 8.15) {
          // Walk Back In gracefully from opposite edge & settle smoothly into sit
          const dogInP = smoothstep(5.45, 7.75, t);
          const dogSettle = smoothstep(7.48, 8.02, t);
          dogX = lerp(-cw * 0.3, dogRestX, dogInP);
          dogWalkWeight = 1 - dogSettle;
          dogStridePhase = (t - 5.45) * 2.4;
          dogBob = -Math.abs(Math.sin(dogStridePhase * Math.PI)) * 6.5 * dogWalkWeight;
          dogTilt = Math.sin(dogStridePhase * Math.PI * 2) * 0.014 * dogWalkWeight;

          const catInP = smoothstep(5.75, 7.92, t);
          const catSettle = smoothstep(7.65, 8.15, t);
          catX = lerp(cw * 1.28, catRestX, catInP);
          catWalkWeight = 1 - catSettle;
          catStridePhase = (t - 5.75) * 2.7;
          catBob = -Math.abs(Math.sin(catStridePhase * Math.PI)) * 5.2 * catWalkWeight;
          catTilt = Math.sin(catStridePhase * Math.PI * 2) * 0.015 * catWalkWeight;
        } else {
          // Hold 2: lively greeting sway side by side, looking warmly toward viewer
          const settleIn = smoothstep(8.15, 8.65, t);
          const waveD = Math.sin(elapsedSec * 5.0);
          const waveC = Math.sin(elapsedSec * 5.4 + 0.9);
          dogTilt = waveD * 0.056 * settleIn;
          dogBob = -Math.abs(waveD) * 4.5 * settleIn;
          catTilt = waveC * 0.065 * settleIn;
          catBob = -Math.abs(waveC) * 5.0 * settleIn;
        }
      }

      // -------------------------------------------------------------
      // Draw Contact & Ambient Ground Shadows (Basker-inspired soft blur)
      // -------------------------------------------------------------
      if (sp.dogSit) {
        const dShadowW = lerp(dogRestH * 0.34, dogWalkH * 0.44, dogWalkWeight);
        drawContactShadow(ctx, dogX, groundY + 4, dShadowW * 1.15, 16, 0.14 * dogOpacity);
        drawContactShadow(ctx, dogX + 4, groundY + 1, dShadowW * 0.85, 8, 0.25 * dogOpacity * (1 + dogBob * 0.025));
      }

      if (sp.catSit) {
        const cShadowW = lerp(catRestH * 0.33, catWalkH * 0.46, catWalkWeight);
        drawContactShadow(ctx, catX, groundY + 3, cShadowW * 1.15, 13, 0.13 * catOpacity);
        drawContactShadow(ctx, catX, groundY + 1, cShadowW * 0.82, 7, 0.24 * catOpacity * (1 + catBob * 0.028));
      }

      // -------------------------------------------------------------
      // Draw Photorealistic Dog (Sitting ↔ Alternating Walking Strides)
      // -------------------------------------------------------------
      if (sp.dogSit) {
        const sitAlpha = dogOpacity * (1 - dogWalkWeight);
        const walkAlpha = dogOpacity * dogWalkWeight;

        drawSpriteGrounded(ctx, sp.dogSit, dogX, groundY + 2 + dogBob * (1 - dogWalkWeight), dogRestH, {
          alpha: sitAlpha,
          scaleX: 1 / Math.sqrt(dogBreath),
          scaleY: dogBreath,
          rotation: dogTilt,
        });

        if (walkAlpha > 0.01 && sp.dogWalkA && sp.dogWalkB) {
          const blendB = 0.5 + 0.5 * Math.sin(dogStridePhase * Math.PI);
          drawSpriteGrounded(ctx, sp.dogWalkA, dogX, groundY + dogBob, dogWalkH, {
            alpha: walkAlpha * (1 - blendB * 0.88),
            scaleX: 1,
            scaleY: 1 + (dogBreath - 1) * 0.4,
            rotation: dogTilt,
          });
          drawSpriteGrounded(ctx, sp.dogWalkB, dogX, groundY + dogBob, dogWalkH, {
            alpha: walkAlpha * blendB,
            scaleX: 1,
            scaleY: 1 + (dogBreath - 1) * 0.4,
            rotation: dogTilt,
          });
        }
      }

      // -------------------------------------------------------------
      // Draw Photorealistic Cat (Sitting ↔ Alternating Walking Strides)
      // -------------------------------------------------------------
      if (sp.catSit) {
        const sitAlpha = catOpacity * (1 - catWalkWeight);
        const walkAlpha = catOpacity * catWalkWeight;

        drawSpriteGrounded(ctx, sp.catSit, catX, groundY + 2 + catBob * (1 - catWalkWeight), catRestH, {
          alpha: sitAlpha,
          scaleX: 1 / Math.sqrt(catBreath),
          scaleY: catBreath,
          rotation: catTilt,
        });

        if (walkAlpha > 0.01 && sp.catWalkA && sp.catWalkB) {
          const blendB = 0.5 + 0.5 * Math.sin(catStridePhase * Math.PI);
          drawSpriteGrounded(ctx, sp.catWalkA, catX, groundY + catBob, catWalkH, {
            alpha: walkAlpha * (1 - blendB * 0.88),
            scaleX: 1,
            scaleY: 1 + (catBreath - 1) * 0.4,
            rotation: catTilt,
          });
          drawSpriteGrounded(ctx, sp.catWalkB, catX, groundY + catBob, catWalkH, {
            alpha: walkAlpha * blendB,
            scaleX: 1,
            scaleY: 1 + (catBreath - 1) * 0.4,
            rotation: catTilt,
          });
        }
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrameRef = renderFrame;
    void loadAll();

    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(renderFrame);
    }

    const onResize = () => {
      if (prefersReduced) {
        renderFrame(performance.now());
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  }, []);

  const activeDogQuote = DOG_QUOTES[quoteIndex % DOG_QUOTES.length] ?? DOG_QUOTES[0];
  const activeCatQuote = CAT_QUOTES[quoteIndex % CAT_QUOTES.length] ?? CAT_QUOTES[0];

  return (
    <div className="relative w-full flex flex-col items-center justify-center select-none">
      <div className="relative w-full max-w-[610px] lg:max-w-[650px] mx-auto">
        {/* Synced Rotating Speech Bubbles above Dog & Cat (unobstructed on both mobile & desktop) */}
        <div
          aria-live="polite"
          className="relative z-20 grid grid-cols-2 gap-3 sm:gap-5 mb-4 sm:mb-5 px-0.5 sm:px-2"
        >
          {/* Dog Speech Bubble (Left -> Booking / Vaccination) */}
          <button
            type="button"
            onClick={onBookNow}
            className={`group relative rounded-[28px] sm:rounded-[36px] bg-white/95 backdrop-blur-md border-2 border-[#BFE3D8] px-3.5 py-2.5 sm:px-5 sm:py-3.5 text-left shadow-[0_14px_30px_-14px_rgba(36,69,54,0.22)] hover:border-[#0F766E] hover:-translate-y-0.5 transition-all duration-500 ease-out cursor-pointer ${
              showBubbles
                ? 'opacity-100 translate-y-0 scale-100'
                : 'opacity-0 translate-y-2 scale-95 pointer-events-none'
            }`}
          >
            <span className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#0F766E] mb-0.5">
              Cún Golden
            </span>
            <span className="block text-[11.5px] sm:text-[13px] font-semibold text-[#244536] leading-snug">
              “{activeDogQuote.text}”
            </span>
            <span className="mt-1 sm:mt-1.5 block text-[10.5px] sm:text-xs font-bold text-[#0F766E] group-hover:underline">
              {activeDogQuote.cta}
            </span>
            {/* Soft rounded speech bubble dots pointing down toward the dog */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-2.5 left-1/2 sm:left-[62%] -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#BFE3D8] group-hover:border-[#0F766E] transition-colors shadow-xs"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-4.5 left-[54%] sm:left-[65%] -translate-x-1/2 w-2 h-2 rounded-full bg-white border-2 border-[#BFE3D8] group-hover:border-[#0F766E] transition-colors"
            />
          </button>

          {/* Cat Speech Bubble (Right -> 3D Outfits / Winter Clothes & Accessories) */}
          <button
            type="button"
            onClick={onOpenShop}
            className={`group relative rounded-[28px] sm:rounded-[36px] bg-[#FFFDF9]/95 backdrop-blur-md border-2 border-[#F2C9AC] px-3.5 py-2.5 sm:px-5 sm:py-3.5 text-left shadow-[0_14px_30px_-14px_rgba(180,91,30,0.2)] hover:border-[#C86E24] hover:-translate-y-0.5 transition-all duration-500 ease-out delay-100 cursor-pointer ${
              showBubbles
                ? 'opacity-100 translate-y-0 scale-100'
                : 'opacity-0 translate-y-2 scale-95 pointer-events-none'
            }`}
          >
            <span className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#B45B1E] mb-0.5">
              Mèo nhỏ
            </span>
            <span className="block text-[11.5px] sm:text-[13px] font-semibold text-[#3A2A20] leading-snug">
              “{activeCatQuote.text}”
            </span>
            <span className="mt-1 sm:mt-1.5 block text-[10.5px] sm:text-xs font-bold text-[#B45B1E] group-hover:underline">
              {activeCatQuote.cta}
            </span>
            {/* Soft rounded speech bubble dots pointing down toward the cat */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-2.5 left-1/2 sm:left-[38%] -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#FFFDF9] border-2 border-[#F2C9AC] group-hover:border-[#C86E24] transition-colors shadow-xs"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-4.5 left-[46%] sm:left-[35%] -translate-x-1/2 w-2 h-2 rounded-full bg-[#FFFDF9] border-2 border-[#F2C9AC] group-hover:border-[#C86E24] transition-colors"
            />
          </button>
        </div>

        {/* Photorealistic Chroma-Keyed Dog & Cat Animated Canvas */}
        <div
          className={`relative w-full aspect-[16/10] sm:aspect-[4/3] max-h-[220px] sm:max-h-[430px] rounded-2xl sm:rounded-3xl overflow-hidden transition-opacity duration-700 ${
            ready ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Chú chó Golden màu vàng kem và chú mèo cam trắng chân thật bước vào từ hai phía, đi chậm rãi rồi ngồi cạnh nhau lắc lư trò chuyện về việc đặt lịch chăm sóc, tiêm phòng và sắm áo mới"
            className="w-full h-full block"
          />
        </div>
      </div>
    </div>
  );
};
