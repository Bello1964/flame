import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import path from 'node:path';
import express, { Router, type RequestHandler } from 'express';
import {
  ANALYTICS_META_NAME,
  classifySitePage,
  CONTACT_PATH,
  DRAFT_PAGES,
  methodologyEditionMeta,
  POSTHOG_KEY_PATTERN,
  PRODUCT_PAGES,
  SITE_NAME,
  SITE_PAGE_META,
  type SitePageKind,
} from '@flame/shared';
import { renderHead, type PageHead } from './page-head.js';

export interface WebAppOptions {
  /** Canonical origin for absolute addresses in the head; null outside production. */
  publicOrigin: string | null;
  /** A published methodology edition's title and summary, or null if there is none. */
  findPublishedEdition: (
    id: string,
  ) => Promise<{ id: string; title: string; edition: number; summary: string } | null>;
  /**
   * PostHog project key, given to the page in a <meta> (§7.5); null leaves it out, and
   * analytics stays off. Already checked against POSTHOG_KEY_PATTERN, so safe in HTML.
   */
  analyticsKey?: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The loading screen inside #root in apps/web/index.html, replaced by a pre-rendered page. */
export const ROOT = /<div id="root">\s*<!--boot-->[\s\S]*?<!--\/boot-->\s*<\/div>/;
/** The template's placeholder title, replaced by the page's head. */
export const TITLE = /<title>[^<]*<\/title>/;

/** One page built to HTML at build time, as listed in dist/prerendered/manifest.json. */
interface PrerenderedEntry {
  path: string;
  /** File names in dist/prerendered/: the #root markup and the tags it needs in <head>. */
  body: string;
  head: string;
}

function isPrerenderedEntry(value: unknown): value is PrerenderedEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  const file = (name: unknown) =>
    typeof name === 'string' && /^[a-z0-9-]+(\.head)?\.html$/.test(name);
  return typeof entry.path === 'string' && file(entry.body) && file(entry.head);
}

/**
 * Pages built to HTML at build time (apps/web/scripts/prerender.js), by path. Only
 * public pages are used (the caller checks), and only file names of the expected form
 * are read.
 */
function readPrerendered(distDir: string): Map<string, { body: string; head: string }> {
  const pages = new Map<string, { body: string; head: string }>();
  const dir = path.join(distDir, 'prerendered');
  const manifest = path.join(dir, 'manifest.json');
  if (!existsSync(manifest)) return pages;
  const entries: unknown = JSON.parse(readFileSync(manifest, 'utf8'));
  if (!Array.isArray(entries) || !entries.every(isPrerenderedEntry)) {
    throw new Error('dist/prerendered/manifest.json is not a list of pre-rendered pages');
  }
  for (const entry of entries) {
    pages.set(entry.path, {
      body: readFileSync(path.join(dir, entry.body), 'utf8'),
      head: readFileSync(path.join(dir, entry.head), 'utf8'),
    });
  }
  return pages;
}

const HOME_CRUMB = { name: SITE_NAME, path: '/' };
const METHODOLOGY_CRUMB = { name: 'Methodology', path: '/methodology' };

