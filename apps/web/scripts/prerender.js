/**
 * Build step after `vite build` and `vite build --ssr`: renders the pre-rendered pages
 * with the server bundle and writes their HTML to dist/prerendered/. The API puts that
 * HTML inside #root when it serves the page (apps/api/src/middleware/web-app.ts).
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';

const web = new URL('../', import.meta.url);
const ssrBundle = new URL('dist-ssr/entry-server.js', web);
const outDir = new URL('dist/prerendered/', web);

const { renderLandingPage } = await import(ssrBundle.href);
const rendered = renderLandingPage();
// React puts resource hints it hoists (the hero image preload) before the page's own
// markup. They belong in <head>: split them off, so #root holds only what hydrates.
const hints = /^(?:<link [^>]*\/>)*/.exec(rendered)?.[0] ?? '';
const body = rendered.slice(hints.length);
if (!body.includes('id="hero-heading"') || body.includes('<link ')) {
  throw new Error('Unexpected pre-rendered homepage; refusing to write it');
}
await mkdir(outDir, { recursive: true });
await writeFile(new URL('landing.html', outDir), body);
await writeFile(new URL('landing.head.html', outDir), hints);
// The server bundle is only needed for this step.
await rm(new URL('dist-ssr/', web), { recursive: true, force: true });
process.stdout.write(`Pre-rendered / (${String(body.length)} characters)\n`);
