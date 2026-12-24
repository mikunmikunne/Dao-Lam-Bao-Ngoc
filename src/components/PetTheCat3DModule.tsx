import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Fish,
  Hand,
  Heart,
  ShoppingBag,
  Sparkles,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { PetRewardState } from '../types/petCare';
import { formatVnd } from '../utils/formatters';
import whiteCatIdleSrc from '../assets/images/white_cat_belly_idle_opt.webp';
import whiteCatPurrSrc from '../assets/images/white_cat_belly_purr_opt.webp';
import whiteCatStretchSrc from '../assets/images/white_cat_belly_stretch_opt.webp';
import whiteCatPlaySrc from '../assets/images/white_cat_belly_play_opt.webp';

type WhiteCatPose = 'idle' | 'purr' | 'stretch' | 'play';
type SceneBackdropId = 'studio' | 'rose' | 'classroom' | 'space';
type PetInteractionMode = 'pet' | 'feather';

interface PetTheCat3DModuleProps {
  rewardState: PetRewardState;
  onSyncStrokes: (strokesDelta: number) => Promise<{
    unlockedMilestones: number;
    unlockedVnd: number;
  }>;
  onOpenCart: () => void;
  cartCount: number;
  onShowToast: (msg: string, tone?: 'success' | 'info' | 'urgent') => void;
}

interface CutoutSprite {
  canvas: HTMLCanvasElement;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  bottomTrimmed: boolean;
}

interface HeartParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  kind: 'heart' | 'sparkle';
  color: string;
  rot: number;
  vrot: number;
}

interface StarDot {
  nx: number;
  ny: number;
  r: number;
  phase: number;
  speed: number;
}

const POSE_SOURCES: Record<WhiteCatPose, string> = {
  idle: whiteCatIdleSrc,
  purr: whiteCatPurrSrc,
  stretch: whiteCatStretchSrc,
  play: whiteCatPlaySrc,
};

const POSE_MESSAGES: Record<WhiteCatPose, string> = {
  idle: 'Bé mèo trắng đang nằm ngửa khoe bụng · Rê hoặc chạm tay vuốt bé nhé!',
  purr: 'Gừ gừ êm ái · Bé mèo nhắm mắt hưởng thụ lắm rồi!',
  stretch: 'Bé mèo duỗi thẳng chân khoe đệm thịt hồng phấn đáng yêu!',
  play: 'Meow! Bé mèo giơ cả hai chân đùa giỡn bắt cần câu lông vũ!',
};

const CAT_SPEECH_LINES: Record<WhiteCatPose | 'treat' | 'milestone', string[]> = {
  idle: [
    'Nằm ngửa khoe bụng rồi nè~ Vuốt con đi sen ơi!',
    'Bụng con mềm lắm á, xoa nhẹ một cái đi nè~',
    'Hôm nay con ngoan lắm, thưởng con vài cái vuốt nha!',
  ],
  purr: [
    'Ôi sảng khoái quá đi mất! Vuốt con tiếp đi sen ơi~',
    'Gừ gừ... đúng chỗ ngứa rồi, đã quá trời luôn!',
    'Tay sen ấm áp quá, con sắp tan chảy mất thôi~',
    'Xoa nhẹ thêm chút nữa nha, con thích mê luôn!',
  ],
  stretch: [
    'Aaa duỗi bụng đã đời quá trời ơi! Đừng dừng lại nha~',
    'Khoe đệm thịt hồng phấn cho sen nè~ Xoa bụng con đi!',
    'Phê quá xá luôn! Vuốt tiếp để con ngủ ngon nào~',
    'Thương sen nhất nhà luôn á, vuốt con thêm nhé!',
  ],
  play: [
    'Meow! Đưa cần câu lại gần hơn con bắt nè!',
    'Hí hí, nhột quá đi mất~ Chơi với con nữa nha!',
    'Suýt bắt được rồi! Lắc nhanh lên nào sen ơi!',
    'Meow meow! Cho con thêm một cái vuốt nữa đi~',
  ],
  treat: [
    'Ngon xỉu luôn! Bánh cá thơm phức, cảm ơn sen!',
    'Măm măm... yêu sen nhất trên đời luôn á!',
  ],
  milestone: [
    'Yay! Đủ 100 lượt vuốt rồi, tặng sen +300đ nè!',
    'Sen vuốt giỏi quá! +300đ đã bay vào ví rồi nha~',
  ],
};

// Module-level sprite cache so returning to Vuốt Mèo shows the real white kitten immediately
const cachedWhiteCatSprites: Partial<Record<WhiteCatPose, CutoutSprite>> = {};
let whiteCatPreloadPromise: Promise<void> | null = null;
const whiteCatListeners = new Set<() => void>();

function preloadWhiteCatSprites(): Promise<void> {
  if (whiteCatPreloadPromise) return whiteCatPreloadPromise;
  const order: WhiteCatPose[] = ['idle', 'purr', 'stretch', 'play'];
  whiteCatPreloadPromise = (async () => {
    for (const pose of order) {
      if (cachedWhiteCatSprites[pose]) continue;
      try {
        const img = await loadImage(POSE_SOURCES[pose]);
        cachedWhiteCatSprites[pose] = keyWhiteCatGreenScreen(img, pose === 'purr');
        whiteCatListeners.forEach((fn) => fn());
      } catch {
        // Skip failed pose silently
      }
      await new Promise<void>((r) => window.setTimeout(r, 0));
    }
    whiteCatListeners.forEach((fn) => fn());
  })();
  return whiteCatPreloadPromise;
}

const BACKDROP_PRESETS: Record<
  SceneBackdropId,
  {
    label: string;
    shortLabel: string;
    cssBg: string;
    bgTop: string;
    bgBottom: string;
    cushionOuter: string;
    cushionInner: string;
    cushionRim: string;
    isSpace: boolean;
  }
