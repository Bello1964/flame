import { describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  approvedMethodology,
  createUser,
  makeApp,
  resetDatabase,
  seedMethodology,
  testConfig,
} from '../test/context.js';
import { classifyPage } from './seo.js';

const PUBLIC_ORIGIN = 'https://flameops.app';
const canonical = makeApp({
  config: { ...testConfig, webOrigin: PUBLIC_ORIGIN, publicOrigin: PUBLIC_ORIGIN, trustProxy: 1 },
});

describe('one public address', () => {
  it('redirects other hosts and plain HTTP to the canonical origin, path and query kept', async () => {
    const cases: [string, string][] = [
      ['www.flameops.app', 'https'],
      ['flame-d349ce86ab09.herokuapp.com', 'https'],
      ['flameops.app', 'http'],
    ];
    for (const [host, proto] of cases) {
      const res = await request(canonical)
        .get('/methodology?x=1')
        .set('X-Forwarded-Host', host)
        .set('X-Forwarded-Proto', proto);
      expect(res.status, `${proto}://${host}`).toBe(301);
      expect(res.headers.location).toBe('https://flameops.app/methodology?x=1');
    }
  });

  it('serves the canonical origin itself without redirecting', async () => {
    const res = await request(canonical)
      .get('/robots.txt')
      .set('X-Forwarded-Host', 'flameops.app')
      .set('X-Forwarded-Proto', 'https');
    expect(res.status).toBe(200);
  });

  it('does not redirect state-changing requests (the CSRF check rejects other origins)', async () => {
    const res = await request(canonical)
      .post('/api/v1/auth/login')
      .set('X-Forwarded-Host', 'www.flameops.app')
      .set('X-Forwarded-Proto', 'https')
      .send({});
    expect(res.status).not.toBe(301);
  });

  it('redirects nothing when no public origin is configured', async () => {
    const res = await request(makeApp())
      .get('/robots.txt')
      .set('X-Forwarded-Host', 'other.example');
    expect(res.status).toBe(200);
  });
});

function onCanonical(path: string) {
  return request(canonical)
    .get(path)
    .set('X-Forwarded-Host', 'flameops.app')
    .set('X-Forwarded-Proto', 'https');
}

describe('robots.txt and sitemap.xml', () => {
  it('points crawlers at the sitemap and away from the API', async () => {
    const res = await onCanonical('/robots.txt');
    expect(res.headers['content-type']).toMatch(/text\/plain/);
    expect(res.text).toContain('Disallow: /api/');
    expect(res.text).toContain('Sitemap: https://flameops.app/sitemap.xml');
    expect(res.text).not.toMatch(/^Disallow: \/$/m);
  });

  it('asks crawlers to stay away from a copy with no public origin, and has no sitemap', async () => {
    const app = makeApp();
    const robots = await request(app).get('/robots.txt');
    expect(robots.text).toMatch(/^Disallow: \/$/m);
    expect(robots.text).not.toContain('Sitemap');
    expect((await request(app).get('/sitemap.xml')).status).toBe(404);
  });

  it('lists the public pages and published methodology editions, not drafts', async () => {
    await resetDatabase();
    const admin = await createUser('admin@example.com', { isPlatformAdmin: true });
    const approved = await approvedMethodology(admin.id);
    const res = await onCanonical('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/xml/);
    expect(res.text).toContain('<loc>https://flameops.app/</loc>');
    expect(res.text).toContain('<loc>https://flameops.app/methodology</loc>');
    expect(res.text).toContain('<loc>https://flameops.app/docs</loc>');
    expect(res.text).toMatch(
      new RegExp(
        `<loc>https://flameops.app/methodology/editions/${approved}</loc><lastmod>\\d{4}-\\d{2}-\\d{2}</lastmod>`,
      ),
    );
    expect(res.text).not.toContain('/login');

    await resetDatabase();
    const draft = await seedMethodology();
    expect((await onCanonical('/sitemap.xml')).text).not.toContain(draft);
  });

  it('marks API responses noindex', async () => {
    const res = await onCanonical('/api/v1/health');
    expect(res.headers['x-robots-tag']).toBe('noindex');
  });
});

describe('classifyPage', () => {
  it('sorts web-app paths into listed, unlisted, app and unknown', () => {
    expect(classifyPage('/')).toBe('public');
    expect(classifyPage('/methodology/editions/x')).toBe('public');
    expect(classifyPage('/login')).toBe('unlisted');
    expect(classifyPage('/reset-password/t')).toBe('unlisted');
    expect(classifyPage('/app')).toBe('app');
    expect(classifyPage('/app/o/1/reports')).toBe('app');
    expect(classifyPage('/apple')).toBe('unknown');
    expect(classifyPage('/invite/a/b')).toBe('unknown');
  });
});
