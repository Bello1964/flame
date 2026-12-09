/// <reference types="vitest/config" />
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const brotli = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

/**
 * Writes Brotli (.br) and gzip (.gz) copies of the text build files under assets/, which
 * the API serves to browsers that accept them (apps/api/src/middleware/web-app.ts).
 * Compressing once at build time costs nothing per request. Small files and copies that
 * would not be smaller are skipped.
 */
function precompress(): Plugin {
  const compressible = /\.(js|css|svg|json|txt|html)$/;
  return {
    name: 'flame:precompress',
    apply: 'build',
    async writeBundle(options, bundle) {
      const outDir = options.dir ?? 'dist';
      const files = Object.keys(bundle).filter(
        (f) => f.startsWith('assets/') && compressible.test(f),
      );
      await Promise.all(
        files.map(async (file) => {
          const full = path.join(outDir, file);
          const source = await readFile(full);
          if (source.length < 1024) return;
          const [br, gz] = await Promise.all([
            brotli(source, {
              params: {
                [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
                [constants.BROTLI_PARAM_SIZE_HINT]: source.length,
              },
            }),
            gzipAsync(source, { level: constants.Z_BEST_COMPRESSION }),
          ]);
          if (br.length < source.length) await writeFile(`${full}.br`, br);
          if (gz.length < source.length) await writeFile(`${full}.gz`, gz);
        }),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), precompress()],
  // Fixed at build time, so the pre-rendered homepage and the browser agree on it.
  define: { __BUILD_YEAR__: JSON.stringify(String(new Date().getFullYear())) },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        /*
         * Libraries get their own long-lived files, so after a deploy browsers re-download
         * only the app code that changed. Pages are already split by route (lazy-pages.ts).
         * Radix is left to automatic splitting so dialog and select code stays out of the
         * shell's first download.
         */
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
              priority: 30,
            },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/, priority: 20 },
            {
              // Only downloaded once a form is shown (sign-in or a record dialog).
              name: 'forms',
              test: /node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    // Same-origin API calls in development so session cookies work without CORS.
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Above Testing Library's 5 s wait (setup.ts), so a failing wait reports what it
    // couldn't find instead of a bare test timeout.
    testTimeout: 15_000,
  },
});
