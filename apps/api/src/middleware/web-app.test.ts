import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { ROOT, TITLE, webAppRouter } from './web-app.js';
import { afterAll, describe, expect, it } from 'vitest';
import express from 'express';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import { ANALYTICS_META_NAME, PRODUCT_PAGES, SITE_PAGE_META } from '@flame/shared';
import {
  approvedMethodology,
  createUser,
  logger,
  makeApp,
  prisma,
  resetDatabase,
  seedMethodology,
  testConfig,
} from '../test/context.js';

const dist = mkdtempSync(path.join(tmpdir(), 'flame-web-'));
mkdirSync(path.join(dist, 'assets'));
// The parts of apps/web/index.html the server fills in: the title, and #root's boot markers.
const SHELL = '<div class="boot">Loading</div>';
writeFileSync(
  path.join(dist, 'index.html'),
  `<!doctype html><html><head><title>Flame</title></head><body><div id="root"><!--boot-->${SHELL}<!--/boot--></div></body></html>`,
);
// Pre-rendered pages, as apps/web/scripts/prerender.js writes them: the homepage and one
// product page, listed in the manifest.
mkdirSync(path.join(dist, 'prerendered'));
writeFileSync(
  path.join(dist, 'prerendered', 'landing.html'),
  '<main id="prerendered-home">Hi</main>',
);
writeFileSync(
  path.join(dist, 'prerendered', 'landing.head.html'),
  '<link rel="preload" as="image" href="/assets/hero.webp"/>',
);
writeFileSync(
  path.join(dist, 'prerendered', 'how-it-works.html'),
  '<main id="prerendered-how">Steps</main>',
);
writeFileSync(path.join(dist, 'prerendered', 'how-it-works.head.html'), '');
writeFileSync(
  path.join(dist, 'prerendered', 'manifest.json'),
  JSON.stringify([
    { path: '/', body: 'landing.html', head: 'landing.head.html' },
    { path: '/how-it-works', body: 'how-it-works.html', head: 'how-it-works.head.html' },
  ]),
);
writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.info(1);');
writeFileSync(path.join(dist, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
// A build file with compressed copies, as apps/web/vite.config.ts writes them.
// Different text in each copy, so a test can tell which one was sent.
writeFileSync(path.join(dist, 'assets', 'big-def456.js'), 'plain');
writeFileSync(path.join(dist, 'assets', 'big-def456.js.br'), brotliCompressSync('from-br'));
writeFileSync(path.join(dist, 'assets', 'big-def456.js.gz'), gzipSync('from-gz'));
afterAll(() => {
  rmSync(dist, { recursive: true, force: true });
});

const app = makeApp({ webAppDir: dist });

describe('serving the web app from the API origin', () => {
  it('serves index.html for the root and for client-side routes, uncached', async () => {
    for (const url of ['/', '/login', '/o/x/facilities?tab=assets']) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/html/);
      expect(res.headers['cache-control']).toBe('no-cache');
      expect(res.text).toContain('<div id="root"');
    }
  });

  it('lets search engines list public pages and keeps the rest out', async () => {
    for (const url of ['/', ...PRODUCT_PAGES.map((page) => page.path), '/methodology', '/docs']) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(200);
      expect(res.headers['x-robots-tag'], url).toBeUndefined();
    }
    for (const url of [
      '/login',
      '/forgot-password',
      '/invite/t',
      '/reset-password/t',
      '/app',
      '/o/x/reports/nuprc',
      '/admin/methodology/e1',
      '/admin/organisations',
      '/account',
    ]) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(200);
      expect(res.headers['x-robots-tag'], url).toBe('noindex');
    }
  });

  it('answers an unknown page with 404 and the app, which shows its not-found page', async () => {
    for (const url of ['/pricing', '/sign-in', '/app/o/x', '/admin', '/dev/mailbox']) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(404);
      expect(res.headers['x-robots-tag'], url).toBe('noindex');
      expect(res.text).toContain('<title>Page not found · Flame</title>');
      expect(res.text).toContain(SHELL);
    }
  });

  it('removes a trailing slash with a permanent redirect, keeping the query', async () => {
    const res = await request(app).get('/methodology/?x=1');
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('/methodology?x=1');
    const slashes = await request(app).get('//evil.example//');
    expect(slashes.status).toBe(301);
    expect(slashes.headers.location).toBe('/evil.example');
    const backslash = await request(app).get('/\\evil.example/');
    expect(backslash.status).toBe(301);
    expect(backslash.headers.location).toBe('/evil.example');
  });

  it('serves the Brotli or gzip copy of a build file to browsers that accept it', async () => {
    const br = await request(app).get('/assets/big-def456.js').set('Accept-Encoding', 'gzip, br');
    expect(br.status).toBe(200);
    expect(br.headers['content-encoding']).toBe('br');
    expect(br.headers['content-type']).toMatch(/javascript/);
    expect(br.headers.vary).toMatch(/Accept-Encoding/);
    expect(br.headers['cache-control']).toBe('public, max-age=31536000, immutable');

    expect(br.text).toBe('from-br');

    const gz = await request(app)
      .get('/assets/big-def456.js')
      .set('Accept-Encoding', 'gzip, br;q=0');
    expect(gz.headers['content-encoding']).toBe('gzip');
    expect(gz.text).toBe('from-gz');

    const plain = await request(app)
      .get('/assets/big-def456.js')
      .set('Accept-Encoding', 'identity');
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(plain.text).toBe('plain');
    expect(plain.headers.vary).toMatch(/Accept-Encoding/);
  });

  it('caches hashed build files for a year and other files briefly', async () => {
    const asset = await request(app).get('/assets/index-abc123.js');
    expect(asset.status).toBe(200);
    expect(asset.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    const icon = await request(app).get('/favicon.svg');
    expect(icon.status).toBe(200);
    expect(icon.headers['cache-control']).toBe('public, max-age=300');
  });

  it('answers a missing build file with 404, not the HTML page', async () => {
    const res = await request(app).get('/assets/missing-999.js');
    expect(res.status).toBe(404);
    expect(res.text).not.toContain('<div id="root"');
  });

  it('leaves the API alone: unknown API routes still get the JSON 404', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
    const health = await request(app).get('/api/v1/health');
    expect(health.body).toEqual({ status: 'ok', database: 'ok' });
  });

  it('does not answer state-changing requests with the HTML page', async () => {
    const res = await request(app).post('/login').send({});
    expect(res.status).not.toBe(200);
  });

  it('allows the pinned Swagger UI CDN in the Content Security Policy, nothing wider', async () => {
    const csp = (await request(app).get('/')).headers['content-security-policy'] ?? '';
    expect(csp).toContain("script-src 'self' https://cdn.jsdelivr.net");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
  });

  it('is not served when no build directory is given', async () => {
    const res = await request(makeApp()).get('/sign-in');
    expect(res.status).toBe(404);
  });
});

