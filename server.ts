import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { GoogleGenAI } from '@google/genai';
import type {
  BookingRecord,
  DetailedShippingAddress,
  HealthLogEntry,
  PetProfile,
  PetReminder,
  ShopOrderItem,
  ShopOrderRecord,
  ShopOrderStatus,
} from './src/types/petCare.ts';
import {
  RESET_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  getExpectedOrigin,
  getInitiatorOrigin,
  getRedirectUri,
  isAllowedRequestOrigin,
  isHttpsRequest,
  renderOAuthCallbackHtml,
  takeOneTimeCrossOriginForward,
} from './server/oauthHelpers.ts';
import {
  addHealthLogForAccount,
  addReminderForAccount,
  cancelAllBookingsForAccount,
  cancelBookingForAccount,
  changeOrSetAccountPassword,
  completePasswordReset,
  createBookingForAccount,
  createPetForAccount,
  createShopOrder,
  createUserSession,
  deletePetForAccount,
  getAccountBySessionId,
  listShopOrders,
  loginNativeAccount,
  registerNativeAccount,
  revokeUserSession,
  saveAccountAiQuota,
  startPasswordReset,
  syncLegacyAccountData,
  toCustomerDto,
  toggleReminderForAccount,
  updateAccountProfile,
  updateShopOrder,
  upsertOrSyncGoogleAccount,
} from './server/petCareStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const AI_QUOTA_MAX_QUESTIONS = 19; // Dưới 20 câu mỗi 6 tiếng (< 20 = tối đa 19 câu)
const AI_QUOTA_WINDOW_HOURS = 6;
const AI_QUOTA_WINDOW_MS = AI_QUOTA_WINDOW_HOURS * 60 * 60 * 1000;
const AI_QUOTA_COOKIE_NAME = 'phc_meo_quota';

interface CatalogEntry {
  name: string;
  priceVnd: number;
}

const PRODUCT_CATALOG: Record<string, CatalogEntry> = {
  collar_bell: { name: 'Vòng cổ chuông Đỏ may mắn', priceVnd: 95000 },
  collar_leather_tag: { name: 'Vòng Cổ Da Bò Khắc Tên Chống Lạc', priceVnd: 145000 },
  collar_ribbon_pastel: { name: 'Vòng Cổ Ren Hoa Cúc Pastel', priceVnd: 115000 },
  collar_reflective_sport: { name: 'Vòng Cổ Thể Thao Phản Quang Đêm', priceVnd: 125000 },
  hoodie_orange: { name: 'Áo Hoodie Cam Năng Động', priceVnd: 215000 },
  outfit_tet: { name: 'Áo Tết Gấm Đỏ Tài Lộc Chó Mèo', priceVnd: 245000 },
  outfit_christmas: { name: 'Áo Giáng Sinh Tuần Lộc Ấm Áp', priceVnd: 235000 },
  outfit_raincoat: { name: 'Áo Đi Mưa Trong Suốt Viền Vàng Chó Mèo', priceVnd: 195000 },
  leash_harness_y: { name: 'Bộ Yếm Ngực Chống Giật & Dây Dắt Đệm Êm', priceVnd: 265000 },
  leash_retractable: { name: 'Dây Dắt Tự Thu Gọn Chống Rối 5m', priceVnd: 290000 },
  party_hat: { name: 'Nón Len Sinh Nhật Dễ Thương', priceVnd: 110000 },
  sunglasses: { name: 'Kính Râm Thời Trang', priceVnd: 135000 },
  bowtie: { name: 'Nơ Cổ Quý Tộc', priceVnd: 85000 },
  space_backpack: { name: 'Balo Phi Hành Gia Mini', priceVnd: 340000 },
};

const VALID_SIZES = new Set(['S', 'M', 'L']);

const STROKES_PER_MILESTONE = 100;
const VND_PER_MILESTONE = 300;
const MAX_DAILY_MILESTONES = 5;
const MAX_DAILY_VND = MAX_DAILY_MILESTONES * VND_PER_MILESTONE;

const REWARD_SIGNING_SECRET =
  (process.env.REWARD_SIGNING_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

interface RewardTokenPayload {
  id: string;
  date: string;
  strokesToday: number;
  claimsToday: number;
  balanceVnd: number;
  totalStrokesAllTime: number;
  version: number;
}

const walletVersionStore = new Map<string, number>();

interface AiQuotaTokenPayload {
  id: string;
  timestamps: number[];
  version: number;
}

const aiQuotaStore = new Map<string, { timestamps: number[]; version: number }>();

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiApiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (cachedGeminiClient && cachedGeminiApiKey === apiKey) {
    return cachedGeminiClient;
  }
  cachedGeminiApiKey = apiKey;
  cachedGeminiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedGeminiClient;
}

function readCookieValue(req: Request, name: string): string {
  const rawCookie = req.headers.cookie;
  if (!rawCookie || typeof rawCookie !== 'string') return '';
  const pairs = rawCookie.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim());
      } catch {
        return pair.slice(idx + 1).trim();
      }
    }
  }
  return '';
}

function pruneActiveTimestamps(raw: unknown, now = Date.now()): number[] {
  if (!Array.isArray(raw)) return [];
  const cutoff = now - AI_QUOTA_WINDOW_MS;
  return raw
    .map((val) => Math.floor(Number(val)))
    .filter((ts) => Number.isInteger(ts) && ts >= 1700000000000 && ts > cutoff && ts <= now + 5000)
    .sort((a, b) => a - b)
    .slice(-AI_QUOTA_MAX_QUESTIONS);
}

function mergeTimestampLists(primary: number[], extra: number[], now = Date.now()): number[] {
  const combined = [...pruneActiveTimestamps(primary, now), ...pruneActiveTimestamps(extra, now)].sort(
    (a, b) => a - b,
  );
  const deduped: number[] = [];
  for (const ts of combined) {
    if (deduped.length === 0 || ts - deduped[deduped.length - 1] > 1500) {
      deduped.push(ts);
    }
  }
  return deduped.slice(-AI_QUOTA_MAX_QUESTIONS);
}

function createFreshAiQuotaPayload(): AiQuotaTokenPayload {
  const id = crypto.randomBytes(12).toString('hex');
  aiQuotaStore.set(id, { timestamps: [], version: 1 });
  return { id, timestamps: [], version: 1 };
}

function signAiQuotaToken(payload: AiQuotaTokenPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', REWARD_SIGNING_SECRET)
    .update(`quota:${b64}`)
    .digest('hex');
  return `${b64}.${sig}`;
}

