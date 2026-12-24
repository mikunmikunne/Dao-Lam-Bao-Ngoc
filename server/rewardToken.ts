import crypto from 'node:crypto';
import {
  MAX_DAILY_MILESTONES,
  MAX_DAILY_VND,
  REWARD_SIGNING_SECRET,
  STROKES_PER_MILESTONE,
  VND_PER_MILESTONE,
} from './constants.ts';

export interface RewardTokenPayload {
  id: string;
  date: string;
  strokesToday: number;
  claimsToday: number;
  balanceVnd: number;
  totalStrokesAllTime: number;
  version: number;
}

export const walletVersionStore = new Map<string, number>();

export function getVietnamDateIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(),
  );
}

function createFreshRewardPayload(): RewardTokenPayload {
  const id = crypto.randomBytes(12).toString('hex');
  walletVersionStore.set(id, 1);
  return {
    id,
    date: getVietnamDateIso(),
    strokesToday: 0,
    claimsToday: 0,
    balanceVnd: 0,
    totalStrokesAllTime: 0,
    version: 1,
  };
}

export function signRewardToken(payload: RewardTokenPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', REWARD_SIGNING_SECRET)
    .update(b64)
    .digest('hex');
  return `${b64}.${sig}`;
}

export function verifyAndNormalizeRewardToken(rawToken: unknown): RewardTokenPayload {
  if (typeof rawToken !== 'string' || !rawToken.includes('.')) {
    return createFreshRewardPayload();
  }
  const parts = rawToken.split('.');
  if (parts.length !== 2) return createFreshRewardPayload();
  const [b64, receivedSig] = parts;
  if (!b64 || !receivedSig) return createFreshRewardPayload();

  const expectedSig = crypto
    .createHmac('sha256', REWARD_SIGNING_SECRET)
    .update(b64)
    .digest('hex');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const receivedBuf = Buffer.from(receivedSig.trim().toLowerCase(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return createFreshRewardPayload();
  if (!crypto.timingSafeEqual(expectedBuf, receivedBuf)) return createFreshRewardPayload();

  try {
    const parsed = JSON.parse(
      Buffer.from(b64, 'base64url').toString('utf8'),
    ) as Partial<RewardTokenPayload>;
    if (
      typeof parsed.id !== 'string' ||
      !/^[a-f0-9]{16,32}$/.test(parsed.id) ||
      typeof parsed.date !== 'string' ||
      !Number.isInteger(parsed.strokesToday) ||
      !Number.isInteger(parsed.claimsToday) ||
      !Number.isInteger(parsed.balanceVnd) ||
      !Number.isInteger(parsed.totalStrokesAllTime) ||
      !Number.isInteger(parsed.version)
    ) {
      return createFreshRewardPayload();
    }

    // Prevent token replay against stale version in active server memory
    const latestVersion = walletVersionStore.get(parsed.id);
    if (latestVersion !== undefined && (parsed.version as number) < latestVersion) {
      return createFreshRewardPayload();
    }

    const todayVn = getVietnamDateIso();
    const isSameDay = parsed.date === todayVn;
    const clampedBalance = Math.max(0, Math.min(500000, Number(parsed.balanceVnd)));
    const clampedClaims = isSameDay
      ? Math.max(0, Math.min(MAX_DAILY_MILESTONES, Number(parsed.claimsToday)))
      : 0;
    const clampedStrokesToday = isSameDay
      ? Math.max(0, Math.min(10000, Number(parsed.strokesToday)))
      : 0;

    return {
      id: parsed.id,
      date: todayVn,
      strokesToday: clampedStrokesToday,
      claimsToday: clampedClaims,
      balanceVnd: clampedBalance,
      totalStrokesAllTime: Math.max(0, Number(parsed.totalStrokesAllTime)),
      version: Math.max(1, Number(parsed.version)),
    };
  } catch {
    return createFreshRewardPayload();
  }
}

export function formatRewardState(payload: RewardTokenPayload) {
  return {
    date: payload.date,
    strokesToday: payload.strokesToday,
    claimsToday: payload.claimsToday,
    maxDailyMilestones: MAX_DAILY_MILESTONES,
    strokesPerMilestone: STROKES_PER_MILESTONE,
    vndPerMilestone: VND_PER_MILESTONE,
    maxDailyVnd: MAX_DAILY_VND,
    balanceVnd: payload.balanceVnd,
    totalStrokesAllTime: payload.totalStrokesAllTime,
  };
}
