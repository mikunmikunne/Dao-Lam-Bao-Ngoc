import type { Request, Response } from 'express';
import {
  SESSION_COOKIE_NAME,
  isAllowedRequestOrigin,
  isHttpsRequest,
} from './oauthHelpers.ts';
import { getAccountBySessionId } from './petCareStore.ts';

export function getSessionCookieOptions(req: Request) {
  const https = isHttpsRequest(req);
  return {
    httpOnly: true,
    secure: https,
    sameSite: https ? ('none' as const) : ('lax' as const),
    path: '/',
  };
}

export function getStateCookieOptions(req: Request) {
  const https = isHttpsRequest(req);
  return {
    httpOnly: true,
    secure: https,
    sameSite: https ? ('none' as const) : ('lax' as const),
    path: '/auth/callback',
  };
}

export function getResetCookieOptions(req: Request) {
  const https = isHttpsRequest(req);
  return {
    httpOnly: true,
    secure: https,
    sameSite: https ? ('none' as const) : ('lax' as const),
    path: '/api/auth',
  };
}

export function requireAuthenticatedAccount(req: Request, res: Response) {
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
}

export function isAllowedPostRequest(req: Request): boolean {
  if (isAllowedRequestOrigin(req)) return true;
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
}
