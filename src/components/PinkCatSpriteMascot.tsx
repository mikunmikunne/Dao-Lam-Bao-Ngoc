import React, { useEffect, useRef, useState } from 'react';
import pinkCatWalkSrc from '../assets/images/pink_cat_walk_opt.webp';
import pinkCatStandSrc from '../assets/images/pink_cat_stand_opt.webp';
import pinkCatSitSrc from '../assets/images/pink_cat_sit_opt.webp';
import pinkCatLieSrc from '../assets/images/pink_cat_lie_opt.webp';
import pinkCatFace2dSrc from '../assets/images/pink_cat_face_2d_opt.webp';

export type PinkCatPose = 'walk' | 'stand' | 'sit' | 'lie';

interface CutoutSprite {
  canvas: HTMLCanvasElement;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const POSE_SOURCES: Record<PinkCatPose, string> = {
  walk: pinkCatWalkSrc,
  stand: pinkCatStandSrc,
  sit: pinkCatSitSrc,
  lie: pinkCatLieSrc,
};

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Chroma-keys pure bright studio green backdrop around pastel pink fur with
 * gentle edge despill so whiskers and soft pink fur stay crisp and clean.
 */
function keyPinkCatGreenScreen(img: HTMLImageElement): CutoutSprite {
  const w = img.naturalWidth || 320;
  const h = img.naturalHeight || 239;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { canvas: off, minX: 0, maxX: w, minY: 0, maxY: h };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Measure actual corner green dominance for adaptive thresholding
  const corners = [
    (2 * w + 2) * 4,
    (2 * w + (w - 3)) * 4,
    ((h - 3) * w + 2) * 4,
    ((h - 3) * w + (w - 3)) * 4,
  ];
  let avgBgD = 0;
  for (const idx of corners) {
    const sr = data[idx] / 255;
    const sg = data[idx + 1] / 255;
    const sb = data[idx + 2] / 255;
    avgBgD += sg - Math.max(sr, sb);
  }
  avgBgD /= corners.length;

  const lowKey = clamp(avgBgD * 0.16, 0.045, 0.12);
  const highKey = clamp(avgBgD * 0.45, 0.14, 0.30);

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

    let alpha = 1 - smoothstep(lowKey, highKey, d);

    // Extra soft cleanup for faint green floor bounce beneath paws
    if (g > 0.32 && d > lowKey * 0.72 && r < 0.78) {
      alpha *= 1 - smoothstep(lowKey * 0.65, highKey * 0.75, d);
    }

    if (alpha < 0.04) {
      data[i + 3] = 0;
      continue;
    }

    // Pink fur despill: pull any residual green fringe down to max(r, b)
    if (d > 0.01) {
      const cap = maxRB * 0.96;
      const strength = alpha < 0.98 ? 1 : smoothstep(0.01, 0.08, d);
      data[i + 1] = Math.round((g + (Math.min(g, cap) - g) * strength) * 255);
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
    return { canvas: off, minX: 0, maxX: w, minY: 0, maxY: h };
  }
  return { canvas: off, minX, maxX, minY, maxY };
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

function drawGroundedPose(
  ctx: CanvasRenderingContext2D,
  sprite: CutoutSprite,
  cx: number,
  groundY: number,
  targetH: number,
  opts: {
    alpha: number;
    flipX: boolean;
    scaleX?: number;
    scaleY?: number;
    rotation?: number;
    offsetY?: number;
  },
) {
  if (opts.alpha <= 0.01) return;
  const cropW = Math.max(1, sprite.maxX - sprite.minX);
  const cropH = Math.max(1, sprite.maxY - sprite.minY);
  const scale = targetH / cropH;
  const drawW = cropW * scale;
  const drawH = cropH * scale;

  ctx.save();
  ctx.globalAlpha = clamp(opts.alpha, 0, 1);
  ctx.translate(cx, groundY + (opts.offsetY || 0));
  if (opts.rotation) ctx.rotate(opts.rotation);
  ctx.scale((opts.flipX ? -1 : 1) * (opts.scaleX || 1), opts.scaleY || 1);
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

export interface PinkCatSpriteMascotProps {
  pose: PinkCatPose;
  facingRight: boolean;
}

// Module-level singleton cache so toggling Mèo Hồng off/on remounts instantaneously with zero 2D flash
const cachedPinkSprites: Partial<Record<PinkCatPose, CutoutSprite>> = {};
let pinkPreloadPromise: Promise<void> | null = null;
const pinkListeners = new Set<() => void>();

export function preloadPinkCatSprites(): Promise<void> {
  if (pinkPreloadPromise) return pinkPreloadPromise;
  const order: PinkCatPose[] = ['walk', 'stand', 'sit', 'lie'];
  pinkPreloadPromise = (async () => {
    for (const p of order) {
      if (cachedPinkSprites[p]) continue;
      try {
        const img = await loadImage(POSE_SOURCES[p]);
        cachedPinkSprites[p] = keyPinkCatGreenScreen(img);
        pinkListeners.forEach((fn) => fn());
      } catch {
        // Skip failed frame silently
      }
      await new Promise<void>((r) => window.setTimeout(r, 0));
    }
    pinkListeners.forEach((fn) => fn());
  })();
  return pinkPreloadPromise;
}

function hasUsablePinkSprite(pose: PinkCatPose): boolean {
  return Boolean(cachedPinkSprites[pose] || cachedPinkSprites.walk || cachedPinkSprites.sit);
}

export const PinkCatSpriteMascot: React.FC<PinkCatSpriteMascotProps> = ({
  pose,
  facingRight,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const poseRef = useRef<PinkCatPose>(pose);
  const facingRightRef = useRef<boolean>(facingRight);
  const [ready, setReady] = useState<boolean>(() => hasUsablePinkSprite(pose));

  useEffect(() => {
    poseRef.current = pose;
  }, [pose]);

  useEffect(() => {
    facingRightRef.current = facingRight;
  }, [facingRight]);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const weights: Record<PinkCatPose, number> = {
      walk: poseRef.current === 'walk' ? 1 : 0,
      stand: poseRef.current === 'stand' ? 1 : 0,
      sit: poseRef.current === 'sit' ? 1 : 0,
      lie: poseRef.current === 'lie' ? 1 : 0,
    };

    // Heights calibrated so the same kitten keeps realistic proportions across poses
    const POSE_HEIGHTS: Record<PinkCatPose, number> = {
      walk: 50,
      stand: 52,
      sit: 54,
      lie: 38,
    };

    const CW = 94;
    const CH = 66;
    const groundY = 59;
    const cx = CW / 2;

    const drawFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        if (!prefersReduced) rafId = window.requestAnimationFrame(drawFrame);
        return;
      }
      if (!prefersReduced && document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(CW * dpr);
      const ph = Math.round(CH * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, CW, CH);

      const t = now / 1000;
      const targetPose = poseRef.current;
      const blendRate = prefersReduced ? 1 : 0.14;
      (['walk', 'stand', 'sit', 'lie'] as PinkCatPose[]).forEach((p) => {
        const target = p === targetPose ? 1 : 0;
        weights[p] += (target - weights[p]) * blendRate;
        if (Math.abs(weights[p] - target) < 0.008) weights[p] = target;
      });

      // Soft contact shadow directly under paws/body
      const shadowRx =
        weights.lie * 31 + weights.walk * 27 + weights.stand * 26 + weights.sit * 21;
      const shadowGrad = ctx.createRadialGradient(
        cx,
        groundY + 1,
        1,
        cx,
        groundY + 1,
        Math.max(14, shadowRx),
      );
      shadowGrad.addColorStop(0, 'rgba(131, 24, 67, 0.24)');
      shadowGrad.addColorStop(0.55, 'rgba(15, 118, 110, 0.12)');
      shadowGrad.addColorStop(1, 'rgba(15, 118, 110, 0)');
      ctx.save();
      ctx.translate(cx, groundY + 1);
      ctx.scale(1, 0.22);
      ctx.translate(-cx, -(groundY + 1));
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.arc(cx, groundY + 1, Math.max(14, shadowRx), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const flipX = !facingRightRef.current;
      const sp = cachedPinkSprites;

      // Subtle living motion per pose (pure 2D transforms on crisp photorealistic cutouts)
      if (sp.walk && weights.walk > 0.01) {
        const stride = prefersReduced ? 0 : t * 7.8;
        const bob = prefersReduced ? 0 : -Math.abs(Math.sin(stride)) * 2.2;
        const pitch = prefersReduced ? 0 : Math.sin(stride * 2) * 0.025;
        const squashY = prefersReduced ? 1 : 1 + Math.sin(stride * 2) * 0.018;
        drawGroundedPose(ctx, sp.walk, cx, groundY, POSE_HEIGHTS.walk, {
          alpha: weights.walk,
          flipX,
          scaleX: 1 / Math.sqrt(squashY),
          scaleY: squashY,
          rotation: flipX ? -pitch : pitch,
          offsetY: bob,
        });
      }

      if (sp.stand && weights.stand > 0.01) {
        const breath = prefersReduced ? 1 : 1 + Math.sin(t * 2.6) * 0.018;
        drawGroundedPose(ctx, sp.stand, cx, groundY, POSE_HEIGHTS.stand, {
          alpha: weights.stand,
          flipX,
          scaleX: 1 / Math.sqrt(breath),
          scaleY: breath,
        });
      }

      if (sp.sit && weights.sit > 0.01) {
        const breath = prefersReduced ? 1 : 1 + Math.sin(t * 2.2) * 0.02;
        const sway = prefersReduced ? 0 : Math.sin(t * 1.4) * 0.015;
        drawGroundedPose(ctx, sp.sit, cx, groundY, POSE_HEIGHTS.sit, {
          alpha: weights.sit,
          flipX,
          scaleX: 1 / Math.sqrt(breath),
          scaleY: breath,
          rotation: sway,
        });
      }

      if (sp.lie && weights.lie > 0.01) {
        const breath = prefersReduced ? 1 : 1 + Math.sin(t * 1.8) * 0.024;
        drawGroundedPose(ctx, sp.lie, cx, groundY + 1, POSE_HEIGHTS.lie, {
          alpha: weights.lie,
          flipX,
          scaleX: 1 + (breath - 1) * 0.35,
          scaleY: breath,
        });
      }

      // Instant safety fallback draw while non-requested pose finishes loading
      if (!sp[targetPose] && (sp.walk || sp.stand || sp.sit || sp.lie)) {
        const fbKey: PinkCatPose = sp.walk
          ? 'walk'
          : sp.stand
            ? 'stand'
            : sp.sit
              ? 'sit'
              : 'lie';
        const fbSprite = sp[fbKey];
        if (fbSprite) {
          drawGroundedPose(ctx, fbSprite, cx, groundY, POSE_HEIGHTS[fbKey], {
            alpha: 1,
            flipX,
          });
        }
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const onSpriteUpdate = () => {
      if (cancelled) return;
      if (hasUsablePinkSprite(poseRef.current)) {
        setReady(true);
      }
      if (prefersReduced) {
        drawFrame(performance.now());
      }
    };

    pinkListeners.add(onSpriteUpdate);
    if (hasUsablePinkSprite(poseRef.current)) {
      setReady(true);
      drawFrame(performance.now());
    }
    void preloadPinkCatSprites();

    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      cancelled = true;
      pinkListeners.delete(onSpriteUpdate);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="relative w-[94px] h-[66px] flex items-end justify-center select-none pointer-events-none">
      {!ready && (
        <img
          src={pinkCatFace2dSrc}
          alt="Mèo Hồng AI"
          width={44}
          height={44}
          referrerPolicy="no-referrer"
          className="w-11 h-11 object-contain drop-shadow-[0_4px_10px_rgba(190,24,93,0.18)]"
          style={{ transform: facingRight ? 'scaleX(1)' : 'scaleX(-1)' }}
        />
      )}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`w-[94px] h-[66px] block ${
          ready ? 'opacity-100' : 'opacity-0 absolute inset-0'
        }`}
      />
    </div>
  );
};
