/**
 * Build step after `vite build` and `vite build --ssr`: renders the pre-rendered pages
 * with the server bundle and writes their HTML to dist/prerendered/, listed in
 * manifest.json. The API puts that HTML inside #root when it serves the page
 * (apps/api/src/middleware/web-app.ts).
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';

const web = new URL('../', import.meta.url);
const ssrBundle = new URL('dist-ssr/entry-server.js', web);
const outDir = new URL('dist/prerendered/', web);

const { PRERENDERED_PAGES, renderPage } = await import(ssrBundle.href);
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
const manifest = [];
for (const { path, file } of PRERENDERED_PAGES) {
  const rendered = renderPage(path);
  // React puts resource hints it hoists (the hero image preload) before the page's own
  // markup. They belong in <head>: split them off, so #root holds only what hydrates.
  const hints = /^(?:<link [^>]*\/>)*/.exec(rendered)?.[0] ?? '';
  const body = rendered.slice(hints.length);
  if (!body.includes('<h1') || body.includes('<link ')) {
    throw new Error(`Unexpected pre-rendered page ${path}; refusing to write it`);
  }
  await writeFile(new URL(`${file}.html`, outDir), body);
  await writeFile(new URL(`${file}.head.html`, outDir), hints);
  manifest.push({ path, body: `${file}.html`, head: `${file}.head.html` });
  process.stdout.write(`Pre-rendered ${path} (${String(body.length)} characters)\n`);
}
await writeFile(new URL('manifest.json', outDir), `${JSON.stringify(manifest, null, 2)}\n`);
// The server bundle is only needed for this step.
await rm(new URL('dist-ssr/', web), { recursive: true, force: true });