describe('page heads and the pre-rendered homepage', () => {
  it('finds its placeholders in the real apps/web/index.html', () => {
    const html = readFileSync(new URL('../../../web/index.html', import.meta.url), 'utf8');
    expect(html).toMatch(ROOT);
    expect(html).toMatch(TITLE);
  });

  const ORIGIN = 'https://flameops.app';
  const canonical = makeApp({
    webAppDir: dist,
    config: { ...testConfig, webOrigin: ORIGIN, publicOrigin: ORIGIN, trustProxy: 1 },
  });
  const get = (url: string) =>
    request(canonical)
      .get(url)
      .set('X-Forwarded-Host', 'flameops.app')
      .set('X-Forwarded-Proto', 'https');
  const jsonLd = (html: string): { '@type': string; [k: string]: unknown }[] =>
    [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(
      (m) => JSON.parse(m[1] ?? '') as { '@type': string },
    );

  it('sends the homepage pre-rendered, for the browser to hydrate', async () => {
    const res = await request(app).get('/');
    expect(res.text).toContain('<div id="root" data-prerendered><main id="prerendered-home">');
    expect(res.text).not.toContain(SHELL);
    expect(res.text).toContain('<link rel="preload" as="image" href="/assets/hero.webp"/>');
    expect(res.text).toContain(`<title>${SITE_PAGE_META.home.title}</title>`);
    expect(res.text).toContain(
      `<meta name="description" content="${SITE_PAGE_META.home.description}" />`,
    );
  });

  it('keeps the loading screen on pages that are not pre-rendered', async () => {
    const res = await request(app).get('/login');
    expect(res.text).toContain(SHELL);
    expect(res.text).not.toContain('data-prerendered');
    expect(res.text).toContain('<title>Sign in · Flame</title>');
  });

  it('writes no absolute addresses without a public origin', async () => {
    const res = await request(app).get('/');
    expect(res.text).not.toContain('rel="canonical"');
    expect(res.text).not.toContain('og:url');
    expect(jsonLd(res.text)).toEqual([]);
  });

  it('gives the homepage a canonical link, link-preview tags and site structured data', async () => {
    const res = await get('/');
    expect(res.text).toContain('<link rel="canonical" href="https://flameops.app/" />');
    expect(res.text).toContain('<meta property="og:url" content="https://flameops.app/" />');
    expect(res.text).toContain(
      '<meta property="og:image" content="https://flameops.app/og-image.jpg" />',
    );
    expect(res.text).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(jsonLd(res.text).map((d) => d['@type'])).toEqual(['WebSite', 'Organization']);
  });

  it('gives the methodology and API pages their own title and a breadcrumb trail', async () => {
    const res = await get('/methodology');
    expect(res.text).toContain('<title>Calculation methodology · Flame</title>');
    expect(res.text).toContain('<link rel="canonical" href="https://flameops.app/methodology" />');
    const [crumbs] = jsonLd(res.text);
    expect(crumbs?.['@type']).toBe('BreadcrumbList');
    expect(crumbs?.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Flame', item: 'https://flameops.app/' },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Methodology',
        item: 'https://flameops.app/methodology',
      },
    ]);
    expect((await get('/docs')).text).toContain('<title>API reference · Flame</title>');
  });

  it('names a published edition in its head, and answers any other edition with 404', async () => {
    await resetDatabase();
    const admin = await createUser('admin@example.com', { isPlatformAdmin: true });
    const id = await approvedMethodology(admin.id);
    const edition = await prisma.methodologyEdition.findUniqueOrThrow({ where: { id } });

    const res = await get(`/methodology/editions/${id}`);
    expect(res.status).toBe(200);
    expect(res.headers['x-robots-tag']).toBeUndefined();
    expect(res.text).toContain(`<title>${edition.title}, edition 1 · Flame</title>`);
    expect(res.text).toContain(`href="https://flameops.app/methodology/editions/${id}"`);

    await resetDatabase();
    const draft = await seedMethodology();
    for (const url of [
      `/methodology/editions/${draft}`,
      '/methodology/editions/019a8f00-0000-7000-8000-0000000000ff',
      '/methodology/editions/not-a-uuid',
    ]) {
      const missing = await get(url);
      expect(missing.status, url).toBe(404);
      expect(missing.headers['x-robots-tag'], url).toBe('noindex');
      expect(missing.text, url).not.toContain('rel="canonical"');
    }
  });

  it('gives the signed-in app and one-time links no canonical address', async () => {
    for (const url of ['/o/x/facilities', '/reset-password/t']) {
      const res = await get(url);
      expect(res.text, url).toContain('<title>Flame</title>');
      expect(res.text, url).not.toContain('rel="canonical"');
    }
  });
});