function verifyAndResolveAiQuota(
  req: Request,
  bodyToken?: unknown,
  firestoreTimestamps?: unknown,
): AiQuotaTokenPayload {
  const now = Date.now();
  const candidates = [
    typeof bodyToken === 'string' ? bodyToken : '',
    typeof req.headers['x-meo-quota-token'] === 'string'
      ? req.headers['x-meo-quota-token']
      : '',
    readCookieValue(req, AI_QUOTA_COOKIE_NAME),
  ].filter(Boolean);

  let resolved: AiQuotaTokenPayload | null = null;

  for (const rawToken of candidates) {
    if (!rawToken.includes('.')) continue;
    const parts = rawToken.split('.');
    if (parts.length !== 2) continue;
    const [b64, receivedSig] = parts;
    if (!b64 || !receivedSig) continue;

    const expectedSig = crypto
      .createHmac('sha256', REWARD_SIGNING_SECRET)
      .update(`quota:${b64}`)
      .digest('hex');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    const receivedBuf = Buffer.from(receivedSig.trim().toLowerCase(), 'utf8');
    if (expectedBuf.length !== receivedBuf.length) continue;
    if (!crypto.timingSafeEqual(expectedBuf, receivedBuf)) continue;

    try {
      const parsed = JSON.parse(
        Buffer.from(b64, 'base64url').toString('utf8'),
      ) as Partial<AiQuotaTokenPayload>;
      if (
        typeof parsed.id !== 'string' ||
        !/^[a-f0-9]{16,32}$/.test(parsed.id) ||
        !Number.isInteger(parsed.version) ||
        !Array.isArray(parsed.timestamps)
      ) {
        continue;
      }

      const stored = aiQuotaStore.get(parsed.id);
      const parsedVersion = Math.max(1, Number(parsed.version));
      const parsedTs = pruneActiveTimestamps(parsed.timestamps, now);

      if (stored && stored.version > parsedVersion) {
        resolved = {
          id: parsed.id,
          timestamps: pruneActiveTimestamps(stored.timestamps, now),
          version: stored.version,
        };
      } else {
        const mergedTs = stored
          ? mergeTimestampLists(stored.timestamps, parsedTs, now)
          : parsedTs;
        resolved = {
          id: parsed.id,
          timestamps: mergedTs,
          version: Math.max(parsedVersion, stored?.version ?? 1),
        };
      }
      break;
    } catch {
      continue;
    }
  }

  if (!resolved) {
    resolved = createFreshAiQuotaPayload();
  }

  if (Array.isArray(firestoreTimestamps) && firestoreTimestamps.length > 0) {
    const cleanExtra = pruneActiveTimestamps(firestoreTimestamps, now);
    const merged = mergeTimestampLists(resolved.timestamps, cleanExtra, now);
    if (merged.length > resolved.timestamps.length) {
      resolved = {
        ...resolved,
        timestamps: merged,
        version: resolved.version + 1,
      };
    }
  }

  aiQuotaStore.set(resolved.id, {
    timestamps: resolved.timestamps,
    version: resolved.version,
  });

  return resolved;
}

function setAiQuotaCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    (typeof req.headers['x-forwarded-proto'] === 'string' &&
      req.headers['x-forwarded-proto'].split(',')[0].trim() === 'https');
  const maxAgeSec = Math.floor(AI_QUOTA_WINDOW_MS / 1000);
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${AI_QUOTA_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`,
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${AI_QUOTA_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`,
    );
  }
}

function formatAiQuotaState(timestamps: number[], now = Date.now()) {
  const active = pruneActiveTimestamps(timestamps, now);
  const usedCount = active.length;
  const remainingQuestions = Math.max(0, AI_QUOTA_MAX_QUESTIONS - usedCount);
  const resetAtMs = active.length > 0 ? active[0] + AI_QUOTA_WINDOW_MS : null;
  return {
    maxQuestions: AI_QUOTA_MAX_QUESTIONS,
    windowHours: AI_QUOTA_WINDOW_HOURS,
    usedCount,
    remainingQuestions,
    resetAtMs,
    timestamps: active,
  };
}

function formatRemainingWaitText(resetAtMs: number | null, now = Date.now()): string {
  if (!resetAtMs || resetAtMs <= now) return 'ít phút nữa';
  const diffMs = resetAtMs - now;
  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) return `${hours} giờ ${mins} phút`;
  if (hours > 0) return `${hours} giờ`;
  return `${mins} phút`;
}

