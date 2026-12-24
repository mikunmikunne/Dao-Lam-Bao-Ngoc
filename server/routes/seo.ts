import { Router, type Request, type Response } from 'express';
import { SITEMAP_ROUTES, resolveCanonicalBaseUrl } from '../constants.ts';

export const seoRouter = Router();

seoRouter.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({ ok: true });
});

seoRouter.post('/api/client-error', (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown> | undefined;
  console.error('[CLIENT_ERROR_LOG]', JSON.stringify({
    errorId: typeof body?.errorId === 'string' ? body.errorId.slice(0, 40) : 'UNKNOWN',
    message: typeof body?.message === 'string' ? body.message.slice(0, 500) : '',
    url: typeof body?.url === 'string' ? body.url.slice(0, 300) : '',
    stack: typeof body?.stack === 'string' ? body.stack.slice(0, 1500) : '',
    componentStack:
      typeof body?.componentStack === 'string' ? body.componentStack.slice(0, 1500) : '',
    timestamp: new Date().toISOString(),
  }));
  res.status(204).end();
});

seoRouter.get('/robots.txt', (_req: Request, res: Response) => {
  const baseUrl = resolveCanonicalBaseUrl();
  res
    .type('text/plain; charset=utf-8')
    .send(`User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
});

seoRouter.get('/sitemap.xml', (_req: Request, res: Response) => {
  const baseUrl = resolveCanonicalBaseUrl();
  const lastmod = new Date().toISOString().slice(0, 10);
  const urlsXml = SITEMAP_ROUTES.map(
    (route) =>
      `  <url>\n    <loc>${baseUrl}${route.path}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${route.changefreq}</changefreq>\n    <priority>${route.priority}</priority>\n  </url>`,
  ).join('\n');
  res
    .type('application/xml; charset=utf-8')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`,
    );
});