describe('review fixes: serving pre-rendered pages', () => {
  it('sends the pre-rendered homepage compressed to browsers that accept it', async () => {
    const br = await request(app).get('/').set('Accept-Encoding', 'gzip, br');
    expect(br.headers['content-encoding']).toBe('br');
    expect(br.headers.vary).toMatch(/Accept-Encoding/);
    expect(br.text).toContain('id="prerendered-home"');
    const gz = await request(app).get('/').set('Accept-Encoding', 'gzip');
    expect(gz.headers['content-encoding']).toBe('gzip');
    expect(gz.text).toContain('id="prerendered-home"');
    const plain = await request(app).get('/').set('Accept-Encoding', 'identity');
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(plain.text).toContain('id="prerendered-home"');
  });

  it('never serves the pre-rendered fragments as pages of their own', async () => {
    for (const url of ['/prerendered/landing.html', '/prerendered/landing.head.html']) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(404);
      expect(res.text, url).not.toContain('prerendered-home');
    }
  });

  it('serves the app, unlisted, when the edition lookup fails', async () => {
    const failing = express();
    failing.use(pinoHttp({ logger }));
    failing.use(
      webAppRouter(dist, {
        publicOrigin: 'https://flameops.app',
        findPublishedEdition: () => Promise.reject(new Error('database unavailable')),
      }),
    );
    const res = await request(failing).get(
      '/methodology/editions/019a8f00-0000-7000-8000-000000000001',
    );
    expect(res.status).toBe(200);
    expect(res.headers['x-robots-tag']).toBe('noindex');
    expect(res.text).toContain('<div id="root"');
    expect(res.text).not.toContain('rel="canonical"');
  });

  it('gives an edition one canonical address, in lower case', async () => {
    const id = '019a8f00-0000-7000-8000-00000000abcd';
    const router = express();
    router.use(pinoHttp({ logger }));
    router.use(
      webAppRouter(dist, {
        publicOrigin: 'https://flameops.app',
        findPublishedEdition: (asked) =>
          Promise.resolve(
            asked.toLowerCase() === id ? { id, title: 'T', edition: 1, summary: 'S' } : null,
          ),
      }),
    );
    const res = await request(router).get(`/methodology/editions/${id.toUpperCase()}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain(
      `<link rel="canonical" href="https://flameops.app/methodology/editions/${id}" />`,
    );
  });
});

describe('product pages (SEO PR C1)', () => {
  const ORIGIN = 'https://flameops.app';
  const canonical = makeApp({
    webAppDir: dist,
    config: { ...testConfig, webOrigin: ORIGIN, publicOrigin: ORIGIN, trustProxy: 1 },
  });
  const get = (url: string) =>
    request(canonical)
      .get(url)
      .set('X-Forwarded-Host', 'flameops.app')
      .set('X-Forwarded-Proto', 'https');

  it.each(PRODUCT_PAGES.map((page) => [page.path, page] as const))(
    '%s has its own head, canonical address and breadcrumb',
    async (url, page) => {
      const res = await get(url);
      expect(res.status).toBe(200);
      expect(res.headers['x-robots-tag']).toBeUndefined();
      const meta = SITE_PAGE_META[page.meta];
      expect(res.text).toContain(`<title>${meta.title}</title>`);
      expect(res.text).toContain(`<link rel="canonical" href="${ORIGIN}${url}" />`);
      const crumbs = [...res.text.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1] ?? '') as { '@type': string; itemListElement?: unknown })
        .find((item) => item['@type'] === 'BreadcrumbList');
      expect(crumbs?.itemListElement).toEqual([
        { '@type': 'ListItem', position: 1, name: 'Flame', item: `${ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: page.name, item: `${ORIGIN}${url}` },
      ]);
    },
  );

  it('sends a pre-rendered product page with its HTML in #root', async () => {
    const res = await request(app).get('/how-it-works').set('Accept-Encoding', 'gzip');
    expect(res.headers['content-encoding']).toBe('gzip');
    expect(res.text).toContain('<div id="root" data-prerendered><main id="prerendered-how">');
    expect(res.text).not.toContain('prerendered-home');
  });

  it('sends a product page without a pre-rendered build as the app', async () => {
    const res = await request(app).get('/nuprc-reporting');
    expect(res.status).toBe(200);
    expect(res.text).toContain(SHELL);
    expect(res.text).not.toContain('data-prerendered');
  });

  it('answers a product path with anything after it with 404', async () => {
    for (const url of ['/how-it-works/x', '/gas-flaring-emissions.html', '/NUPRC-REPORTING']) {
      expect((await request(app).get(url)).status, url).toBe(404);
    }
  });

  it('refuses a manifest that names a file outside dist/prerendered', () => {
    const bad = mkdtempSync(path.join(tmpdir(), 'flame-web-bad-'));
    try {
      writeFileSync(path.join(bad, 'index.html'), readFileSync(path.join(dist, 'index.html')));
      mkdirSync(path.join(bad, 'prerendered'));
      writeFileSync(
        path.join(bad, 'prerendered', 'manifest.json'),
        JSON.stringify([{ path: '/', body: '../index.html', head: 'landing.head.html' }]),
      );
      expect(() =>
        webAppRouter(bad, {
          publicOrigin: null,
          findPublishedEdition: () => Promise.resolve(null),
        }),
      ).toThrow(/manifest/);
    } finally {
      rmSync(bad, { recursive: true, force: true });
    }
  });
});

