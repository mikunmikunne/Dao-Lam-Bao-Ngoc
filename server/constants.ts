import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import {
  AI_QUOTA_MAX_QUESTIONS,
  AI_QUOTA_WINDOW_HOURS,
  CANONICAL_ORIGIN,
  MAX_DAILY_MILESTONES,
  MAX_DAILY_VND,
  SITEMAP_ROUTES,
  STROKES_PER_MILESTONE,
  VND_PER_MILESTONE,
  type SitemapRouteEntry,
} from '../src/config/sharedConstants.ts';

export {
  AI_QUOTA_MAX_QUESTIONS,
  AI_QUOTA_WINDOW_HOURS,
  CANONICAL_ORIGIN,
  MAX_DAILY_MILESTONES,
  MAX_DAILY_VND,
  SITEMAP_ROUTES,
  STROKES_PER_MILESTONE,
  VND_PER_MILESTONE,
  type SitemapRouteEntry,
};

export const AI_QUOTA_WINDOW_MS = AI_QUOTA_WINDOW_HOURS * 60 * 60 * 1000;
export const AI_QUOTA_COOKIE_NAME = 'phc_meo_quota';

import { PRODUCTS_DATA } from '../src/data/petCareData.ts';

export interface CatalogEntry {
  name: string;
  priceVnd: number;
}

export const PRODUCT_CATALOG: Record<string, CatalogEntry> = Object.fromEntries(
  PRODUCTS_DATA.map((p) => [p.id, { name: p.name, priceVnd: p.priceVnd }]),
);

export const VALID_SIZES = new Set(['S', 'M', 'L']);

export function resolveCanonicalBaseUrl(): string {
  const raw = (process.env.CANONICAL_URL || '').trim().replace(/\/+$/, '');
  return raw || CANONICAL_ORIGIN;
}

function resolveRewardSigningSecret(): string {
  const fromEnv = (process.env.REWARD_SIGNING_SECRET || '').trim();
  if (fromEnv) return fromEnv;

  const secretFile = path.resolve(process.cwd(), '.data', '.signing-secret');
  try {
    if (fs.existsSync(secretFile)) {
      const saved = fs.readFileSync(secretFile, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.mkdirSync(path.dirname(secretFile), { recursive: true });
    fs.writeFileSync(secretFile, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    console.warn(
      '[Security] REWARD_SIGNING_SECRET is not set and could not persist secret file; falling back to ephemeral key.',
    );
    return crypto.randomBytes(32).toString('hex');
  }
}

export const REWARD_SIGNING_SECRET = resolveRewardSigningSecret();

export const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
export const GOOGLE_OAUTH_SCOPE = 'openid email profile';

export interface SitemapRouteEntry {
  path: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

export const SITEMAP_ROUTES: SitemapRouteEntry[] = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/dat-lich', changefreq: 'daily', priority: '0.9' },
  { path: '/ho-so-thu-cung', changefreq: 'weekly', priority: '0.8' },
  { path: '/thu-do-3d', changefreq: 'weekly', priority: '0.8' },
  { path: '/vuot-meo-nhan-thuong', changefreq: 'weekly', priority: '0.7' },
];

export function resolveCanonicalBaseUrl(): string {
  const raw = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  return raw || 'https://pethealthcare.ai.studio';
}
