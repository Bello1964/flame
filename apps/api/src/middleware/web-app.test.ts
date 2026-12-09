import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeApp } from '../test/context.js';

const dist = mkdtempSync(path.join(tmpdir(), 'flame-web-'));
mkdirSync(path.join(dist, 'assets'));
writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>Flame</title>');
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
      expect(res.text).toContain('<title>Flame</title>');
    }
  });

  it('lets search engines list public pages and keeps the rest out', async () => {
    for (const url of ['/', '/methodology', '/methodology/editions/abc', '/docs']) {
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
      expect(res.text).toContain('<title>Flame</title>');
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
    expect(res.text).not.toContain('<title>Flame</title>');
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