describe('contact and draft pages (SEO PR C2)', () => {
  const ORIGIN = 'https://flameops.app';
  const canonical = makeApp({
    webAppDir: dist,
    config: { ...testConfig, webOrigin: ORIGIN, publicOrigin: ORIGIN, trustProxy: 1 },
  });
  const get = (url: string) =>
    request(canonical)
      .get(url)
      .set('X-Forwarded-Host', 'flameops.app')
      .set('X-Forwarded-Proto', 'https');

  it('lists /contact with its own head and canonical address', async () => {
    const res = await get('/contact');
    expect(res.status).toBe(200);
    expect(res.headers['x-robots-tag']).toBeUndefined();
    expect(res.text).toContain(`<title>${SITE_PAGE_META.contact.title}</title>`);
    expect(res.text).toContain(`<link rel="canonical" href="${ORIGIN}/contact" />`);
  });

  it.each([
    ['/about', SITE_PAGE_META.about.title],
    ['/privacy', SITE_PAGE_META.privacy.title],
    ['/terms', SITE_PAGE_META.terms.title],
  ])('keeps the draft %s out of search results, with its own title', async (url, title) => {
    const res = await get(url);
    expect(res.status).toBe(200);
    expect(res.headers['x-robots-tag']).toBe('noindex');
    expect(res.text).toContain(`<title>${title}</title>`);
    expect(res.text).not.toContain('rel="canonical"');
  });
});

