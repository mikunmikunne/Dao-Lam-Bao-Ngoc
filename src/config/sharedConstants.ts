export const CANONICAL_ORIGIN = 'https://pethealthcare.ai.studio';

export const AI_QUOTA_MAX_QUESTIONS = 19; // Dưới 20 câu mỗi 6 tiếng (< 20 = tối đa 19 câu)
export const AI_QUOTA_WINDOW_HOURS = 6;

export const STROKES_PER_MILESTONE = 100;
export const VND_PER_MILESTONE = 300;
export const MAX_DAILY_MILESTONES = 5;
export const MAX_DAILY_VND = MAX_DAILY_MILESTONES * VND_PER_MILESTONE;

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