function getVietnamDateIso(): string {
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

function signRewardToken(payload: RewardTokenPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', REWARD_SIGNING_SECRET)
    .update(b64)
    .digest('hex');
  return `${b64}.${sig}`;
}

function verifyAndNormalizeRewardToken(rawToken: unknown): RewardTokenPayload {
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

function formatRewardState(payload: RewardTokenPayload) {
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

function isForbiddenPayosQuery(message: string): boolean {
  const compact = message
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
  return compact.includes('payos');
}

const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const GOOGLE_OAUTH_SCOPE = 'openid email profile';

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(compression({ threshold: 512 }));
  app.use(express.json({ limit: '512kb' }));
  app.use(cookieParser());

  const getSessionCookieOptions = (req: Request) => {
    const https = isHttpsRequest(req);
    return {
      httpOnly: true,
      secure: https,
      sameSite: https ? ('none' as const) : ('lax' as const),
      path: '/',
    };
  };

  const getStateCookieOptions = (req: Request) => {
    const https = isHttpsRequest(req);
    return {
      httpOnly: true,
      secure: https,
      sameSite: https ? ('none' as const) : ('lax' as const),
      path: '/auth/callback',
    };
  };

  const getResetCookieOptions = (req: Request) => {
    const https = isHttpsRequest(req);
    return {
      httpOnly: true,
      secure: https,
      sameSite: https ? ('none' as const) : ('lax' as const),
      path: '/api/auth',
    };
  };

  const requireAuthenticatedAccount = (req: Request, res: Response) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const acc = getAccountBySessionId(sid);
    if (!acc) {
      res.status(401).json({
        error: 'AUTH_REQUIRED',
        message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      });
      return null;
    }
    return acc;
  };

  // --- Google Cloud Console OAuth 2.0 (GoogleAuth) Routes ---
  app.get('/api/auth/google/config', (_req: Request, res: Response) => {
    const clientId = (process.env['GOOGLE_CLIENT_ID'] || '').trim();
    const clientSecret = (process.env['GOOGLE_CLIENT_SECRET'] || '').trim();
    res.json({
      configured: Boolean(clientId && clientSecret),
      redirectUri: getRedirectUri('/auth/callback', _req),
    });
  });

  app.get('/api/auth/google/url', (req: Request, res: Response) => {
    const clientId = (process.env['GOOGLE_CLIENT_ID'] || '').trim();
    const clientSecret = (process.env['GOOGLE_CLIENT_SECRET'] || '').trim();
    if (!clientId || !clientSecret) {
      res.status(503).json({
        error: 'GOOGLE_OAUTH_NOT_CONFIGURED',
        message:
          'Đăng nhập Google Cloud Console chưa được cấu hình GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET trong Settings > Secrets.',
        redirectUri: getRedirectUri('/auth/callback', req),
      });
      return;
    }

    const mode = req.query['mode'] === 'link' ? 'link' : 'login';
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const existingAcc = mode === 'link' ? getAccountBySessionId(sid) : null;

    const initiatorOrigin = getInitiatorOrigin(req, req.query['origin']);
    const { state, nonce } = createOAuthState(
      existingAcc ? 'link' : 'login',
      existingAcc?.uid,
      initiatorOrigin,
    );

    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...getStateCookieOptions(req),
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getRedirectUri('/auth/callback', req),
      response_type: 'code',
      scope: GOOGLE_OAUTH_SCOPE,
      prompt: 'select_account',
      access_type: 'online',
      state,
    });
    res.json({ url: `${GOOGLE_AUTHORIZE_URL}?${params.toString()}` });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    // If user started OAuth on a trusted custom/vanity origin (e.g. pethealthcare.ai.studio)
    // while Google returned to APP_URL (*.run.app), bounce the callback once to the initiating
    // origin so the browser attaches oauth_state_nonce, receives phc_session on the right origin,
    // and completes same-origin postMessage back to the opener window.
    if (!error && code && state && !stateNonce) {
      const forwardOrigin = takeOneTimeCrossOriginForward(state, req);
      if (forwardOrigin) {
        const expectedOrigin = getExpectedOrigin(req);
        if (forwardOrigin !== expectedOrigin) {
          const forwardParams = new URLSearchParams({ code, state });
          res.redirect(302, `${forwardOrigin}/auth/callback?${forwardParams.toString()}`);
          return;
        }
      }
    }

    res.clearCookie(STATE_COOKIE_NAME, getStateCookieOptions(req));

    const stateCheck = consumeOAuthState(state, stateNonce);
    if (error || !code || !stateCheck.valid) {
      console.warn('Google OAuth callback rejected:', {
        hasError: Boolean(error),
        hasCode: Boolean(code),
        hasState: Boolean(state),
        hasStateCookie: Boolean(stateNonce),
        stateValid: stateCheck.valid,
      });
      res
        .status(400)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            error === 'access_denied'
              ? 'Bạn đã hủy đăng nhập Google.'
              : !stateNonce
                ? 'Trình duyệt chưa gửi cookie xác thực. Vui lòng bật cookie cho trang web và đăng nhập lại.'
                : 'Phiên xác thực Google không hợp lệ hoặc đã hết hạn.',
          ),
        );
      return;
    }

    const clientId = (process.env['GOOGLE_CLIENT_ID'] || '').trim();
    const clientSecret = (process.env['GOOGLE_CLIENT_SECRET'] || '').trim();
    if (!clientId || !clientSecret) {
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Thiếu cấu hình Google OAuth trên máy chủ.'));
      return;
    }

    try {
      const tokenResp = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: getRedirectUri('/auth/callback', req),
        }),
      });

      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
      }

      const userResp = await fetch(GOOGLE_USERINFO_URL, {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
      });
      const userInfo = (await userResp.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };

      if (!userResp.ok || !userInfo.sub || !userInfo.email || userInfo.email_verified !== true) {
        throw new Error('Tài khoản Google chưa xác minh email.');
      }

      const { account } = upsertOrSyncGoogleAccount({
        sub: userInfo.sub,
        email: userInfo.email,
        displayName: userInfo.name || userInfo.email.split('@')[0],
        avatarUrl: typeof userInfo.picture === 'string' ? userInfo.picture : undefined,
        linkUid: stateCheck.mode === 'link' ? stateCheck.linkUid : undefined,
      });

      const sessionId = createUserSession(account.uid);
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...getSessionCookieOptions(req),
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('Google OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            'Không thể hoàn tất xác thực Google. Vui lòng thử lại.',
          ),
        );
    }
  });

  // --- Session & Native Website Account Routes ---
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const acc = getAccountBySessionId(sid);
    if (!acc) {
      res.json({
        authenticated: false,
        customer: null,
        pets: [],
        bookings: [],
        aiQuotaTimestamps: [],
      });
      return;
    }
    res.json({
      authenticated: true,
      customer: toCustomerDto(acc),
      pets: acc.pets,
      bookings: acc.bookings,
      aiQuotaTimestamps: acc.aiQuotaTimestamps,
    });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const body = req.body as {
      displayName?: unknown;
      email?: unknown;
      password?: unknown;
      phone?: unknown;
      notificationEmail?: unknown;
    };

    try {
      const account = registerNativeAccount({
        displayName: typeof body.displayName === 'string' ? body.displayName : '',
        email: typeof body.email === 'string' ? body.email : '',
        password: typeof body.password === 'string' ? body.password : '',
        phone: typeof body.phone === 'string' ? body.phone : '',
        notificationEmail:
          typeof body.notificationEmail === 'string' && body.notificationEmail.trim()
            ? body.notificationEmail
            : undefined,
      });

      const sessionId = createUserSession(account.uid);
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...getSessionCookieOptions(req),
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.status(201).json({
        customer: toCustomerDto(account),
        pets: account.pets,
        bookings: account.bookings,
        aiQuotaTimestamps: account.aiQuotaTimestamps,
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'REGISTER_FAILED';
      if (code === 'GOOGLE_ACCOUNT_EXISTS') {
        res.status(409).json({
          error: 'GOOGLE_ACCOUNT_EXISTS',
          message:
            'Email này đã đăng ký bằng Google trước đó. Hãy bấm "Đăng nhập bằng Google" (tự đồng bộ) hoặc vào "Quên mật khẩu" để xác minh SĐT và tạo mật khẩu riêng.',
        });
        return;
      }
      if (code === 'EMAIL_ALREADY_REGISTERED') {
        res.status(409).json({
          error: 'EMAIL_ALREADY_REGISTERED',
          message: 'Email này đã có tài khoản. Vui lòng đăng nhập hoặc dùng Quên mật khẩu.',
        });
        return;
      }
      const messageMap: Record<string, string> = {
        INVALID_NAME: 'Vui lòng nhập họ tên tối thiểu 2 ký tự.',
        INVALID_EMAIL: 'Địa chỉ email không hợp lệ.',
        INVALID_PASSWORD: 'Mật khẩu phải từ 6 đến 128 ký tự.',
        INVALID_PHONE: 'Vui lòng nhập số điện thoại hợp lệ (tối thiểu 8 chữ số) để nhận thông báo & khôi phục tài khoản.',
      };
      res.status(400).json({
        error: code,
        message: messageMap[code] || 'Không thể đăng ký tài khoản.',
      });
    }
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const body = req.body as { email?: unknown; password?: unknown };
    try {
      const account = loginNativeAccount({
        email: typeof body.email === 'string' ? body.email : '',
        password: typeof body.password === 'string' ? body.password : '',
      });
      const sessionId = createUserSession(account.uid);
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...getSessionCookieOptions(req),
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.json({
        customer: toCustomerDto(account),
        pets: account.pets,
        bookings: account.bookings,
        aiQuotaTimestamps: account.aiQuotaTimestamps,
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'INVALID_CREDENTIALS';
      if (code === 'GOOGLE_ONLY_ACCOUNT') {
        res.status(401).json({
          error: 'GOOGLE_ONLY_ACCOUNT',
          message:
            'Tài khoản này trước đó đăng ký bằng Google và chưa có mật khẩu website. Bạn hãy bấm "Đăng nhập bằng Google" rồi vào Quản lý tài khoản để tạo mật khẩu nhé.',
        });
        return;
      }
      res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'Email hoặc mật khẩu chưa chính xác.',
      });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    revokeUserSession(sid);
    res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions(req));
    res.json({ ok: true });
  });

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const body = req.body as { email?: unknown; phone?: unknown };
    try {
      const result = startPasswordReset({
        email: typeof body.email === 'string' ? body.email : '',
        phone: typeof body.phone === 'string' ? body.phone : '',
      });
      res.cookie(RESET_COOKIE_NAME, result.challengeNonce, {
        ...getResetCookieOptions(req),
        maxAge: 10 * 60 * 1000,
      });
      res.json({
        ok: true,
        challengeId: result.challengeId,
        maskedEmail: result.maskedEmail,
        verificationCode: result.verificationCode,
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'RESET_FAILED';
      const messageMap: Record<string, string> = {
        ACCOUNT_NOT_FOUND: 'Không tìm thấy tài khoản nào ứng với email này.',
        USE_GOOGLE_RECOVERY:
          'Tài khoản Google này chưa lưu số điện thoại. Vui lòng bấm "Đăng nhập bằng Google" để vào lại tài khoản và đặt mật khẩu mới.',
        PHONE_VERIFICATION_UNAVAILABLE:
          'Tài khoản chưa có số điện thoại xác minh.',
        PHONE_MISMATCH:
          'Số điện thoại chưa khớp với số điện thoại đã đăng ký của tài khoản này.',
      };
      res.status(400).json({
        error: code,
        message: messageMap[code] || 'Không thể xác minh khôi phục mật khẩu.',
      });
    }
  });

  app.post('/api/auth/reset-password', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const body = req.body as {
      challengeId?: unknown;
      email?: unknown;
      code?: unknown;
      newPassword?: unknown;
    };
    const challengeNonce = req.cookies?.[RESET_COOKIE_NAME] as string | undefined;

    try {
      const account = completePasswordReset({
        challengeId: typeof body.challengeId === 'string' ? body.challengeId : '',
        challengeNonce,
        email: typeof body.email === 'string' ? body.email : '',
        code: typeof body.code === 'string' ? body.code : '',
        newPassword: typeof body.newPassword === 'string' ? body.newPassword : '',
      });
      res.clearCookie(RESET_COOKIE_NAME, getResetCookieOptions(req));
      const sessionId = createUserSession(account.uid);
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...getSessionCookieOptions(req),
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.json({
        ok: true,
        customer: toCustomerDto(account),
        pets: account.pets,
        bookings: account.bookings,
        aiQuotaTimestamps: account.aiQuotaTimestamps,
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'RESET_FAILED';
      const messageMap: Record<string, string> = {
        INVALID_PASSWORD: 'Mật khẩu mới phải từ 6 đến 128 ký tự.',
        RESET_EXPIRED: 'Phiên khôi phục đã hết hạn. Vui lòng gửi lại yêu cầu.',
        RESET_FORBIDDEN: 'Phiên khôi phục không hợp lệ.',
        TOO_MANY_ATTEMPTS: 'Bạn đã nhập sai quá 5 lần. Vui lòng yêu cầu mã mới.',
        INVALID_CODE: 'Mã xác thực chưa đúng. Vui lòng kiểm tra lại.',
      };
      res.status(400).json({
        error: code,
        message: messageMap[code] || 'Không thể đặt lại mật khẩu.',
      });
    }
  });

  // --- Authenticated Account Management & Sync ---
  app.patch('/api/account/profile', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;

    const body = req.body as {
      displayName?: unknown;
      phone?: unknown;
      notificationEmail?: unknown;
      address?: unknown;
    };

    try {
      const updated = updateAccountProfile(acc.uid, {
        ...(typeof body.displayName === 'string' ? { displayName: body.displayName } : {}),
        ...(typeof body.phone === 'string' ? { phone: body.phone } : {}),
        ...(typeof body.notificationEmail === 'string'
          ? { notificationEmail: body.notificationEmail }
          : {}),
        ...(typeof body.address === 'string' ? { address: body.address } : {}),
      });
      res.json({ customer: toCustomerDto(updated) });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UPDATE_FAILED';
      const messageMap: Record<string, string> = {
        INVALID_NAME: 'Tên hiển thị phải có tối thiểu 2 ký tự.',
        INVALID_PHONE: 'Số điện thoại phải có tối thiểu 8 chữ số.',
        INVALID_EMAIL: 'Email nhận thông báo không hợp lệ.',
      };
      res.status(400).json({
        error: code,
        message: messageMap[code] || 'Không thể cập nhật thông tin tài khoản.',
      });
    }
  });

  app.post('/api/account/change-password', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;

    const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
    try {
      const updated = changeOrSetAccountPassword(acc.uid, {
        currentPassword:
          typeof body.currentPassword === 'string' ? body.currentPassword : undefined,
        newPassword: typeof body.newPassword === 'string' ? body.newPassword : '',
      });
      res.json({ customer: toCustomerDto(updated) });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'PASSWORD_UPDATE_FAILED';
      const messageMap: Record<string, string> = {
        INVALID_PASSWORD: 'Mật khẩu mới phải từ 6 đến 128 ký tự.',
        WRONG_CURRENT_PASSWORD: 'Mật khẩu hiện tại chưa chính xác.',
      };
      res.status(400).json({
        error: code,
        message: messageMap[code] || 'Không thể đổi mật khẩu lúc này.',
      });
    }
  });

  app.post('/api/account/sync-legacy', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;

    const body = req.body as {
      legacyEmail?: unknown;
      phone?: unknown;
      pets?: unknown;
      bookings?: unknown;
      aiQuotaTimestamps?: unknown;
    };

    try {
      const result = syncLegacyAccountData(acc.uid, {
        legacyEmail: typeof body.legacyEmail === 'string' ? body.legacyEmail : undefined,
        phone: typeof body.phone === 'string' ? body.phone : undefined,
        pets: Array.isArray(body.pets) ? (body.pets as PetProfile[]) : undefined,
        bookings: Array.isArray(body.bookings) ? (body.bookings as BookingRecord[]) : undefined,
        aiQuotaTimestamps: Array.isArray(body.aiQuotaTimestamps)
          ? (body.aiQuotaTimestamps as number[])
          : undefined,
      });
      res.json({
        customer: toCustomerDto(result.account),
        pets: result.account.pets,
        bookings: result.account.bookings,
        aiQuotaTimestamps: result.account.aiQuotaTimestamps,
        importedPets: result.importedPets,
        importedBookings: result.importedBookings,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'SYNC_FAILED',
        message: 'Không thể đồng bộ dữ liệu cũ vào tài khoản.',
      });
    }
  });

  // --- Authenticated Pets, Logs, Reminders & Bookings CRUD ---
  app.post('/api/pets', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;
    const body = req.body as { pet?: PetProfile };
    if (!body?.pet || typeof body.pet !== 'object' || !body.pet.name) {
      res.status(400).json({ error: 'INVALID_PET' });
      return;
    }
    const pets = createPetForAccount(acc.uid, body.pet);
    res.status(201).json({ pets });
  });

  app.delete('/api/pets/:petId', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;
    const pets = deletePetForAccount(acc.uid, String(req.params['petId'] || ''));
    res.json({ pets });
  });

  app.post('/api/pets/:petId/logs', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;
    const body = req.body as { log?: HealthLogEntry };
    if (!body?.log || typeof body.log !== 'object') {
      res.status(400).json({ error: 'INVALID_LOG' });
      return;
    }
    try {
      const pets = addHealthLogForAccount(acc.uid, String(req.params['petId'] || ''), body.log);
      res.status(201).json({ pets });
    } catch {
      res.status(404).json({ error: 'PET_NOT_FOUND' });
    }
  });

  app.post('/api/pets/:petId/reminders', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;
    const body = req.body as { reminder?: PetReminder };
    if (!body?.reminder || typeof body.reminder !== 'object') {
      res.status(400).json({ error: 'INVALID_REMINDER' });
      return;
    }
    try {
      const pets = addReminderForAccount(
        acc.uid,
        String(req.params['petId'] || ''),
        body.reminder,
      );
      res.status(201).json({ pets });
    } catch {
      res.status(404).json({ error: 'PET_NOT_FOUND' });
    }
  });

  app.patch('/api/pets/:petId/reminders/:reminderId', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;
    const body = req.body as { status?: PetReminder['status'] };
    const status =
      body?.status === 'completed' || body?.status === 'upcoming_soon'
        ? body.status
        : 'on_schedule';
    try {
      const pets = toggleReminderForAccount(
        acc.uid,
        String(req.params['petId'] || ''),
        String(req.params['reminderId'] || ''),
        status,
      );
      res.json({ pets });
    } catch {
      res.status(404).json({ error: 'PET_NOT_FOUND' });
    }
  });

  app.post('/api/bookings', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;
    const body = req.body as { booking?: BookingRecord };
    if (!body?.booking || typeof body.booking !== 'object' || !body.booking.id) {
      res.status(400).json({ error: 'INVALID_BOOKING' });
      return;
    }
    const bookings = createBookingForAccount(acc.uid, body.booking);
    res.status(201).json({ bookings });
  });

  app.post('/api/bookings/cancel-all', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;
    const body = req.body as { bookingIds?: unknown };
    const ids = Array.isArray(body?.bookingIds)
      ? body.bookingIds.map((v) => String(v))
      : [];
    const bookings = cancelAllBookingsForAccount(acc.uid, ids);
    res.json({ bookings });
  });

  app.post('/api/bookings/:bookingId/cancel', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const acc = requireAuthenticatedAccount(req, res);
    if (!acc) return;
    const bookings = cancelBookingForAccount(acc.uid, String(req.params['bookingId'] || ''));
    res.json({ bookings });
  });



  // Get current 3D cat-petting reward state
  app.get('/api/pet-cat/status', (req: Request, res: Response) => {
    const rawToken = req.headers['x-pet-reward-token'];
    const payload = verifyAndNormalizeRewardToken(rawToken);
    walletVersionStore.set(payload.id, payload.version);
    res.json({
      state: formatRewardState(payload),
      rewardToken: signRewardToken(payload),
    });
  });

  // Record valid 3D cat petting strokes (100 strokes = 300 VND, max 5 milestones/day = 1,500 VND/day)
  app.post('/api/pet-cat/stroke', (req: Request, res: Response) => {
    const body = req.body as { strokesDelta?: unknown; rewardToken?: unknown };
    const strokesDelta = Number(body?.strokesDelta);
    if (!Number.isInteger(strokesDelta) || strokesDelta < 1 || strokesDelta > 25) {
      res.status(400).json({
        error: 'INVALID_STROKES',
        message: 'Số lượt vuốt không hợp lệ.',
      });
      return;
    }

    const rawToken = body?.rewardToken || req.headers['x-pet-reward-token'];
    const current = verifyAndNormalizeRewardToken(rawToken);

    const nextStrokesToday = current.strokesToday + strokesDelta;
    const eligibleMilestonesToday = Math.min(
      MAX_DAILY_MILESTONES,
      Math.floor(nextStrokesToday / STROKES_PER_MILESTONE),
    );
    const newlyUnlockedMilestones = Math.max(
      0,
      eligibleMilestonesToday - current.claimsToday,
    );
    const unlockedVnd = newlyUnlockedMilestones * VND_PER_MILESTONE;

    const updated: RewardTokenPayload = {
      id: current.id,
      date: current.date,
      strokesToday: nextStrokesToday,
      claimsToday: current.claimsToday + newlyUnlockedMilestones,
      balanceVnd: current.balanceVnd + unlockedVnd,
      totalStrokesAllTime: current.totalStrokesAllTime + strokesDelta,
      version: current.version + 1,
    };
    walletVersionStore.set(updated.id, updated.version);

    res.json({
      state: formatRewardState(updated),
      rewardToken: signRewardToken(updated),
      unlockedMilestones: newlyUnlockedMilestones,
      unlockedVnd,
    });
  });

  const isAllowedPostRequest = (req: Request): boolean => {
    if (isAllowedRequestOrigin(req)) return true;
    if (req.headers['x-requested-with'] === 'PetHealthCareClient') return true;
    const origin = req.headers.origin;
    if (!origin) return false;
    try {
      const originHost = new URL(origin).host;
      const rawHost =
        (typeof req.headers['x-forwarded-host'] === 'string'
          ? req.headers['x-forwarded-host'].split(',')[0].trim()
          : req.headers.host) || '';
      return Boolean(rawHost) && originHost === rawHost;
    } catch {
      return false;
    }
  };

  // --- Shop Orders Lookup, Creation & Management (VietQR Orders) ---
  app.get('/api/shop-orders', (req: Request, res: Response) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const acc = getAccountBySessionId(sid);
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : '';
    const phone = typeof req.query['phone'] === 'string' ? req.query['phone'] : '';
    const orders = listShopOrders({
      uid: acc?.uid,
      code,
      phone,
    });
    res.json({ orders });
  });

  app.post('/api/shop-orders', (req: Request, res: Response) => {
    if (!isAllowedPostRequest(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const acc = getAccountBySessionId(sid);
    const body = req.body as {
      orderCode?: unknown;
      customerName?: unknown;
      customerPhone?: unknown;
      shippingAddress?: Partial<DetailedShippingAddress>;
      items?: Array<{
        productId?: unknown;
        size?: unknown;
        quantity?: unknown;
        fittedOn?: unknown;
      }>;
      discountVnd?: unknown;
      transactionRef?: unknown;
      createdAt?: unknown;
    };

    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
    if (customerName.length < 2 || customerPhone.replace(/\D/g, '').length < 8) {
      res.status(400).json({
        error: 'INVALID_CUSTOMER_INFO',
        message: 'Vui lòng nhập đầy đủ họ tên và số điện thoại hợp lệ.',
      });
      return;
    }

    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 30) {
      res.status(400).json({
        error: 'INVALID_ITEMS',
        message: 'Danh sách sản phẩm đơn hàng không hợp lệ.',
      });
      return;
    }

    let subtotalVnd = 0;
    const verifiedItems: ShopOrderItem[] = [];
    for (const rawItem of body.items) {
      const productId = typeof rawItem?.productId === 'string' ? rawItem.productId : '';
      const size = typeof rawItem?.size === 'string' ? rawItem.size : '';
      const quantity = Number(rawItem?.quantity);
      const catalogEntry = PRODUCT_CATALOG[productId];
      if (
        !catalogEntry ||
        !VALID_SIZES.has(size) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 99
      ) {
        res.status(400).json({
          error: 'INVALID_ORDER_ITEM',
          message: 'Thông tin sản phẩm hoặc số lượng không hợp lệ.',
        });
        return;
      }
      const lineTotalVnd = catalogEntry.priceVnd * quantity;
      subtotalVnd += lineTotalVnd;
      verifiedItems.push({
        productId: productId as ShopOrderItem['productId'],
        name: catalogEntry.name,
        size: size as ShopOrderItem['size'],
        quantity,
        unitPriceVnd: catalogEntry.priceVnd,
        lineTotalVnd,
        ...(typeof rawItem.fittedOn === 'string'
          ? { fittedOn: rawItem.fittedOn as ShopOrderItem['fittedOn'] }
          : {}),
      });
    }

    const rawDiscount = Math.max(0, Math.floor(Number(body.discountVnd) || 0));
    const discountVnd = Math.min(rawDiscount, MAX_DAILY_VND * 10, Math.max(0, subtotalVnd - 2000));
    const totalAmountVnd = Math.max(0, subtotalVnd - discountVnd);
    const orderCode =
      typeof body.orderCode === 'string' && body.orderCode.trim()
        ? body.orderCode.trim().replace(/[^a-zA-Z0-9-]/g, '').slice(0, 32)
        : `PHC${Date.now().toString().slice(-6)}`;

    try {
      const created = createShopOrder(
        {
          orderCode,
          customerUid: acc?.uid,
          customerName,
          customerPhone,
          shippingAddress: {
            city: String(body.shippingAddress?.city || ''),
            district: String(body.shippingAddress?.district || ''),
            ward: String(body.shippingAddress?.ward || ''),
            streetAddress: String(body.shippingAddress?.streetAddress || ''),
            deliveryNote:
              typeof body.shippingAddress?.deliveryNote === 'string'
                ? body.shippingAddress.deliveryNote
                : undefined,
            fullAddress: String(body.shippingAddress?.fullAddress || ''),
          },
          items: verifiedItems,
          subtotalVnd,
          discountVnd,
          totalAmountVnd,
          paymentMethod: 'VietQR',
          transactionRef:
            typeof body.transactionRef === 'string' && body.transactionRef.trim()
              ? body.transactionRef.trim().slice(0, 40)
              : `QR${Date.now().toString().slice(-8)}`,
          status: 'Chờ xác nhận',
          createdAt:
            typeof body.createdAt === 'string' && body.createdAt.trim()
              ? body.createdAt.trim().slice(0, 40)
              : new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
          createdAtMs: Date.now(),
        },
        acc?.uid,
      );
      res.status(201).json({ order: created });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'CREATE_ORDER_FAILED';
      res.status(400).json({
        error: code,
        message:
          code === 'INVALID_ADDRESS'
            ? 'Vui lòng chọn đầy đủ Tỉnh/TP, Quận/Huyện, Phường/Xã và số nhà giao hàng.'
            : 'Không thể lưu đơn hàng lúc này.',
      });
    }
  });

  app.patch('/api/shop-orders/:orderCode', (req: Request, res: Response) => {
    if (!isAllowedPostRequest(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const acc = getAccountBySessionId(sid);
    const body = req.body as {
      status?: ShopOrderStatus;
      shippingAddress?: Partial<DetailedShippingAddress>;
      customerName?: string;
      customerPhone?: string;
      verifyPhone?: string;
    };

    try {
      const updated = updateShopOrder({
        orderCode: String(req.params['orderCode'] || ''),
        actorUid: acc?.uid,
        verifyPhone: typeof body?.verifyPhone === 'string' ? body.verifyPhone : undefined,
        status: body?.status,
        shippingAddress: body?.shippingAddress,
        customerName: body?.customerName,
        customerPhone: body?.customerPhone,
      });
      res.json({ order: updated });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UPDATE_ORDER_FAILED';
      const statusMap: Record<string, number> = {
        ORDER_NOT_FOUND: 404,
        FORBIDDEN_ORDER_ACCESS: 403,
      };
      const messageMap: Record<string, string> = {
        ORDER_NOT_FOUND: 'Không tìm thấy mã đơn hàng này.',
        FORBIDDEN_ORDER_ACCESS: 'Bạn không có quyền chỉnh sửa đơn hàng của tài khoản khác.',
        ORDER_LOCKED_FOR_ADDRESS_EDIT: 'Đơn hàng đã giao hoặc đã hủy, không thể đổi địa chỉ.',
        CANNOT_CANCEL_DELIVERED: 'Đơn hàng đã giao hoàn tất, không thể hủy.',
        INVALID_ADDRESS: 'Địa chỉ giao hàng chi tiết chưa đầy đủ.',
        INVALID_ORDER_STATUS: 'Trạng thái đơn hàng không hợp lệ.',
      };
      res.status(statusMap[code] || 400).json({
        error: code,
        message: messageMap[code] || 'Không thể cập nhật đơn hàng.',
      });
    }
  });

  // Check Mèo Hồng AI (Google Cloud / Gemini) configuration & current 6-hour quota
  app.get('/api/meo-hong/status', (req: Request, res: Response) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const acc = getAccountBySessionId(sid);
    const resolved = verifyAndResolveAiQuota(req, undefined, acc?.aiQuotaTimestamps);
    if (acc && resolved.timestamps.length > acc.aiQuotaTimestamps.length) {
      saveAccountAiQuota(acc.uid, resolved.timestamps);
    }
    const token = signAiQuotaToken(resolved);
    setAiQuotaCookie(req, res, token);
    res.json({
      configured: Boolean(getGeminiClient()),
      quota: formatAiQuotaState(resolved.timestamps),
      quotaToken: token,
    });
  });

  // Reconcile server quota token with customer's persisted quota timestamps
  app.post('/api/meo-hong/sync-quota', (req: Request, res: Response) => {
    if (!isAllowedPostRequest(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const body = req.body as {
      quotaToken?: unknown;
      firestoreTimestamps?: unknown;
    };
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const acc = getAccountBySessionId(sid);
    const extraTs = Array.isArray(body?.firestoreTimestamps)
      ? body.firestoreTimestamps
      : acc?.aiQuotaTimestamps;
    const resolved = verifyAndResolveAiQuota(req, body?.quotaToken, extraTs);
    if (acc) {
      saveAccountAiQuota(acc.uid, resolved.timestamps);
    }
    const token = signAiQuotaToken(resolved);
    setAiQuotaCookie(req, res, token);
    res.json({
      configured: Boolean(getGeminiClient()),
      quota: formatAiQuotaState(resolved.timestamps),
      quotaToken: token,
    });
  });

  // Chat with Mèo Hồng AI powered by ultra-fast zero-thinking Google Gemini (gemini-3.5-flash-lite) with < 20 questions / 6 hours cap
  app.post('/api/meo-hong/chat', async (req: Request, res: Response) => {
    if (!isAllowedPostRequest(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const body = req.body as {
      message?: unknown;
      history?: unknown;
      petContext?: {
        name?: unknown;
        species?: unknown;
        breed?: unknown;
        ageLabel?: unknown;
        ageGroup?: unknown;
        weightKg?: unknown;
        medicalNotes?: unknown;
        recentLogs?: unknown;
      };
      quotaToken?: unknown;
      firestoreTimestamps?: unknown;
    };

    const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!rawMessage || rawMessage.length > 1000) {
      res.status(400).json({
        error: 'INVALID_MESSAGE',
        message: 'Câu hỏi phải có từ 1 đến 1000 ký tự.',
      });
      return;
    }

    const resolvedQuota = verifyAndResolveAiQuota(
      req,
      body?.quotaToken,
      body?.firestoreTimestamps,
    );
    const currentNow = Date.now();
    const activeTimestamps = pruneActiveTimestamps(resolvedQuota.timestamps, currentNow);
    const quotaTokenCurrent = signAiQuotaToken({
      ...resolvedQuota,
      timestamps: activeTimestamps,
    });
    setAiQuotaCookie(req, res, quotaTokenCurrent);

    if (isForbiddenPayosQuery(rawMessage)) {
      res.status(403).json({
        error: 'FORBIDDEN_TOPIC_PAYOS',
        message:
          'Khung chat Mèo Hồng AI không hỗ trợ và nghiêm cấm cung cấp thông tin về PayOS. Bạn vui lòng hỏi về sức khỏe thú cưng, đặt lịch bác sĩ hoặc thanh toán VietQR trên cửa hàng nhé!',
        quota: formatAiQuotaState(activeTimestamps, currentNow),
        quotaToken: quotaTokenCurrent,
      });
      return;
    }

    if (activeTimestamps.length >= AI_QUOTA_MAX_QUESTIONS) {
      const quotaSnapshot = formatAiQuotaState(activeTimestamps, currentNow);
      const waitText = formatRemainingWaitText(quotaSnapshot.resetAtMs, currentNow);
      res.status(429).json({
        error: 'QUOTA_LIMIT_REACHED',
        message: `Bạn đã dùng hết ${AI_QUOTA_MAX_QUESTIONS} câu hỏi (dưới 20 câu mỗi 6 tiếng). Vui lòng quay lại sau ${waitText} nhé!`,
        quota: quotaSnapshot,
        quotaToken: quotaTokenCurrent,
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_NOT_CONFIGURED',
        message:
          'Trợ lý Mèo Hồng AI chưa tìm thấy GEMINI_API_KEY từ Google Cloud / AI Studio. Vui lòng kiểm tra khóa trong mục Settings > Secrets.',
        quota: formatAiQuotaState(activeTimestamps, currentNow),
        quotaToken: quotaTokenCurrent,
      });
      return;
    }

    // Build safe bounded pet context string
    const pet = body?.petContext;
    const speciesCode =
      pet?.species === 'dog' ? 'dog' : pet?.species === 'cat' ? 'cat' : undefined;
    const speciesLabel =
      speciesCode === 'dog' ? 'Chó' : speciesCode === 'cat' ? 'Mèo' : 'Chưa rõ loài';
    const ageGroupCode =
      pet?.ageGroup === 'young' || pet?.ageGroup === 'adult' || pet?.ageGroup === 'senior'
        ? pet.ageGroup
        : undefined;
    const ageGroupLabel =
      ageGroupCode === 'young'
        ? 'Con non (<1 tuổi)'
        : ageGroupCode === 'senior'
          ? 'Lớn tuổi (>=7 tuổi)'
          : ageGroupCode === 'adult'
            ? 'Trưởng thành'
            : 'Chưa rõ độ tuổi';

    const petName =
      typeof pet?.name === 'string' && pet.name.trim()
        ? pet.name.trim().slice(0, 60)
        : '';
    const petBreed =
      typeof pet?.breed === 'string' && pet.breed.trim()
        ? pet.breed.trim().slice(0, 80)
        : '';
    const petAgeLabel =
      typeof pet?.ageLabel === 'string' && pet.ageLabel.trim()
        ? pet.ageLabel.trim().slice(0, 40)
        : '';
    const petWeight =
      typeof pet?.weightKg === 'number' && Number.isFinite(pet.weightKg) && pet.weightKg > 0
        ? `${pet.weightKg}kg`
        : '';
    const medicalNotes =
      typeof pet?.medicalNotes === 'string' && pet.medicalNotes.trim()
        ? pet.medicalNotes.trim().slice(0, 300)
        : '';

    const recentLogsList = Array.isArray(pet?.recentLogs)
      ? pet.recentLogs
          .slice(0, 2)
          .map((item) => (typeof item === 'string' ? item.trim().slice(0, 90) : ''))
          .filter(Boolean)
      : [];

    const contextLines = [
      `Loài: ${speciesLabel}`,
      `Tuổi: ${ageGroupLabel}`,
      petName ? `Tên: ${petName}` : '',
      petBreed ? `Giống: ${petBreed}` : '',
      petAgeLabel ? `${petAgeLabel}` : '',
      petWeight ? `${petWeight}` : '',
      medicalNotes ? `Lưu ý: ${medicalNotes.slice(0, 160)}` : '',
      recentLogsList.length > 0 ? `Nhật ký: ${recentLogsList.join('; ')}` : '',
    ].filter(Boolean);

    // Compact bounded history for fastest response
    const historyEntries = Array.isArray(body?.history)
      ? body.history
          .slice(-3)
          .map((entry) => {
            if (!entry || typeof entry !== 'object') return null;
            const rec = entry as { sender?: unknown; text?: unknown };
            const textVal = typeof rec.text === 'string' ? rec.text.trim().slice(0, 240) : '';
            if (!textVal) return null;
            return `${rec.sender === 'user' ? 'Khách' : 'AI'}: ${textVal}`;
          })
          .filter((v): v is string => Boolean(v))
      : [];

    const systemInstruction = [
      'Bạn là Mèo Hồng AI (Pet Health Care TP.HCM). Trả lời tiếng Việt tự nhiên, ấm áp, cực ngắn gọn (2-3 câu), không dùng **.',
      'An toàn: nhắc ngắn thông tin chỉ sàng lọc tham khảo; CẤM khuyên thuốc người (Paracetamol, Ibuprofen, Aspirin); CẤM nhắc/hỗ trợ PayOS (từ chối ngay nếu hỏi); cấp cứu (khó thở, co giật, trúng độc, bất tỉnh, chảy máu nhiều, dị vật, nôn/tiêu chảy nặng con non/già) => replyType="triage", urgency="red", recommendEmergencyBooking=true.',
      'Dịch vụ (chỉ nêu khi hỏi): Bác sĩ/trông giữ 24/7 tại nhà ("booking", khám/tiêm 180-220k, đêm 220-250k SV giảm 10%, trông giữ video Zalo/2h 150-190k, 15-30p), Hồ sơ ("profiles"), Thử đồ 3D ("shop3d"), Vuốt mèo tích điểm ("petcat").',
      'JSON: "triage" (hỏi triệu chứng/bệnh/tiêm phòng, doList/dontList 2 ý ngắn), "service_info" (hỏi giá/đặt lịch/dịch vụ, 2-3 ý ngắn), "general" (còn lại). needsPetContext=true chỉ khi hỏi triệu chứng thiếu cả loài lẫn tuổi.',
    ].join('\n');

    const promptText = [
      `Bé: ${contextLines.join(' | ')}`,
      historyEntries.length > 0 ? `Trước:\n${historyEntries.join('\n')}` : '',
      `Hỏi: ${rawMessage}`,
    ]
      .filter(Boolean)
      .join('\n');

    const responseSchema = {
      type: 'object',
      properties: {
        replyType: { type: 'string' },
        text: { type: 'string' },
        needsPetContext: { type: 'boolean' },
        triage: {
          type: 'object',
          properties: {
            urgency: { type: 'string' },
            urgencyTitle: { type: 'string' },
            summary: { type: 'string' },
            doList: { type: 'array', items: { type: 'string' } },
            dontList: { type: 'array', items: { type: 'string' } },
            recommendEmergencyBooking: { type: 'boolean' },
            suggestedSymptomText: { type: 'string' },
          },
          required: [
            'urgency',
            'urgencyTitle',
            'summary',
            'doList',
            'dontList',
            'recommendEmergencyBooking',
            'suggestedSymptomText',
          ],
        },
        serviceInfo: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            points: { type: 'array', items: { type: 'string' } },
            ctaLabel: { type: 'string' },
            ctaModule: { type: 'string' },
            ctaEmergency: { type: 'boolean' },
          },
          required: ['title', 'points'],
        },
      },
      required: ['replyType', 'text'],
    };

    const callGeminiWithRetry = async () => {
      let lastError: unknown;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          return await ai.interactions.create({
            model: 'gemini-3.5-flash-lite',
            input: promptText,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: 'minimal' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: responseSchema,
            },
            store: false,
          });
        } catch (err) {
          lastError = err;
          const errStr = err instanceof Error ? err.message : String(err);
          const isAuthOrQuotaErr =
            errStr.includes('400') ||
            errStr.includes('403') ||
            errStr.includes('404') ||
            errStr.includes('API_KEY_INVALID') ||
            errStr.includes('PERMISSION_DENIED') ||
            errStr.includes('RESOURCE_EXHAUSTED');
          if (isAuthOrQuotaErr || attempt === 1) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, 120));
        }
      }
      throw lastError;
    };

    try {
      const response = await callGeminiWithRetry();
      const rawJson = (response.output_text ?? '').trim();
      if (!rawJson) {
        throw new Error('EMPTY_GEMINI_RESPONSE');
      }

      let parsed: {
        replyType?: string;
        text?: string;
        needsPetContext?: boolean;
        triage?: {
          urgency?: string;
          urgencyTitle?: string;
          summary?: string;
          doList?: unknown[];
          dontList?: unknown[];
          recommendEmergencyBooking?: boolean;
          suggestedSymptomText?: string;
        };
        serviceInfo?: {
          title?: string;
          points?: unknown[];
          ctaLabel?: string;
          ctaModule?: string;
          ctaEmergency?: boolean;
        };
      };

      try {
        parsed = JSON.parse(rawJson);
      } catch {
        parsed = { replyType: 'general', text: rawJson };
      }

      const replyText =
        typeof parsed.text === 'string' && parsed.text.trim()
          ? parsed.text.trim().replace(/\*\*/g, '')
          : 'Meow! Mình đã ghi nhận câu hỏi của bạn. Bạn có thể mô tả rõ hơn triệu chứng hoặc nhu cầu của bé nhé.';

      const validModules = new Set(['booking', 'profiles', 'shop3d', 'petcat']);

      const sanitizedReply: Record<string, unknown> = {
        text: replyText,
        ...(parsed.needsPetContext ? { needsPetContext: true } : {}),
      };

      if (
        parsed.replyType === 'triage' &&
        parsed.triage &&
        (parsed.triage.urgency === 'green' ||
          parsed.triage.urgency === 'yellow' ||
          parsed.triage.urgency === 'red')
      ) {
        const doList = Array.isArray(parsed.triage.doList)
          ? parsed.triage.doList.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 4)
          : [];
        const dontList = Array.isArray(parsed.triage.dontList)
          ? parsed.triage.dontList.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 4)
          : [];

        if (doList.length > 0 || dontList.length > 0) {
          sanitizedReply.triage = {
            urgency: parsed.triage.urgency,
            urgencyTitle:
              String(parsed.triage.urgencyTitle || '').trim() ||
              (parsed.triage.urgency === 'red'
                ? 'Mức Đỏ · Cần Bác sĩ Thú y ngay'
                : parsed.triage.urgency === 'yellow'
                  ? 'Mức Vàng · Cần theo dõi & khám sớm'
                  : 'Mức Xanh · Chăm sóc an toàn tại nhà'),
            summary: String(parsed.triage.summary || '').trim() || replyText,
            doList,
            dontList,
            recommendEmergencyBooking: Boolean(parsed.triage.recommendEmergencyBooking),
            suggestedSymptomText:
              String(parsed.triage.suggestedSymptomText || '').trim() ||
              `${petName || speciesLabel}: ${rawMessage}`.slice(0, 240),
          };
        }
      } else if (parsed.replyType === 'service_info' && parsed.serviceInfo?.title) {
        const points = Array.isArray(parsed.serviceInfo.points)
          ? parsed.serviceInfo.points
              .map((s) => String(s || '').trim())
              .filter(Boolean)
              .slice(0, 5)
          : [];
        if (points.length > 0) {
          const rawMod = String(parsed.serviceInfo.ctaModule || '').trim();
          sanitizedReply.serviceInfo = {
            title: String(parsed.serviceInfo.title).trim(),
            points,
            ...(parsed.serviceInfo.ctaLabel
              ? { ctaLabel: String(parsed.serviceInfo.ctaLabel).trim() }
              : {}),
            ...(validModules.has(rawMod) ? { ctaModule: rawMod } : {}),
            ...(parsed.serviceInfo.ctaEmergency !== undefined
              ? { ctaEmergency: Boolean(parsed.serviceInfo.ctaEmergency) }
              : {}),
          };
        }
      }

      // Deduct 1 question from the 6-hour rolling window only after Gemini succeeds
      const recordedAt = Date.now();
      const updatedTimestamps = pruneActiveTimestamps(
        [...activeTimestamps, recordedAt],
        recordedAt,
      );
      const nextPayload: AiQuotaTokenPayload = {
        id: resolvedQuota.id,
        timestamps: updatedTimestamps,
        version: resolvedQuota.version + 1,
      };
      aiQuotaStore.set(nextPayload.id, {
        timestamps: nextPayload.timestamps,
        version: nextPayload.version,
      });
      const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
      const acc = getAccountBySessionId(sid);
      if (acc) {
        saveAccountAiQuota(acc.uid, updatedTimestamps);
      }
      const nextToken = signAiQuotaToken(nextPayload);
      setAiQuotaCookie(req, res, nextToken);

      res.json({
        reply: sanitizedReply,
        quota: formatAiQuotaState(updatedTimestamps, recordedAt),
        quotaToken: nextToken,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error('Mèo Hồng Gemini API error:', errMsg);

      if (
        errMsg.includes('PERMISSION_DENIED') ||
        errMsg.includes('API_KEY_INVALID') ||
        errMsg.includes('403') ||
        errMsg.includes('400')
      ) {
        res.status(403).json({
          error: 'GEMINI_KEY_INVALID',
          message:
            'Khóa API Google Cloud / Gemini chưa hợp lệ hoặc chưa được cấp quyền. Vui lòng kiểm tra lại GEMINI_API_KEY trong mục Settings > Secrets.',
          quota: formatAiQuotaState(activeTimestamps, currentNow),
          quotaToken: quotaTokenCurrent,
        });
        return;
      }

      if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
        res.status(429).json({
          error: 'GEMINI_UPSTREAM_QUOTA',
          message:
            'Hạn mức kết nối Google Cloud / Gemini API tạm thời đạt giới hạn. Bạn có thể kiểm tra hạn mức thanh toán trên Google Cloud Console hoặc thử lại sau ít phút.',
          quota: formatAiQuotaState(activeTimestamps, currentNow),
          quotaToken: quotaTokenCurrent,
        });
        return;
      }

      res.status(502).json({
        error: 'GEMINI_REQUEST_FAILED',
        message:
          'Không thể kết nối tới Trợ lý Mèo Hồng AI lúc này. Lượt hỏi của bạn chưa bị trừ, vui lòng thử lại sau giây lát.',
        quota: formatAiQuotaState(activeTimestamps, currentNow),
        quotaToken: quotaTokenCurrent,
      });
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexFile = path.join(distDir, 'index.html');
  const hasDistBuild = fs.existsSync(distIndexFile);
  const sitemapRoutes = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/dat-lich', changefreq: 'daily', priority: '0.9' },
    { path: '/ho-so-thu-cung', changefreq: 'weekly', priority: '0.8' },
    { path: '/thu-do-3d', changefreq: 'weekly', priority: '0.8' },
    { path: '/vuot-meo-nhan-thuong', changefreq: 'weekly', priority: '0.7' },
  ];
  const resolveCanonicalBaseUrl = () => {
    const raw = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    return raw || 'https://pethealthcare.ai.studio';
  };

  app.get('/robots.txt', (_req: Request, res: Response) => {
    const baseUrl = resolveCanonicalBaseUrl();
    res.type('text/plain; charset=utf-8').send(`User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (_req: Request, res: Response) => {
    const baseUrl = resolveCanonicalBaseUrl();
    const urlsXml = sitemapRoutes
      .map(
        (route) =>
          `  <url>\n    <loc>${baseUrl}${route.path}</loc>\n    <changefreq>${route.changefreq}</changefreq>\n    <priority>${route.priority}</priority>\n  </url>`,
      )
      .join('\n');
    res
      .type('application/xml; charset=utf-8')
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`);
  });
  const isDevMode =
    process.env.NODE_ENV === 'development' ||
    process.env.npm_lifecycle_event === 'dev' ||
    !hasDistBuild;

  if (isDevMode) {
    let viteMiddlewares:
      | ((req: Request, res: Response, next: (err?: unknown) => void) => void)
      | null = null;
    let viteInitError: unknown = null;
    let vitePromise: Promise<import('vite').ViteDevServer | null> | null = null;
    const disableWatchAndHmr =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.K_SERVICE) ||
      process.env.NODE_ENV === 'production';

    const ensureVite = () => {
      if (!vitePromise) {
        vitePromise = (async () => {
          const { createServer: createViteServer } = await import('vite');
          const vite = await createViteServer({
            server: {
              middlewareMode: true,
              ...(disableWatchAndHmr ? { hmr: false, ws: false, watch: null } : {}),
            },
            appType: 'spa',
          });
          viteMiddlewares = vite.middlewares;
          return vite;
        })().catch((err) => {
          viteInitError = err;
          console.error('Failed to initialize Vite middleware:', err);
          return null;
        });
      }
      return vitePromise;
    };

    app.use(async (req: Request, res: Response, next) => {
      if (viteMiddlewares) {
        viteMiddlewares(req, res, next);
        return;
      }
      const vite = await ensureVite();
      if (vite) {
        vite.middlewares(req, res, next);
        return;
      }
      if (viteInitError) {
        console.error('Vite middleware unavailable:', viteInitError);
      }
      next();
    });

    setImmediate(() => {
      void ensureVite();
    });
  } else {
    app.use(
      '/assets/aistudio',
      express.static(path.join(distDir, 'assets/aistudio'), {
        maxAge: '30d',
      }),
    );
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      }),
    );
    app.use(
      '/src/assets',
      express.static(path.join(distDir, 'src/assets'), {
        maxAge: '30d',
      }),
    );
    app.use(express.static(distDir, { maxAge: '1h', index: false }));

    // Pre-load and pre-compress index.html into memory for near-zero TTFB on HTML requests.
    const cachedHtml = fs.existsSync(distIndexFile)
      ? fs.readFileSync(distIndexFile)
      : null;
    const cachedHtmlEtag = cachedHtml
      ? `"${crypto.createHash('sha1').update(cachedHtml).digest('hex').slice(0, 16)}"`
      : null;
    const cachedHtmlBr = cachedHtml
      ? zlib.brotliCompressSync(cachedHtml, {
          params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]: 6,
            [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
          },
        })
      : null;
    const cachedHtmlGzip = cachedHtml
      ? zlib.gzipSync(cachedHtml, { level: 9 })
      : null;

    const sendCachedIndexHtml = (req: Request, res: Response) => {
      if (!cachedHtml) {
        res.status(404).send('Build output not found.');
        return;
      }
      // Never cache stale HTML referencing old chunk hashes after a republish;
      // ETag lets repeat visits validate in ~0 bytes with 304 Not Modified.
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      res.setHeader('Vary', 'Accept-Encoding');
      if (cachedHtmlEtag) {
        res.setHeader('ETag', cachedHtmlEtag);
        if (req.headers['if-none-match'] === cachedHtmlEtag) {
          res.status(304).end();
          return;
        }
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      const acceptEncoding = req.headers['accept-encoding'] || '';
      if (cachedHtmlBr && acceptEncoding.includes('br')) {
        res.setHeader('Content-Encoding', 'br');
        res.setHeader('Content-Length', cachedHtmlBr.byteLength);
        res.end(cachedHtmlBr);
        return;
      }
      if (cachedHtmlGzip && acceptEncoding.includes('gzip')) {
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Length', cachedHtmlGzip.byteLength);
        res.end(cachedHtmlGzip);
        return;
      }
      res.setHeader('Content-Length', cachedHtml.byteLength);
      res.end(cachedHtml);
    };

    app.get('/', sendCachedIndexHtml);
    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      if (/\.(txt|xml|json|js|css|map|png|jpe?g|webp|svg|ico|woff2?)$/i.test(req.path)) {
        res.status(404).end();
        return;
      }
      sendCachedIndexHtml(req, res);
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Pet Health Care server listening on http://0.0.0.0:${PORT} (mode=${isDevMode ? 'vite' : 'static'})`,
    );
  });

  httpServer.on('error', (err) => {
    console.error('HTTP server failed to listen:', err);
    process.exit(1);
  });
}

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception in server:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection in server:', reason);
});

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
