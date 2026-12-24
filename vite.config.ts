import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {defineConfig} from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  const disableWatchAndHmr =
    process.env.DISABLE_HMR === 'true' ||
    Boolean(process.env.K_SERVICE) ||
    process.env.NODE_ENV === 'production';

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Inline compiled stylesheet directly into dist/index.html so CSS never blocks FCP/LCP.
      {
        name: 'inline-critical-css',
        apply: 'build',
        enforce: 'post',
        generateBundle(_options, bundle) {
          const htmlEntry = bundle['index.html'];
          if (!htmlEntry || htmlEntry.type !== 'asset' || typeof htmlEntry.source !== 'string') {
            return;
          }
          let html = htmlEntry.source;
          for (const [fileName, asset] of Object.entries(bundle)) {
            if (!fileName.endsWith('.css') || asset.type !== 'asset') {
              continue;
            }
            const cssText =
              typeof asset.source === 'string'
                ? asset.source
                : Buffer.from(asset.source).toString('utf8');
            const escapedPath = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const linkRegex = new RegExp(
              `<link\\s+rel="stylesheet"[^>]*href="/${escapedPath}"[^>]*>`,
              'i',
            );
            if (linkRegex.test(html)) {
              const safeCss = cssText.replace(/<\/style/gi, '<\\/style');
              html = html.replace(linkRegex, () => `<style>${safeCss}</style>`);
              delete bundle[fileName];
            }
          }
          htmlEntry.source = html;
        },
      },
    ],
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      sourcemap: true,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/motion')) {
              return 'vendor-motion';
            }
            if (id.includes('node_modules/three')) {
              return 'vendor-three';
            }
            if (id.includes('node_modules/firebase') || id.includes('@firebase')) {
              return 'vendor-firebase';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var and in Cloud Run/production.
      // Do not modify—file watching is disabled to prevent flickering during agent edits or container hangs.
      hmr: !disableWatchAndHmr,
      ws: disableWatchAndHmr ? (false as const) : undefined,
      // Disable file watching when DISABLE_HMR is true or in Cloud Run/production.
      watch: disableWatchAndHmr ? null : {},
    },
  };
});
