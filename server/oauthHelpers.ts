import crypto from 'node:crypto';
import type { Request } from 'express';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;

interface PendingStateEntry {
  nonceHash: string;
  mode: 'login' | 'link';
  linkUid?: string;
  initiatorOrigin?: string;
  forwarded?: boolean;
  expiresAt: number;
}

const KNOWN_APP_ORIGINS = new Set<string>([
  'https://pethealthcare.ai.studio',
  'https://pethealthcare-1031111146583.asia-south1.run.app',
  'https://ais-dev-hwl57jnzyn4ztmjltjvkem-879296913713.asia-northeast1.run.app',
  'https://ais-pre-hwl57jnzyn4ztmjltjvkem-879296913713.asia-northeast1.run.app',
]);

const globalStore = globalThis as typeof globalThis & {
  __phcOAuthPendingStates?: Map<string, PendingStateEntry>;
};

const pendingStates = (globalStore.__phcOAuthPendingStates ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'phc_session';
export const RESET_COOKIE_NAME = 'phc_reset_ctx';

export function getAppUrl(req?: Request): string {
  const raw = (process.env['APP_URL'] || '').trim();
  if (raw && /^https?:\/\//i.test(raw) && !raw.includes('MY_APP_URL')) {
    return raw.replace(/\/+$/, '');
  }
  if (req) {
    const forwardedProto = req.headers['x-forwarded-proto'];
    const proto =
      typeof forwardedProto === 'string'
        ? forwardedProto.split(',')[0].trim()
        : req.protocol || 'http';
    const rawHost =
      (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : req.headers.host) || 'localhost:3000';
    const safeHost = rawHost.replace(/[^a-zA-Z0-9.:-]/g, '');
    const safeProto = proto === 'https' ? 'https' : 'http';
    return `${safeProto}://${safeHost}`;
  }
  return 'http://localhost:3000';
}

export function getExpectedOrigin(req?: Request): string {
  return new URL(getAppUrl(req)).origin;
}

export function resolveTrustedAppOrigin(
  candidate: string | undefined,
  req?: Request,
): string | null {
  if (!candidate || typeof candidate !== 'string') return null;
  try {
    const parsedOrigin = new URL(candidate).origin;
    if (parsedOrigin === getExpectedOrigin(req) || KNOWN_APP_ORIGINS.has(parsedOrigin)) {
      return parsedOrigin;
    }
    return null;
  } catch {
    return null;
  }
}

export function getInitiatorOrigin(req: Request, queryOrigin?: unknown): string | undefined {
  if (typeof queryOrigin === 'string') {
    const trusted = resolveTrustedAppOrigin(queryOrigin, req);
    if (trusted) return trusted;
  }
  if (typeof req.headers.origin === 'string') {
    const trusted = resolveTrustedAppOrigin(req.headers.origin, req);
    if (trusted) return trusted;
  }
  if (typeof req.headers.referer === 'string') {
    const trusted = resolveTrustedAppOrigin(req.headers.referer, req);
    if (trusted) return trusted;
  }
  const forwardedHost =
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : req.headers.host;
  if (forwardedHost) {
    const proto = isHttpsRequest(req) ? 'https' : 'http';
    const trusted = resolveTrustedAppOrigin(`${proto}://${forwardedHost}`, req);
    if (trusted) return trusted;
  }
  return undefined;
}

export function isAllowedRequestOrigin(req: Request): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') return false;
  try {
    const parsedOrigin = new URL(originHeader);
    if (
      parsedOrigin.origin === getExpectedOrigin(req) ||
      KNOWN_APP_ORIGINS.has(parsedOrigin.origin)
    ) {
      return true;
    }
    const rawHost =
      (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : req.headers.host) || '';
    if (!rawHost) return false;
    return parsedOrigin.host === rawHost;
  } catch {
    return false;
  }
}

export function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
}

export function getRedirectUri(callbackPath = '/auth/callback', req?: Request): string {
  return `${getAppUrl(req)}${callbackPath}`;
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(
  mode: 'login' | 'link' = 'login',
  linkUid?: string,
  initiatorOrigin?: string,
): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    mode,
    linkUid,
    initiatorOrigin,
    forwarded: false,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function takeOneTimeCrossOriginForward(
  incomingState: string | undefined,
  req: Request,
): string | null {
  if (!incomingState) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry || entry.expiresAt <= Date.now() || entry.forwarded) return null;
  const targetOrigin = resolveTrustedAppOrigin(entry.initiatorOrigin, req);
  if (!targetOrigin) return null;
  entry.forwarded = true;
  return targetOrigin;
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): { valid: boolean; mode: 'login' | 'link'; linkUid?: string } {
  if (!incomingState || !cookieNonce) return { valid: false, mode: 'login' };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false, mode: 'login' };
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return { valid: false, mode: 'login' };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const valid =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);
  return { valid, mode: entry.mode, linkUid: entry.linkUid };
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Đăng nhập Google thất bại.' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Đăng nhập Google thành công! Cửa sổ này sẽ tự động đóng...'
    : 'Đăng nhập Google chưa hoàn tất. Bạn có thể đóng cửa sổ này và thử lại.';

  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <title>Pet Health Care — Google Auth</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #F4FBF9; color: #102A28; padding: 24px; text-align: center; }
      .card { background: #fff; border: 1px solid #CFECE6; border-radius: 20px; padding: 24px 28px; max-width: 380px; box-shadow: 0 12px 28px rgba(15, 118, 110, 0.08); }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 14px; color: #4E6B68; margin: 0; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Pet Health Care</h1>
      <p>${statusText}</p>
    </div>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}
