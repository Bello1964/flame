import { readdirSync } from 'node:fs';
import path from 'node:path';
import express, { Router, type RequestHandler } from 'express';
import { classifySitePage } from '@flame/shared';

/** Compressed copies the web build writes next to its files (apps/web/vite.config.ts). */
const ENCODINGS = [
  { name: 'br', extension: '.br' },
  { name: 'gzip', extension: '.gz' },
] as const;

type Encoding = (typeof ENCODINGS)[number];

/** Asset file name → the compressed copies that exist for it, best first. */
function findCompressedAssets(assetsDir: string): Map<string, Encoding[]> {
  const found = new Map<string, Encoding[]>();
  let files: string[];
  try {
    files = readdirSync(assetsDir);
  } catch {
    return found;
  }
  const present = new Set(files);
  for (const file of files) {
    const encodings = ENCODINGS.filter((e) => present.has(file + e.extension));
    if (encodings.length > 0) found.set(file, encodings);
  }
  return found;
}

function accepts(acceptEncoding: string, encoding: string): boolean {
  return acceptEncoding.split(',').some((part) => {
    const [name, ...params] = part.trim().split(';');
    if (name?.trim().toLowerCase() !== encoding) return false;
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    return q === undefined || Number(q.slice(2)) > 0;
  });
}

/**
 * Serves the built web app (apps/web/dist) from the API's own origin in production, so
 * the session cookie and CSRF Origin check need no cross-site setup (§12.1). Hosts such
 * as herokuapp.com are public suffixes: two apps there would be different sites.
 *
 * - Hashed build files under /assets/ are cached for a year; a missing one is a 404,
 *   never the HTML page. Where the build left a Brotli or gzip copy, a browser that
 *   accepts it gets that copy instead.
 * - Every other GET/HEAD outside /api/ gets index.html (client-side routes), never cached
 *   so a deploy is picked up on the next visit. Its status says whether the page exists:
 *   200 for a known route, 404 otherwise (the app still shows its not-found page). Pages
 *   that should stay out of search results (sign-in, one-time links, the signed-in app,
 *   not-found) carry X-Robots-Tag: noindex.
 * - A trailing slash is removed with a permanent redirect, so each page has one address.
 */
export function webAppRouter(distDir: string): Router {
  const router = Router();
  const indexFile = path.join(distDir, 'index.html');
  const assetsDir = path.join(distDir, 'assets');
  const compressed = findCompressedAssets(assetsDir);
  const immutable = 'public, max-age=31536000, immutable';

  const precompressed: RequestHandler = (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    // Only exact names found at start-up, so no request path ever reaches the file system.
    const match = /^\/assets\/([^/]+)$/.exec(req.path);
    const encodings = match?.[1] ? compressed.get(match[1]) : undefined;
    if (!match?.[1] || !encodings) {
      next();
      return;
    }
    res.vary('Accept-Encoding');
    const encoding = encodings.find((e) => accepts(req.get('Accept-Encoding') ?? '', e.name));
    if (!encoding) {
      next();
      return;
    }
    const file = match[1];
    res.type(path.extname(file));
    res.setHeader('Content-Encoding', encoding.name);
    res.setHeader('Cache-Control', immutable);
    res.sendFile(path.join(assetsDir, file + encoding.extension), (err) => {
      if (err) next(err);
    });
  };
  router.use(precompressed);

  router.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        res.setHeader(
          'Cache-Control',
          filePath.startsWith(assetsDir + path.sep) ? immutable : 'public, max-age=300',
        );
      },
    }),
  );

  const spaFallback: RequestHandler = (req, res, next) => {
    const isRead = req.method === 'GET' || req.method === 'HEAD';
    const isApi = req.path === '/api' || req.path.startsWith('/api/');
    if (!isRead || isApi || req.path.startsWith('/assets/')) {
      next();
      return;
    }
    if (req.path.length > 1 && req.path.endsWith('/')) {
      const q = req.originalUrl.indexOf('?');
      const query = q === -1 ? '' : req.originalUrl.slice(q);
      // Leading slashes and backslashes collapse to one slash, so the target can never
      // become //other-host (browsers read /\host as //host).
      const target = req.path.replace(/\/+$/, '').replace(/^[/\\]+/, '/') || '/';
      res.redirect(301, target + query);
      return;
    }
    const kind = classifySitePage(req.path);
    if (kind !== 'public') res.setHeader('X-Robots-Tag', 'noindex');
    res.status(kind === 'unknown' ? 404 : 200);
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexFile, (err) => {
      if (err) next(err);
    });
  };
  router.use(spaFallback);
  return router;
}