> = {
  studio: {
    label: 'Ánh Nắng Ấm',
    shortLabel: 'Nắng Ấm',
    cssBg: '#F1E9DF',
    bgTop: '#FAF5EE',
    bgBottom: '#E6D9CA',
    cushionOuter: '#E2D4C4',
    cushionInner: '#FFFBF6',
    cushionRim: '#D5C3AF',
    isSpace: false,
  },
  rose: {
    label: 'Phòng Xanh Ngọc',
    shortLabel: 'Xanh Ngọc',
    cssBg: '#E6F7F2',
    bgTop: '#F3FCF9',
    bgBottom: '#D2EFE7',
    cushionOuter: '#A7E4D6',
    cushionInner: '#F4FFFC',
    cushionRim: '#5ECDB6',
    isSpace: false,
  },
  classroom: {
    label: 'Nắng Chiều',
    shortLabel: 'Nắng Chiều',
    cssBg: '#FEF4E0',
    bgTop: '#FFFBF2',
    bgBottom: '#F5DFBB',
    cushionOuter: '#F4C989',
    cushionInner: '#FFF9EE',
    cushionRim: '#E9AA51',
    isSpace: false,
  },
  space: {
    label: 'Vũ Trụ Sao',
    shortLabel: 'Vũ Trụ',
    cssBg: '#1D1B3B',
    bgTop: '#161430',
    bgBottom: '#2B245B',
    cushionOuter: '#3B3278',
    cushionInner: '#56479C',
    cushionRim: '#E879A9',
    isSpace: true,
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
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

/**
 * Chroma-keys pure bright studio green around snowy-white kitten fur and pink toe beans
 * with gentle edge despill so fine whiskers remain crisp without green halos.
 */
function keyWhiteCatGreenScreen(img: HTMLImageElement, featherBottom: boolean): CutoutSprite {
  const w = img.naturalWidth || 640;
  const h = img.naturalHeight || 478;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { canvas: off, minX: 0, maxX: w, minY: 0, maxY: h, bottomTrimmed: featherBottom };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Measure real corner green dominance for adaptive thresholding
  const corners = [
    (4 * w + 4) * 4,
    (4 * w + (w - 5)) * 4,
    ((h - 5) * w + 4) * 4,
    ((h - 5) * w + (w - 5)) * 4,
  ];
  let avgBgD = 0;
  let validCorners = 0;
  for (const idx of corners) {
    const sr = data[idx] / 255;
    const sg = data[idx + 1] / 255;
    const sb = data[idx + 2] / 255;
    const cd = sg - Math.max(sr, sb);
    if (cd > 0.2) {
      avgBgD += cd;
      validCorners++;
    }
  }
  avgBgD = validCorners > 0 ? avgBgD / validCorners : 0.56;

  const lowKey = clamp(avgBgD * 0.14, 0.04, 0.11);
  const highKey = clamp(avgBgD * 0.42, 0.13, 0.28);

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    // Soft bottom feather exclusively for the cropped purr pose so it nestles into the cushion
    const bottomFade = featherBottom
      ? 1 - smoothstep(h * 0.80, h * 0.995, y)
      : 1;

    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const maxRB = Math.max(r, b);
      const d = g - maxRB;

      let alpha = 1 - smoothstep(lowKey, highKey, d);

      // Gentle cleanup for faint green bounce along soft lower white fur edges
      if (g > 0.34 && d > lowKey * 0.68 && maxRB < 0.84) {
        alpha *= 1 - smoothstep(lowKey * 0.62, highKey * 0.72, d);
      }

      alpha *= bottomFade;

      if (alpha < 0.03) {
        data[i + 3] = 0;
        continue;
      }

      // Despill residual green tint on white fur & whiskers without muting pink paw pads
      if (d > 0.008) {
        const cap = Math.max(maxRB, (r + b) * 0.5) * 0.99;
        const strength = alpha < 0.98 ? 1 : smoothstep(0.008, 0.075, d);
        data[i + 1] = Math.round((g + (Math.min(g, cap) - g) * strength) * 255);
      }

      data[i + 3] = Math.round(clamp(alpha, 0, 1) * 255);

      if (alpha > 0.32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  if (maxX <= minX || maxY <= minY) {
    return { canvas: off, minX: 0, maxX: w, minY: 0, maxY: h, bottomTrimmed: featherBottom };
  }
  return { canvas: off, minX, maxX, minY, maxY, bottomTrimmed: featherBottom };
}

class CatPurrSynth {
  private ctx: AudioContext | null = null;
  private purrGain: GainNode | null = null;
  private oscLow: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private lfo: OscillatorNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140;
      filter.Q.value = 1.3;

      const gain = this.ctx.createGain();
      gain.gain.value = 0;

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 26;

      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 52;

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.55;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.045;

      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc1.start();
      osc2.start();
      lfo.start();

      this.purrGain = gain;
      this.oscLow = osc1;
      this.oscHarmonic = osc2;
      this.lfo = lfo;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setPurrIntensity(intensity: number, enabled: boolean) {
    if (!enabled) {
      if (this.purrGain && this.ctx) {
        this.purrGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    if (intensity <= 0.04 && !this.ctx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.purrGain) return;
    const clamped = Math.max(0, Math.min(1, intensity));
    this.purrGain.gain.setTargetAtTime(clamped * 0.09, ctx.currentTime, 0.09);
  }

  playMeow(enabled: boolean) {
    if (!enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(610, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.25);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  playMilestoneChime(enabled: boolean) {
    if (!enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const now = ctx.currentTime + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  dispose() {
    try {
      this.oscLow?.stop();
      this.oscHarmonic?.stop();
      this.lfo?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.purrGain = null;
    this.oscLow = null;
    this.oscHarmonic = null;
    this.lfo = null;
  }
}

function drawHeartShape(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.32);
  ctx.bezierCurveTo(x - s * 0.58, y - s * 0.12, x - s * 0.56, y - s * 0.72, x, y - s * 0.28);
  ctx.bezierCurveTo(x + s * 0.56, y - s * 0.72, x + s * 0.58, y - s * 0.12, x, y + s * 0.32);
  ctx.closePath();
  ctx.fill();
}

function drawSparkleShape(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const ax = x + Math.cos(a) * s;
    const ay = y + Math.sin(a) * s;
    const c = a + Math.PI / 4;
    const cx = x + Math.cos(c) * (s * 0.28);
    const cy = y + Math.sin(c) * (s * 0.28);
    if (i === 0) ctx.moveTo(ax, ay);
    else ctx.lineTo(ax, ay);
    ctx.lineTo(cx, cy);
  }
  ctx.closePath();
  ctx.fill();
}

function drawFeatherWand(ctx: CanvasRenderingContext2D, x: number, y: number, timeSec: number) {
  ctx.save();
  const sway = Math.sin(timeSec * 6.5) * 0.16;

  // Gentle wooden wand stick coming from bottom-right corner
  ctx.strokeStyle = '#9B6B43';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 98, y + 116);
  ctx.quadraticCurveTo(x + 42, y + 36, x, y - 4);
  ctx.stroke();

  // Golden string + little jingle bell
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y - 4);
  ctx.quadraticCurveTo(x - 10 + Math.sin(timeSec * 7) * 6, y + 16, x + Math.sin(timeSec * 5.8) * 9, y + 34);
  ctx.stroke();

  const fx = x + Math.sin(timeSec * 5.8) * 9;
  const fy = y + 34;

  // Colorful silky feathers fanning out
  ctx.translate(fx, fy);
  ctx.rotate(sway);
  const feathers = [
    { angle: -0.58, len: 30, w: 9, color: '#F472B6' },
    { angle: 0.0, len: 36, w: 10, color: '#2DD4BF' },
    { angle: 0.56, len: 28, w: 8.5, color: '#FBBF24' },
  ];
  feathers.forEach((f) => {
    ctx.save();
    ctx.rotate(f.angle);
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.ellipse(0, f.len * 0.52, f.w * 0.55, f.len * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, f.len * 0.92);
    ctx.stroke();
    ctx.restore();
  });

  // Tiny gold bell
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.arc(-1.5, -1.6, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export const PetTheCat3DModule: React.FC<PetTheCat3DModuleProps> = ({
  rewardState,
  onSyncStrokes,
  onOpenCart,
  cartCount,
  onShowToast,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const synthRef = useRef<CatPurrSynth | null>(null);

  const [backdropId, setBackdropId] = useState<SceneBackdropId>('studio');
  const [mode, setMode] = useState<PetInteractionMode>('pet');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [activePose, setActivePose] = useState<WhiteCatPose>('idle');
  const [pendingStrokesUi, setPendingStrokesUi] = useState<number>(0);
  const [treatNotice, setTreatNotice] = useState<boolean>(false);
  const [spritesReady, setSpritesReady] = useState<boolean>(() =>
    Boolean(cachedWhiteCatSprites.idle || cachedWhiteCatSprites.purr),
  );
  const [speechText, setSpeechText] = useState<string>(CAT_SPEECH_LINES.idle[0]);
  const [speechTick, setSpeechTick] = useState<number>(0);
  const speechIndexRef = useRef<number>(0);
  const lastSpeechMsRef = useRef<number>(0);

  const backdropRef = useRef<SceneBackdropId>(backdropId);
  const modeRef = useRef<PetInteractionMode>(mode);
  const soundRef = useRef<boolean>(soundEnabled);
  const targetPoseRef = useRef<WhiteCatPose>('idle');
  const lockedPoseUntilRef = useRef<number>(0);
  const strokeStreakRef = useRef<number>(0);
  const lastStrokeMsRef = useRef<number>(0);
  const lastMeowMsRef = useRef<number>(0);

  const pendingStrokesRef = useRef<number>(0);
  const syncingRef = useRef<boolean>(false);
  const syncTimerRef = useRef<number | null>(null);
  const onShowToastRef = useRef(onShowToast);
  const onSyncStrokesRef = useRef(onSyncStrokes);

  // Canvas animation mutable state (keeps React re-renders near zero)
  const animStateRef = useRef<{
    happiness: number;
    leanX: number;
    leanY: number;
    squash: number;
    pointerX: number;
    pointerY: number;
    pointerIn: boolean;
    pointerDown: boolean;
    treatBurstUntil: number;
    hearts: HeartParticle[];
    width: number;
    height: number;
    catBox: { cx: number; cy: number; rx: number; ry: number };
  }>({
    happiness: 0,
    leanX: 0,
    leanY: 0,
    squash: 0,
    pointerX: 0,
    pointerY: 0,
    pointerIn: false,
    pointerDown: false,
    treatBurstUntil: 0,
    hearts: [],
    width: 720,
    height: 500,
    catBox: { cx: 360, cy: 270, rx: 190, ry: 135 },
  });

  const triggerSpeech = useCallback(
    (category: WhiteCatPose | 'treat' | 'milestone', force = false) => {
      const now = performance.now();
      if (!force && now - lastSpeechMsRef.current < 1650) return;
      const lines = CAT_SPEECH_LINES[category];
      speechIndexRef.current = (speechIndexRef.current + 1) % lines.length;
      setSpeechText(lines[speechIndexRef.current]);
      setSpeechTick((v) => v + 1);
      lastSpeechMsRef.current = now;
    },
    [],
  );

  useEffect(() => {
    backdropRef.current = backdropId;
  }, [backdropId]);
  useEffect(() => {
    modeRef.current = mode;
    if (mode === 'feather') {
      targetPoseRef.current = 'play';
      setActivePose('play');
      lockedPoseUntilRef.current = performance.now() + 2600;
      triggerSpeech('play', true);
    }
  }, [mode, triggerSpeech]);
  useEffect(() => {
    soundRef.current = soundEnabled;
    if (!soundEnabled) {
      synthRef.current?.setPurrIntensity(0, false);
    }
  }, [soundEnabled]);
  useEffect(() => {
    onShowToastRef.current = onShowToast;
  }, [onShowToast]);
  useEffect(() => {
    onSyncStrokesRef.current = onSyncStrokes;
  }, [onSyncStrokes]);

  const spawnParticles = useCallback((x: number, y: number, count = 2, golden = false) => {
    const list = animStateRef.current.hearts;
    const heartColors = ['#F43F5E', '#EC4899', '#FB7185', '#F9A8D4'];
    const sparkleColors = ['#F59E0B', '#FBBF24', '#FDE68A', '#2DD4BF'];

    for (let i = 0; i < count; i++) {
      if (list.length > 64) list.shift();
      const isSparkle = golden || Math.random() < 0.36;
      const palette = isSparkle ? sparkleColors : heartColors;
      list.push({
        active: true,
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 42,
        vy: -(52 + Math.random() * 48),
        size: isSparkle ? 7 + Math.random() * 6 : 9 + Math.random() * 7,
        age: 0,
        life: 0.85 + Math.random() * 0.45,
        kind: isSparkle ? 'sparkle' : 'heart',
        color: palette[Math.floor(Math.random() * palette.length)],
        rot: (Math.random() - 0.5) * 0.5,
        vrot: (Math.random() - 0.5) * 1.4,
      });
    }
  }, []);

  const choosePoseAfterStroke = useCallback((forcePose?: WhiteCatPose, lockMs = 1500) => {
    const now = performance.now();
    if (forcePose) {
      targetPoseRef.current = forcePose;
      setActivePose(forcePose);
      lockedPoseUntilRef.current = now + lockMs;
      return;
    }

    if (modeRef.current === 'feather') {
      targetPoseRef.current = 'play';
      setActivePose('play');
      lockedPoseUntilRef.current = now + 1800;
      return;
    }

    if (now < lockedPoseUntilRef.current) return;

    const streak = strokeStreakRef.current;
    // Rotate cleanly across all 4 adorable photorealistic poses as the user pets
    let next: WhiteCatPose = 'purr';
    if (streak <= 2) {
      next = 'purr';
    } else if (streak % 9 === 0 || streak % 9 === 1 || streak % 9 === 2) {
      next = 'play';
    } else if (streak % 9 === 3 || streak % 9 === 4 || streak % 9 === 5) {
      next = 'stretch';
    } else {
      next = 'purr';
    }

    if (next !== targetPoseRef.current) {
      targetPoseRef.current = next;
      setActivePose(next);
      lockedPoseUntilRef.current = now + 1450;
    } else {
      lockedPoseUntilRef.current = now + 900;
    }
  }, []);

  const flushPendingStrokes = useCallback(async () => {
    if (syncingRef.current || pendingStrokesRef.current <= 0) return;
    const batch = Math.min(25, pendingStrokesRef.current);
    pendingStrokesRef.current -= batch;
    setPendingStrokesUi(pendingStrokesRef.current);
    syncingRef.current = true;

    try {
      const result = await onSyncStrokesRef.current(batch);
      if (result.unlockedVnd > 0) {
        synthRef.current?.playMilestoneChime(soundRef.current);
        const box = animStateRef.current.catBox;
        spawnParticles(box.cx, box.cy - 40, 12, true);
        spawnParticles(box.cx, box.cy - 20, 8, false);
        triggerSpeech('milestone', true);
        onShowToastRef.current(
          `Chúc mừng! Đạt mốc 100 lượt vuốt: +${formatVnd(result.unlockedVnd)} giảm giá vào ví!`,
          'success',
        );
      }
    } catch {
      pendingStrokesRef.current += batch;
      setPendingStrokesUi(pendingStrokesRef.current);
    } finally {
      syncingRef.current = false;
      if (pendingStrokesRef.current > 0) {
        syncTimerRef.current = window.setTimeout(() => {
          void flushPendingStrokes();
        }, 250);
      }
    }
  }, [spawnParticles, triggerSpeech]);

  const queueStroke = useCallback(
    (localX?: number, localY?: number, dx = 0, dy = 0, forcedPose?: WhiteCatPose) => {
      const now = performance.now();
      const state = animStateRef.current;

      if (now - lastStrokeMsRef.current > 2400) {
        strokeStreakRef.current = 0;
      }
      strokeStreakRef.current += 1;
      lastStrokeMsRef.current = now;

      state.happiness = Math.min(1, state.happiness + 0.30);
      state.squash = Math.min(1, state.squash + 0.42);
      state.leanX = clamp(state.leanX + dx * 0.22, -16, 16);
      state.leanY = clamp(state.leanY + dy * 0.18, -10, 10);

      choosePoseAfterStroke(forcedPose, forcedPose ? 2200 : 1450);
      triggerSpeech(targetPoseRef.current, strokeStreakRef.current === 1);

      const px = localX ?? state.catBox.cx;
      const py = localY ?? state.catBox.cy - 30;
      spawnParticles(px, py, modeRef.current === 'feather' ? 2 : 1, false);

      pendingStrokesRef.current += 1;
      setPendingStrokesUi(pendingStrokesRef.current);

      if (pendingStrokesRef.current >= 12) {
        if (syncTimerRef.current) {
          window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = null;
        }
        void flushPendingStrokes();
      } else if (!syncTimerRef.current) {
        syncTimerRef.current = window.setTimeout(() => {
          syncTimerRef.current = null;
          void flushPendingStrokes();
        }, 420);
      }
    },
    [choosePoseAfterStroke, flushPendingStrokes, spawnParticles, triggerSpeech],
  );

  // Flush remaining strokes on unmount
  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
      if (pendingStrokesRef.current > 0) {
        void flushPendingStrokes();
      }
    };
  }, [flushPendingStrokes]);

  // Main high-smoothness 2D photorealistic kitten canvas loop
  useEffect(() => {
    const container = stageRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const synth = new CatPurrSynth();
    synthRef.current = synth;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const stars: StarDot[] = Array.from({ length: 42 }, (_, idx) => ({
      nx: ((idx * 37.3) % 100) / 100,
      ny: ((idx * 61.7 + 13) % 72) / 100,
      r: 0.9 + (idx % 3) * 0.75,
      phase: idx * 0.9,
      speed: 1.4 + (idx % 4) * 0.45,
    }));

    const weights: Record<WhiteCatPose, number> = {
      idle: 1,
      purr: 0,
      stretch: 0,
      play: 0,
    };

    const updateCanvasSize = () => {
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 500;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      animStateRef.current.width = w;
      animStateRef.current.height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      animStateRef.current.catBox = {
        cx: w / 2,
        cy: h * 0.46,
        rx: Math.min(220, w * 0.34),
        ry: Math.min(155, h * 0.31),
      };
    };

    updateCanvasSize();
    const ro = new ResizeObserver(() => updateCanvasSize());
    ro.observe(container);

    let lastClientX = 0;
    let lastClientY = 0;
    let travelPx = 0;

    const isInsideCat = (lx: number, ly: number) => {
      const b = animStateRef.current.catBox;
      const dx = (lx - b.cx) / (b.rx * 1.15);
      const dy = (ly - b.cy) / (b.ry * 1.2);
      return dx * dx + dy * dy <= 1.25;
    };

    const handlePointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      travelPx = 0;
      animStateRef.current.pointerX = lx;
      animStateRef.current.pointerY = ly;
      animStateRef.current.pointerIn = true;
      animStateRef.current.pointerDown = true;

      const now = performance.now();
      if (modeRef.current === 'feather') {
        queueStroke(lx, ly, 0, -10, 'play');
      } else if (isInsideCat(lx, ly)) {
        queueStroke(lx, ly, 0, 0);
      }

      if (now - lastMeowMsRef.current > 2800 && isInsideCat(lx, ly)) {
        lastMeowMsRef.current = now;
        synth.playMeow(soundRef.current);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      const dx = e.clientX - lastClientX;
      const dy = e.clientY - lastClientY;
      const dist = Math.hypot(dx, dy);
      lastClientX = e.clientX;
      lastClientY = e.clientY;

      animStateRef.current.pointerX = lx;
      animStateRef.current.pointerY = ly;
      animStateRef.current.pointerIn = true;

      if (modeRef.current === 'feather') {
        canvas.style.cursor = 'none';
        if (dist > 8) {
          travelPx += dist;
          if (travelPx >= 42) {
            travelPx = 0;
            queueStroke(lx, ly, dx, dy, 'play');
          }
        }
        return;
      }

      const overCat = isInsideCat(lx, ly);
      canvas.style.cursor = overCat
        ? animStateRef.current.pointerDown
          ? 'grabbing'
          : 'grab'
        : 'default';

      if (overCat && dist > 1.5) {
        travelPx += dist;
        const threshold = animStateRef.current.pointerDown ? 24 : 36;
        if (travelPx >= threshold) {
          travelPx = 0;
          queueStroke(lx, ly, dx, dy);
        }
      }
    };

    const handlePointerUp = () => {
      animStateRef.current.pointerDown = false;
      travelPx = 0;
    };

    const handlePointerLeave = () => {
      animStateRef.current.pointerIn = false;
      animStateRef.current.pointerDown = false;
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('pointerup', handlePointerUp);

    let cancelled = false;
    let rafId = 0;
    let lastTime = performance.now();

    const drawSprite = (
      ctx: CanvasRenderingContext2D,
      sprite: CutoutSprite,
      cx: number,
      anchorY: number,
      maxW: number,
      maxH: number,
      opts: {
        alpha: number;
        scaleX: number;
        scaleY: number;
        offsetX: number;
        offsetY: number;
        rotation: number;
        bottomAlign: boolean;
      },
    ) => {
      if (opts.alpha <= 0.008) return;
      const cropW = Math.max(1, sprite.maxX - sprite.minX);
      const cropH = Math.max(1, sprite.maxY - sprite.minY);
      const fitScale = Math.min(maxW / cropW, maxH / cropH);
      const drawW = cropW * fitScale;
      const drawH = cropH * fitScale;

      ctx.save();
      ctx.globalAlpha = clamp(opts.alpha, 0, 1);
      ctx.translate(cx + opts.offsetX, anchorY + opts.offsetY);
      ctx.rotate(opts.rotation);
      ctx.scale(opts.scaleX, opts.scaleY);
      ctx.drawImage(
        sprite.canvas,
        sprite.minX,
        sprite.minY,
        cropW,
        cropH,
        -drawW / 2,
        opts.bottomAlign ? -drawH : -drawH / 2,
        drawW,
        drawH,
      );
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      if (cancelled) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!document.hidden) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const { width: w, height: h } = animStateRef.current;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const t = now / 1000;
          const theme = BACKDROP_PRESETS[backdropRef.current];
          const state = animStateRef.current;

          // 1. Cozy soft ambient backdrop gradient
          const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
          bgGrad.addColorStop(0, theme.bgTop);
          bgGrad.addColorStop(1, theme.bgBottom);
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, w, h);

          // Twinkling stars in Space mode
          if (theme.isSpace) {
            stars.forEach((st) => {
              const alpha = 0.28 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
              ctx.fillStyle = `rgba(255, 250, 230, ${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(st.nx * w, st.ny * h, st.r, 0, Math.PI * 2);
              ctx.fill();
            });
          } else {
            // Soft sunlit halo behind the kitten
            const halo = ctx.createRadialGradient(
              w / 2,
              h * 0.42,
              30,
              w / 2,
              h * 0.44,
              Math.min(w, h) * 0.65,
            );
            halo.addColorStop(0, 'rgba(255,255,255,0.68)');
            halo.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = halo;
            ctx.fillRect(0, 0, w, h);
          }

          // Smooth idle decay & return to relaxed belly-up pose after petting pauses
          state.happiness = Math.max(0, state.happiness - dt * 0.22);
          state.squash = Math.max(0, state.squash - dt * 3.1);
          state.leanX += (0 - state.leanX) * Math.min(1, dt * 6.5);
          state.leanY += (0 - state.leanY) * Math.min(1, dt * 6.5);
          synth.setPurrIntensity(state.happiness, soundRef.current);

          if (
            modeRef.current === 'pet' &&
            now - lastStrokeMsRef.current > 4600 &&
            targetPoseRef.current !== 'idle' &&
            now > lockedPoseUntilRef.current
          ) {
            targetPoseRef.current = 'idle';
            setActivePose('idle');
            triggerSpeech('idle', true);
          }

          // Cross-fade weights smoothly across the 4 photorealistic poses
          const fadeRate = prefersReduced ? 1 : Math.min(1, dt * 7.8);
          (['idle', 'purr', 'stretch', 'play'] as WhiteCatPose[]).forEach((p) => {
            const target = p === targetPoseRef.current ? 1 : 0;
            weights[p] += (target - weights[p]) * fadeRate;
            if (Math.abs(weights[p] - target) < 0.006) weights[p] = target;
          });

          // 2. Plush round cushion sitting underneath the white kitten (leaves room for bottom dock)
          const cushionCx = w / 2;
          const cushionCy = h * 0.57;
          const cushionRx = Math.min(315, w * 0.43);
          const cushionRy = Math.min(108, h * 0.21);

          // Ground shadow under cushion
          ctx.save();
          ctx.fillStyle = theme.isSpace ? 'rgba(6, 5, 18, 0.46)' : 'rgba(92, 68, 48, 0.14)';
          ctx.beginPath();
          ctx.ellipse(cushionCx, cushionCy + cushionRy * 0.26, cushionRx * 1.04, cushionRy * 0.88, 0, 0, Math.PI * 2);
          ctx.fill();

          // Cushion body rim
          const rimGrad = ctx.createLinearGradient(0, cushionCy - cushionRy, 0, cushionCy + cushionRy);
          rimGrad.addColorStop(0, theme.cushionOuter);
          rimGrad.addColorStop(1, theme.cushionRim);
          ctx.fillStyle = rimGrad;
          ctx.beginPath();
          ctx.ellipse(cushionCx, cushionCy + 6, cushionRx, cushionRy * 0.88, 0, 0, Math.PI * 2);
          ctx.fill();

          // Soft inner plush pillow nest
          const innerGrad = ctx.createRadialGradient(
            cushionCx,
            cushionCy - cushionRy * 0.22,
            18,
            cushionCx,
            cushionCy,
            cushionRx * 0.92,
          );
          innerGrad.addColorStop(0, theme.cushionInner);
          innerGrad.addColorStop(1, theme.cushionOuter);
          ctx.fillStyle = innerGrad;
          ctx.beginPath();
          ctx.ellipse(cushionCx, cushionCy - 5, cushionRx * 0.88, cushionRy * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();

          // Soft contact shadow directly under the kitten's fluffy white back
          ctx.fillStyle = theme.isSpace ? 'rgba(18, 12, 42, 0.36)' : 'rgba(120, 95, 78, 0.16)';
          ctx.beginPath();
          ctx.ellipse(cushionCx, cushionCy - 2, cushionRx * 0.56, cushionRy * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 3. Draw the 4 photorealistic white belly-up kitten poses with gentle living motion
          const sp = cachedWhiteCatSprites;
          const catCenterY = cushionCy - Math.min(82, h * 0.17);
          const stageScale = Math.min(w / 720, h / 500);
          const breath = prefersReduced ? 0 : Math.sin(t * (2.2 + state.happiness * 1.4));
          const purrBuzz =
            prefersReduced || state.happiness < 0.12
              ? 0
              : Math.sin(t * 28) * 1.15 * state.happiness;
          const squashAmt = state.squash * 0.045;

          const maxWideW = Math.min(500, w * 0.72);
          const maxWideH = Math.min(310, h * 0.59);
          const maxTallW = Math.min(430, w * 0.62);
          const maxTallH = Math.min(325, h * 0.62);

          if (sp.idle && weights.idle > 0.01) {
            drawSprite(ctx, sp.idle, cushionCx, catCenterY + 6, maxWideW, maxWideH, {
              alpha: weights.idle,
              scaleX: 1 - squashAmt * 0.6 - breath * 0.01,
              scaleY: 1 + squashAmt * 0.7 + breath * 0.018,
              offsetX: state.leanX * 0.65,
              offsetY: state.leanY * 0.55 + purrBuzz,
              rotation: Math.sin(t * 1.1) * 0.012 + state.leanX * 0.002,
              bottomAlign: false,
            });
          }

          if (sp.purr && weights.purr > 0.01) {
            // Anchor near cushion front edge so the feathered lower belly melts softly into the pillow
            const purrAnchorY = cushionCy + cushionRy * 0.44;
            drawSprite(ctx, sp.purr, cushionCx, purrAnchorY, maxTallW * 0.9, maxTallH * 0.94, {
              alpha: weights.purr,
              scaleX: 1 + breath * 0.016 - squashAmt * 0.5,
              scaleY: 1 + breath * 0.022 + squashAmt * 0.65,
              offsetX: state.leanX * 0.55,
              offsetY: state.leanY * 0.35 + purrBuzz * 1.4,
              rotation: Math.sin(t * 1.8) * 0.018 + state.leanX * 0.003,
              bottomAlign: true,
            });
          }

          if (sp.stretch && weights.stretch > 0.01) {
            const stretchPulse = prefersReduced ? 0 : Math.sin(t * 3.1) * 0.024;
            drawSprite(ctx, sp.stretch, cushionCx, catCenterY + 4, maxWideW * 1.04, maxWideH * 1.02, {
              alpha: weights.stretch,
              scaleX: 1 + stretchPulse + squashAmt * 0.4,
              scaleY: 1 + breath * 0.018 - stretchPulse * 0.35,
              offsetX: state.leanX * 0.6,
              offsetY: state.leanY * 0.4 + purrBuzz,
              rotation: Math.sin(t * 1.5) * 0.022,
              bottomAlign: false,
            });
          }

          if (sp.play && weights.play > 0.01) {
            const bounce = prefersReduced ? 0 : -Math.abs(Math.sin(t * 5.2)) * 7;
            const wiggle = prefersReduced ? 0 : Math.sin(t * 6.4) * 0.032;
            const wandLeanX =
              modeRef.current === 'feather' && state.pointerIn
                ? clamp((state.pointerX - cushionCx) * 0.08, -22, 22)
                : state.leanX * 0.8;
            drawSprite(ctx, sp.play, cushionCx, cushionCy + cushionRy * 0.48, maxTallW, maxTallH, {
              alpha: weights.play,
              scaleX: 1 - squashAmt * 0.4 + Math.sin(t * 5.2) * 0.012,
              scaleY: 1 + squashAmt * 0.6 + Math.abs(Math.sin(t * 5.2)) * 0.018,
              offsetX: wandLeanX,
              offsetY: bounce * Math.max(0.7, stageScale) + state.leanY * 0.35,
              rotation: wiggle + wandLeanX * 0.0028,
              bottomAlign: true,
            });
          }

          // 4. Floating hearts & sparkles
          for (let i = state.hearts.length - 1; i >= 0; i--) {
            const p = state.hearts[i];
            p.age += dt;
            if (p.age >= p.life) {
              state.hearts.splice(i, 1);
              continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= 0.985;
            p.rot += p.vrot * dt;
            const lifeFrac = p.age / p.life;
            const alpha = lifeFrac < 0.2 ? lifeFrac / 0.2 : 1 - (lifeFrac - 0.2) / 0.8;
            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1);
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            if (p.kind === 'heart') {
              drawHeartShape(ctx, 0, 0, p.size * (0.9 + lifeFrac * 0.3));
            } else {
              drawSparkleShape(ctx, 0, 0, p.size * (0.85 + Math.sin(lifeFrac * Math.PI) * 0.4));
            }
            ctx.restore();
          }

          // 5. Interactive feather wand sprite following pointer
          if (modeRef.current === 'feather' && state.pointerIn) {
            drawFeatherWand(ctx, state.pointerX, state.pointerY, t);
          }

          // Subtle treat shimmer ring on Bánh cá
          if (now < state.treatBurstUntil) {
            const frac = 1 - (state.treatBurstUntil - now) / 1400;
            ctx.save();
            ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - frac) * 0.55})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(
              cushionCx,
              catCenterY,
              80 + frac * 170,
              52 + frac * 110,
              0,
              0,
              Math.PI * 2,
            );
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    const onSpriteReady = () => {
      if (cancelled) return;
      if (cachedWhiteCatSprites.idle || cachedWhiteCatSprites.purr) {
        setSpritesReady(true);
      }
    };

    whiteCatListeners.add(onSpriteReady);
    if (cachedWhiteCatSprites.idle || cachedWhiteCatSprites.purr) {
      setSpritesReady(true);
    }
    void preloadWhiteCatSprites();
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      cancelled = true;
      whiteCatListeners.delete(onSpriteReady);
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('pointerup', handlePointerUp);
      synth.dispose();
    };
  }, [queueStroke, triggerSpeech]);

  const handleGiveFishTreat = () => {
    synthRef.current?.playMeow(soundEnabled);
    setTreatNotice(true);
    window.setTimeout(() => setTreatNotice(false), 2000);
    animStateRef.current.treatBurstUntil = performance.now() + 1400;
    triggerSpeech('treat', true);
    const b = animStateRef.current.catBox;
    spawnParticles(b.cx, b.cy - 25, 10, true);
    queueStroke(b.cx, b.cy - 10, 0, -6, 'stretch');
    queueStroke(b.cx + 18, b.cy - 18, 4, -4, 'stretch');
  };

  const totalDisplayedStrokesToday = rewardState.strokesToday + pendingStrokesUi;
  const currentMilestoneStrokes = totalDisplayedStrokesToday % rewardState.strokesPerMilestone;
  const reachedDailyCap = rewardState.claimsToday >= rewardState.maxDailyMilestones;
  const progressPercent = reachedDailyCap
    ? 100
    : Math.round((currentMilestoneStrokes / rewardState.strokesPerMilestone) * 100);
  const dailyEarnedVnd = rewardState.claimsToday * rewardState.vndPerMilestone;

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-16 sm:pb-20 space-y-3.5 sm:space-y-5">
      {/* Top Header & Daily Reward Tracker */}
      <div className="bg-white rounded-xl sm:rounded-md border border-[#CFECE6] p-3.5 sm:p-6 shadow-sm shadow-teal-900/5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div>
            <p className="text-[11px] sm:text-xs font-semibold text-[#B93D22] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#B93D22] shrink-0" />
              <span className="truncate">Góc Thư Giãn &amp; Tích Điểm · Mèo Trắng Chân Thật</span>
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-4xl font-extrabold text-[#102A28] tracking-tight text-balance leading-[1.18]">
              Vuốt Bụng Mèo Trắng nhận quà giảm giá giỏ hàng
            </h1>
            <p className="mt-1 text-xs sm:text-base font-medium text-[#B93D22] leading-snug">
              Mỗi <strong className="font-bold text-[#A93218]">100 lượt vuốt hợp lệ</strong> nhận{' '}
              <strong className="font-bold text-[#A93218]">300 VNĐ</strong> · Tối đa{' '}
              <strong className="font-bold text-[#A93218]">5 mốc/ngày (1.500 VNĐ/ngày)</strong> trừ thẳng khi
              quét mã QR.
            </p>
          </div>

          <div className="flex items-stretch justify-between sm:justify-start gap-2.5 sm:gap-3 shrink-0">
            <div className="flex-1 sm:flex-initial rounded-xl sm:rounded-md bg-[#F4FBF9] border border-[#CFECE6] px-3 py-2 sm:px-4 sm:py-2.5 text-left">
              <p className="text-[10.5px] sm:text-[11px] font-semibold text-[#4E6B68] whitespace-nowrap">
                Ví giảm giá khả dụng
              </p>
              <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0F766E] tabular-nums leading-tight">
                {formatVnd(rewardState.balanceVnd)}
              </p>
            </div>
            <button
              id="petcat-open-cart-button"
              name="use-reward-in-cart"
              type="button"
              aria-label={`Mở giỏ hàng để dùng ví giảm giá (${cartCount} sản phẩm)`}
              onClick={onOpenCart}
              className="px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl sm:rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 shadow-sm shadow-teal-900/10 cursor-pointer transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Dùng ngay ({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Progress Bar & 5 Daily Milestone Chips */}
        <div className="mt-3.5 sm:mt-5 pt-3 sm:pt-4 border-t border-[#E2F4EF] grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-center">
          <div className="lg:col-span-7 space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-semibold">
              <span className="text-[#102A28] truncate">
                {reachedDailyCap
                  ? 'Đã đạt 5/5 mốc hôm nay (1.500đ)!'
                  : `Mốc kế (+300đ): ${currentMilestoneStrokes} / 100 lượt`}
              </span>
              <span className="text-[#0F766E] tabular-nums shrink-0">
                {totalDisplayedStrokesToday} / 500 lượt
              </span>
            </div>
            <div className="w-full h-2.5 sm:h-3 rounded-full bg-[#DCF5EE] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#14B8A6] to-[#0F766E] transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row sm:items-center lg:justify-end gap-1.5 sm:gap-2">
            <div className="grid grid-cols-5 sm:flex items-center gap-1 sm:gap-1.5 w-full sm:w-auto">
              {[1, 2, 3, 4, 5].map((milestoneNum) => {
                const unlocked = rewardState.claimsToday >= milestoneNum;
                return (
                  <div
                    key={milestoneNum}
                    className={`px-1 py-1 sm:px-2.5 sm:py-1.5 rounded border text-[10px] sm:text-xs font-bold tabular-nums flex items-center justify-center gap-0.5 sm:gap-1 whitespace-nowrap ${
                      unlocked
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                        : 'bg-[#F4FBF9] border-[#CFECE6] text-[#4E6B68]'
                    }`}
                  >
                    <Heart className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 ${unlocked ? 'fill-[#047857]' : ''}`} />
                    <span>+300đ</span>
                  </div>
                );
              })}
            </div>
            <span className="text-[11px] sm:text-xs font-bold text-[#102A28] tabular-nums text-right sm:ml-1 whitespace-nowrap">
              ({formatVnd(dailyEarnedVnd)} / 1.500đ)
            </span>
          </div>
        </div>
      </div>

      {/* Photorealistic 4-Pose White Belly-Up Cat Stage + Collapsible Bottom Dock */}
      <div
        id="petcat-stage"
        ref={stageRef}
        className="relative h-[460px] sm:h-[540px] rounded-xl sm:rounded-md border border-[#CFECE6] overflow-hidden shadow-md shadow-teal-900/10 select-none touch-none"
        style={{
          backgroundColor: BACKDROP_PRESETS[backdropId].cssBg,
        }}
      >
        {/* Minimal Top-Left Reaction Readout */}
        <div className="absolute top-3 left-3 right-3 sm:right-auto sm:top-4 sm:left-4 z-10 pointer-events-none sm:max-w-[85%]">
          <div className="inline-block rounded-lg sm:rounded-md bg-white/92 border border-[#CFECE6] px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-sm max-w-full">
            <p className="text-[11px] sm:text-xs font-bold text-[#102A28] truncate">
              {treatNotice
                ? 'Ngon quá meow! Bé mèo đang thưởng thức bánh cá!'
                : mode === 'feather'
                  ? 'Đưa cần câu lông vũ qua lại để bé mèo vờn bắt!'
                  : POSE_MESSAGES[activePose]}
            </p>
          </div>
        </div>

        {/* Cute Floating Comic Speech Bubble Right Above the White Kitten */}
        <div
          key={speechTick}
          className="phc-bubble-pop absolute left-1/2 top-[56px] sm:top-[62px] z-10 pointer-events-none w-[86%] max-w-[300px] sm:w-auto sm:max-w-[380px]"
        >
          <div className="relative rounded-2xl bg-white/95 border-2 border-[#F9A8D4] px-3 py-1.5 sm:px-4 sm:py-2 shadow-md shadow-pink-900/10 text-center">
            <p className="text-[11.5px] sm:text-[13px] font-bold text-[#102A28] leading-snug">
              {speechText}
            </p>
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-white border-r-2 border-b-2 border-[#F9A8D4] rotate-45 absolute -bottom-[6px] sm:-bottom-[7px] left-1/2 -translate-x-1/2"
            />
          </div>
        </div>

        {/* Loading shimmer placeholder before first WebP frame decodes */}
        {!spritesReady && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <p className="text-xs font-semibold text-[#4E6B68]">Đang chuẩn bị bé mèo trắng...</p>
          </div>
        )}

        {/* Crisp Responsive 2D Canvas Stage */}
        <canvas
          ref={canvasRef}
          aria-label="Sân chơi vuốt bụng mèo trắng chân thật 4 chuyển động"
          className="w-full h-full block"
        />

        {/* Collapsible Bottom Control Dock (Exact transform slide on both mobile & desktop) */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 bottom-2.5 sm:bottom-4 z-20 transition-transform duration-300 w-[95%] sm:w-[min(820px,94%)] ${
            dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
          }`}
        >
          <div className="flex justify-center mb-1">
            <button
              id="petcat-toggle-dock-button"
              name="toggle-petcat-controls"
              type="button"
              aria-expanded={!dockCollapsed}
              aria-label={dockCollapsed ? 'Mở bảng điều khiển vuốt mèo' : 'Thu gọn bảng điều khiển vuốt mèo'}
              onClick={() => setDockCollapsed((v) => !v)}
              className="px-3 py-1 rounded-t-xl bg-white/95 border border-[#CFECE6] border-b-0 text-[10.5px] sm:text-[11px] font-bold text-[#102A28] inline-flex items-center gap-1 shadow-sm cursor-pointer hover:text-[#0F766E] whitespace-nowrap"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mở điều khiển</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thu gọn điều khiển</span>
                </>
              )}
            </button>
          </div>

          <div
            id="petcat-control-dock"
            role="toolbar"
            aria-label="Thanh điều khiển tương tác vuốt mèo"
            className="rounded-xl sm:rounded-md bg-white/95 border border-[#CFECE6] p-2 sm:p-3 shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2.5"
          >
            {/* Row 1 on mobile: 3 Interaction Buttons + Compact Sound Button */}
            <div className="grid grid-cols-4 sm:flex items-center gap-1 sm:gap-1.5">
              <button
                id="petcat-mode-hand-button"
                name="petcat-mode-hand"
                type="button"
                aria-pressed={mode === 'pet'}
                aria-label="Chọn chế độ vuốt mèo bằng tay"
                onClick={() => setMode('pet')}
                className={`px-1.5 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg sm:rounded-xl text-[10.5px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  mode === 'pet'
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-[#E6F8F4] text-[#102A28] hover:bg-[#D5F3EB]'
                }`}
              >
                <Hand className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                <span>Vuốt tay</span>
              </button>
              <button
                id="petcat-mode-feather-button"
                name="petcat-mode-feather"
                type="button"
                aria-pressed={mode === 'feather'}
                aria-label="Chọn chế độ chơi bằng cần câu lông vũ"
                onClick={() => setMode('feather')}
                className={`px-1.5 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg sm:rounded-xl text-[10.5px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  mode === 'feather'
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-[#E6F8F4] text-[#102A28] hover:bg-[#D5F3EB]'
                }`}
              >
                <Wand2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                <span>Cần câu</span>
              </button>
              <button
                id="petcat-give-treat-button"
                name="give-fish-treat"
                type="button"
                aria-label="Tặng bánh cá cho mèo trắng"
                onClick={handleGiveFishTreat}
                className="px-1.5 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg sm:rounded-xl bg-[#FFF7DF] hover:bg-[#FEEBC8] text-[#B45309] text-[10.5px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Fish className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                <span>Bánh cá</span>
              </button>
              <button
                id="petcat-sound-toggle-mobile"
                name="toggle-sound-mobile"
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                aria-label={soundEnabled ? 'Tắt âm thanh mèo grừ' : 'Bật âm thanh mèo grừ'}
                className={`sm:hidden px-1.5 py-1.5 rounded-lg border text-[10.5px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                  soundEnabled
                    ? 'border-[#99F6E4] bg-[#E6F8F4] text-[#0F766E]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3 h-3 shrink-0" aria-hidden="true" />
                )}
                <span>{soundEnabled ? 'Tiếng' : 'Tắt'}</span>
              </button>
            </div>

            {/* Row 2 on mobile: 4 Equal Backdrop Buttons + Desktop Sound Button */}
            <div className="grid grid-cols-4 sm:flex items-center gap-1 sm:gap-1.5">
              {(Object.keys(BACKDROP_PRESETS) as SceneBackdropId[]).map((id) => (
                <button
                  key={id}
                  id={`petcat-backdrop-${id}-button`}
                  name={`backdrop-${id}`}
                  type="button"
                  aria-pressed={backdropId === id}
                  aria-label={`Chọn phông nền ${BACKDROP_PRESETS[id].label}`}
                  onClick={() => setBackdropId(id)}
                  className={`px-1 py-1 sm:px-2 sm:py-1 rounded-lg sm:rounded-xl text-[10px] sm:text-[11px] font-semibold cursor-pointer whitespace-nowrap text-center transition-colors ${
                    backdropId === id
                      ? 'bg-[#102A28] text-white'
                      : 'bg-[#F2FBF8] text-[#4E6B68] hover:bg-[#E2F4EF]'
                  }`}
                >
                  <span className="sm:hidden">{BACKDROP_PRESETS[id].shortLabel}</span>
                  <span className="hidden sm:inline">{BACKDROP_PRESETS[id].label}</span>
                </button>
              ))}

              <button
                id="petcat-sound-toggle-desktop"
                name="toggle-sound-desktop"
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                aria-label={soundEnabled ? 'Tắt âm thanh mèo grừ' : 'Bật âm thanh mèo grừ'}
                className={`hidden sm:inline-flex px-2.5 py-1 rounded-xl border text-[11px] font-semibold items-center gap-1 cursor-pointer whitespace-nowrap ${
                  soundEnabled
                    ? 'border-[#99F6E4] bg-[#E6F8F4] text-[#0F766E]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{soundEnabled ? 'Âm thanh' : 'Tắt tiếng'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
