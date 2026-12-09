import { Router, type RequestHandler } from 'express';

/**
 * Search-engine basics for the public site (docs/roadmap SEO programme, PR A): one canonical
 * address, robots.txt, sitemap.xml, and which web-app paths are public pages.
 */

/**
 * Sends every GET/HEAD for another host or scheme (www.flameops.app, *.herokuapp.com,
 * plain HTTP) to the same path on the canonical origin with a permanent redirect.
 * Other methods pass through: a redirected POST would lose its body, and the CSRF Origin
 * check already rejects state changes from any other origin. The host and scheme come from
 * Express, so behind Heroku's router TRUST_PROXY must be 1 for X-Forwarded-Proto to count.
 */
export function canonicalHost(publicOrigin: string): RequestHandler {
  const target = new URL(publicOrigin);
  const scheme = target.protocol.slice(0, -1);
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    if (req.host === target.host && req.protocol === scheme) {
      next();
      return;
    }
    res.redirect(301, publicOrigin + req.originalUrl);
  };
}

/** A path the web app renders as a public page that search engines may list. */
const PUBLIC_PAGES: readonly RegExp[] = [
  /^\/$/,
  /^\/methodology$/,
  /^\/methodology\/editions\/[^/]+$/,
  /^\/docs$/,
];

/** Public, but no use in search results: sign-in and one-time links. */
const UNLISTED_PAGES: readonly RegExp[] = [
  /^\/login$/,
  /^\/forgot-password$/,
  /^\/invite\/[^/]+$/,
  /^\/reset-password\/[^/]+$/,
];

/** The signed-in application. Its own not-found page handles unknown paths below /app. */
const PRIVATE_APP = /^\/app(\/.*)?$/;

export type PageKind = 'public' | 'unlisted' | 'app' | 'unknown';

/**
 * How the web app treats a path. Keep in step with apps/web/src/app/router.tsx: a route
 * added there and not here is answered with 404 (the page still renders, but search
 * engines drop it).
 */
export function classifyPage(pathname: string): PageKind {
  if (PUBLIC_PAGES.some((p) => p.test(pathname))) return 'public';
  if (UNLISTED_PAGES.some((p) => p.test(pathname))) return 'unlisted';
  if (PRIVATE_APP.test(pathname)) return 'app';
  return 'unknown';
}

export interface SitemapEntry {
  path: string;
  /** ISO date-time of the last meaningful change, if known. */
  lastModified?: string | null;
}

const STATIC_SITEMAP: readonly SitemapEntry[] = [
  { path: '/' },
  { path: '/methodology' },
  { path: '/docs' },
];

function xmlEscape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * GET /robots.txt and GET /sitemap.xml. Without a canonical origin (local development, a
 * review app) robots.txt disallows everything and there is no sitemap, so no copy of the
 * site other than the canonical one gets indexed.
 */
export function seoRouter(
  publicOrigin: string | null,
  extraSitemapEntries: () => Promise<SitemapEntry[]>,
): Router {
  const router = Router();

  router.get('/robots.txt', (_req, res) => {
    const body = publicOrigin
      ? [
          'User-agent: *',
          'Disallow: /api/',
          'Disallow: /dev/',
          '',
          `Sitemap: ${publicOrigin}/sitemap.xml`,
          '',
        ].join('\n')
      : ['User-agent: *', 'Disallow: /', ''].join('\n');
    res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(body);
  });

  router.get('/sitemap.xml', async (_req, res, next) => {
    if (!publicOrigin) {
      next();
      return;
    }
    try {
      const entries = [...STATIC_SITEMAP, ...(await extraSitemapEntries())];
      const urls = entries.map((e) => {
        const lastmod = e.lastModified ? `<lastmod>${e.lastModified.slice(0, 10)}</lastmod>` : '';
        return `  <url><loc>${xmlEscape(publicOrigin + e.path)}</loc>${lastmod}</url>`;
      });
      const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls,
        '</urlset>',
        '',
      ].join('\n');
      res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