describe('analytics (SEO PR D)', () => {
  const KEY = 'phc_abcdefghijklmnopqrstuvwxyz0123';
  const withKey = makeApp({ webAppDir: dist, config: { ...testConfig, posthogKey: KEY } });

  it('gives every page the project key and lets the page reach PostHog EU only', async () => {
    for (const url of ['/', '/contact', '/login']) {
      const res = await request(withKey).get(url);
      expect(res.text, url).toContain(`<meta name="${ANALYTICS_META_NAME}" content="${KEY}" />`);
      const csp = res.headers['content-security-policy'] ?? '';
      expect(csp).toMatch(/connect-src 'self' https:\/\/eu\.i\.posthog\.com(;|$)/);
      // No PostHog scripts: the library is bundled, and loads nothing from elsewhere.
      expect(csp).not.toMatch(/script-src[^;]*posthog/);
    }
  });

  it('is off without a key: no meta, and the page may connect only to its own origin', async () => {
    const res = await request(app).get('/');
    expect(res.text).not.toContain(ANALYTICS_META_NAME);
    expect(res.headers['content-security-policy']).toMatch(/connect-src 'self'(;|$)/);
  });

  it('leaves out a key that is not a project key', async () => {
    const router = express();
    router.use(pinoHttp({ logger }));
    router.use(
      webAppRouter(dist, {
        publicOrigin: null,
        analyticsKey: 'phc_x" onload="alert(1)',
        findPublishedEdition: () => Promise.resolve(null),
      }),
    );
    const res = await request(router).get('/');
    expect(res.text).not.toContain(ANALYTICS_META_NAME);
    expect(res.text).not.toContain('onload');
  });
});
