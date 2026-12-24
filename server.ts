import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { authRouter } from './server/routes/auth.ts';
import { petsAndBookingsRouter } from './server/routes/petsAndBookings.ts';
import { petCatRouter } from './server/routes/petCat.ts';
import { shopOrdersRouter } from './server/routes/shopOrders.ts';
import { meoHongAiRouter } from './server/routes/meoHongAi.ts';
import { seoRouter } from './server/routes/seo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(compression({ threshold: 512 }));
  app.use(express.json({ limit: '512kb' }));
  app.use(cookieParser());

  // Modular API & SEO routers
  app.use(authRouter);
  app.use(petsAndBookingsRouter);
  app.use(petCatRouter);
  app.use(shopOrdersRouter);
  app.use(meoHongAiRouter);
  app.use(seoRouter);

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexFile = path.join(distDir, 'index.html');
  const hasDistBuild = fs.existsSync(distIndexFile);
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
      express.static(path.join(distDir, 'assets/aistudio'), { maxAge: '30d' }),
    );
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), { maxAge: '1y', immutable: true }),
    );
    app.use(
      '/src/assets',
      express.static(path.join(distDir, 'src/assets'), { maxAge: '30d' }),
    );
    app.use(express.static(distDir, { maxAge: '1h', index: false }));

    const cachedHtml = fs.existsSync(distIndexFile) ? fs.readFileSync(distIndexFile) : null;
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
    const cachedHtmlGzip = cachedHtml ? zlib.gzipSync(cachedHtml, { level: 9 }) : null;

    const sendCachedIndexHtml = (req: Request, res: Response) => {
      if (!cachedHtml) {
        res.status(404).send('Build output not found.');
        return;
      }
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
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection in server:', reason);
});

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
