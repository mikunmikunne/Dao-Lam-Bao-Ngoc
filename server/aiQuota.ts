import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  AI_QUOTA_COOKIE_NAME,
  AI_QUOTA_MAX_QUESTIONS,
  AI_QUOTA_WINDOW_HOURS,
  AI_QUOTA_WINDOW_MS,
  REWARD_SIGNING_SECRET,
} from './constants.ts';
import { isHttpsRequest } from './oauthHelpers.ts';

export interface AiQuotaTokenPayload {
  id: string;
  timestamps: number[];
  version: number;
}

export const aiQuotaStore = new Map<string, { timestamps: number[]; version: number }>();

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiApiKey = '';

export function getGeminiClient(): GoogleGenAI | null {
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

export function pruneActiveTimestamps(raw: unknown, now = Date.now()): number[] {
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

export function signAiQuotaToken(payload: AiQuotaTokenPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', REWARD_SIGNING_SECRET)
    .update(`quota:${b64}`)
    .digest('hex');
  return `${b64}.${sig}`;
}

export function verifyAndResolveAiQuota(
  req: Request,
  bodyToken?: unknown,
  firestoreTimestamps?: unknown,
): AiQuotaTokenPayload {
  const now = Date.now();
  const cookieToken =
    typeof req.cookies?.[AI_QUOTA_COOKIE_NAME] === 'string'
      ? req.cookies[AI_QUOTA_COOKIE_NAME]
      : '';
  const candidates = [
    typeof bodyToken === 'string' ? bodyToken : '',
    typeof req.headers['x-meo-quota-token'] === 'string'
      ? req.headers['x-meo-quota-token']
      : '',
    cookieToken,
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

export function setAiQuotaCookie(req: Request, res: Response, token: string): void {
  const isHttps = isHttpsRequest(req);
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

export function formatAiQuotaState(timestamps: number[], now = Date.now()) {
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

export function formatRemainingWaitText(resetAtMs: number | null, now = Date.now()): string {
  if (!resetAtMs || resetAtMs <= now) return 'ít phút nữa';
  const diffMs = resetAtMs - now;
  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) return `${hours} giờ ${mins} phút`;
  if (hours > 0) return `${hours} giờ`;
  return `${mins} phút`;
}

export function isForbiddenPayosQuery(message: string): boolean {
  const compact = message
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
  return compact.includes('payos');
}
