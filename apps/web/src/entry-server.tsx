import { StrictMode, type ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StaticRouter } from 'react-router';
import { PRODUCT_PAGES } from '@flame/shared';
import { Toaster } from './components/ui/sonner';
import { LandingPage } from './pages/landing-page';
import { PRODUCT_PAGE_COMPONENTS } from './pages/product-pages';

/**
 * Server build entry (vite build --ssr), used only at build time by scripts/prerender.js.
 *
 * Renders the public pages to HTML so search engines, link previews and slow connections
 * get the page itself instead of a loading screen; the browser then hydrates it (main.tsx).
 * The tree matches main.tsx's for the same path element for element (providers and
 * routers add no markup), and the session is "pending" in both: on the server nothing is
 * fetched, and in the browser hydration starts before the session check can answer.
 */
export const PRERENDERED_PAGES: { path: string; file: string; Page: ComponentType }[] = [
  { path: '/', file: 'landing', Page: LandingPage },
  ...PRODUCT_PAGES.map((page) => ({
    path: page.path,
    file: page.path.slice(1),
    Page: PRODUCT_PAGE_COMPONENTS[page.path],
  })),
];

export function renderPage(path: string): string {
  const entry = PRERENDERED_PAGES.find((page) => page.path === path);
  if (!entry) throw new Error(`${path} is not pre-rendered`);
  const { Page } = entry;
  const queryClient = new QueryClient();
  return renderToString(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <StaticRouter location={path}>
          <Page />
        </StaticRouter>
        <Toaster />
      </QueryClientProvider>
    </StrictMode>,
  );
}