/** The head of a page, and its status (an unknown edition is a 404 like any other). */
async function pageHead(
  pathname: string,
  kind: SitePageKind,
  options: WebAppOptions,
): Promise<{ head: PageHead; found: boolean; lookupError?: unknown }> {
  const notFound = { head: { ...SITE_PAGE_META.notFound, canonicalPath: null }, found: false };
  const plain = { title: SITE_NAME, description: SITE_PAGE_META.home.description };
  if (kind === 'unknown') return notFound;
  if (kind === 'app') return { head: { ...plain, canonicalPath: null }, found: true };
  if (kind === 'unlisted') {
    const draft = DRAFT_PAGES.find((page) => page.path === pathname);
    const meta = draft
      ? SITE_PAGE_META[draft.meta]
      : pathname === '/login'
        ? SITE_PAGE_META.login
        : plain;
    return { head: { ...meta, canonicalPath: null }, found: true };
  }
  if (pathname === CONTACT_PATH) {
    return {
      head: {
        ...SITE_PAGE_META.contact,
        canonicalPath: pathname,
        breadcrumbs: [HOME_CRUMB, { name: 'Contact', path: pathname }],
      },
      found: true,
    };
  }
  if (pathname === '/')
    return { head: { ...SITE_PAGE_META.home, canonicalPath: '/' }, found: true };
  const product = PRODUCT_PAGES.find((page) => page.path === pathname);
  if (product) {
    return {
      head: {
        ...SITE_PAGE_META[product.meta],
        canonicalPath: pathname,
        breadcrumbs: [HOME_CRUMB, { name: product.name, path: pathname }],
      },
      found: true,
    };
  }
  if (pathname === '/methodology') {
    return {
      head: {
        ...SITE_PAGE_META.methodology,
        canonicalPath: pathname,
        breadcrumbs: [HOME_CRUMB, METHODOLOGY_CRUMB],
      },
      found: true,
    };
  }
  if (pathname === '/docs') {
    return {
      head: {
        ...SITE_PAGE_META.docs,
        canonicalPath: pathname,
        breadcrumbs: [HOME_CRUMB, { name: 'API reference', path: pathname }],
      },
      found: true,
    };
  }
  const editionId = /^\/methodology\/editions\/([^/]+)$/.exec(pathname)?.[1];
  if (editionId && UUID.test(editionId)) {
    let edition: Awaited<ReturnType<WebAppOptions['findPublishedEdition']>>;
    try {
      edition = await options.findPublishedEdition(editionId);
    } catch (lookupError) {
      // The database is unreachable: serve the app (it shows its own error), unlisted
      // for now, rather than an API error in place of the page.
      return {
        head: { ...SITE_PAGE_META.methodology, canonicalPath: null },
        found: true,
        lookupError,
      };
    }
    if (edition) {
      const meta = methodologyEditionMeta(edition);
      // The stored id is lowercase; /editions/<UPPER-CASE> must not be a second canonical.
      const canonicalPath = `/methodology/editions/${edition.id}`;
      return {
        head: {
          ...meta,
          canonicalPath,
          breadcrumbs: [
            HOME_CRUMB,
            METHODOLOGY_CRUMB,
            { name: `${edition.title}, edition ${String(edition.edition)}`, path: canonicalPath },
          ],
        },
        found: true,
      };
    }
  }
  return notFound;
}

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
 *   200 for a known route, 404 otherwise (the app still shows its not-found page; an
 *   unknown or unpublished methodology edition is a 404 too). Pages that should stay out
 *   of search results (sign-in, one-time links, the signed-in app, not-found) carry
 *   X-Robots-Tag: noindex.
 * - Each page gets its own head (title, description, canonical, link previews, structured
 *   data: page-head.ts), and a page pre-rendered at build time (the homepage) is sent
 *   with its HTML already inside #root, for the browser to hydrate.
 * - A trailing slash is removed with a permanent redirect, so each page has one address.
 */
export function webAppRouter(distDir: string, options: WebAppOptions): Router {
  const router = Router();
  // Read once: a deploy restarts the process. Every page is this template with its own head.
  const template = readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const analyticsMeta =
    options.analyticsKey && POSTHOG_KEY_PATTERN.test(options.analyticsKey)
      ? `\n    <meta name="${ANALYTICS_META_NAME}" content="${options.analyticsKey}" />`
      : '';
  const prerendered = ROOT.test(template)
    ? readPrerendered(distDir)
    : new Map<string, { body: string; head: string }>();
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

  // The pre-rendered fragments are building blocks of pages, not pages: never served alone.
  const serveStatic = express.static(distDir, {
    index: false,
    setHeaders(res, filePath) {
      res.setHeader(
        'Cache-Control',
        filePath.startsWith(assetsDir + path.sep) ? immutable : 'public, max-age=300',
      );
    },
  });
  router.use((req, res, next) => {
    if (req.path.startsWith('/prerendered/')) next();
    else void serveStatic(req, res, next);
  });

  // A pre-rendered page's HTML depends only on configuration, so it is built and
  // compressed once (the homepage is about 42 KB, about 8 KB compressed).
  const built = new Map<string, { html: string; br: Buffer; gzip: Buffer }>();
  const compressedPage = (pathname: string, html: string) => {
    let page = built.get(pathname);
    if (!page) {
      page = {
        html,
        br: brotliCompressSync(html, {
          params: { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY },
        }),
        gzip: gzipSync(html, { level: constants.Z_BEST_COMPRESSION }),
      };
      built.set(pathname, page);
    }
    return page;
  };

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
    pageHead(req.path, kind, options)
      .then(({ head, found, lookupError }) => {
        if (lookupError) req.log.warn({ err: lookupError }, 'Page head lookup failed');
        const page = found && kind === 'public' ? prerendered.get(req.path) : undefined;
        const headHtml =
          renderHead(page ? { ...head, extra: page.head } : head, options.publicOrigin) +
          analyticsMeta;
        let html = template.replace(TITLE, () => headHtml);
        if (page) {
          html = html.replace(ROOT, () => `<div id="root" data-prerendered>${page.body}</div>`);
        }
        if (!found || kind !== 'public' || lookupError) res.setHeader('X-Robots-Tag', 'noindex');
        res.status(found ? 200 : 404);
        res.setHeader('Cache-Control', 'no-cache');
        res.type('html');
        if (!page) {
          res.send(html);
          return;
        }
        const variants = compressedPage(req.path, html);
        res.vary('Accept-Encoding');
        const acceptEncoding = req.get('Accept-Encoding') ?? '';
        if (accepts(acceptEncoding, 'br')) {
          res.setHeader('Content-Encoding', 'br');
          res.send(variants.br);
        } else if (accepts(acceptEncoding, 'gzip')) {
          res.setHeader('Content-Encoding', 'gzip');
          res.send(variants.gzip);
        } else {
          res.send(variants.html);
        }
      })
      .catch(next);
  };
  router.use(spaFallback);
  return router;
}
