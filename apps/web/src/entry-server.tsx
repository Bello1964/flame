import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StaticRouter } from 'react-router';
import { Toaster } from './components/ui/sonner';
import { LandingPage } from './pages/landing-page';

/**
 * Server build entry (vite build --ssr), used only at build time by scripts/prerender.js.
 *
 * Renders the homepage to HTML so search engines, link previews and slow connections get
 * the page itself instead of a loading screen; the browser then hydrates it (main.tsx).
 * The tree matches main.tsx's for "/" element for element (providers and routers add no
 * markup), and the session is "pending" in both: on the server nothing is fetched, and in
 * the browser hydration starts before the session check can answer.
 */
export function renderLandingPage(): string {
  const queryClient = new QueryClient();
  return renderToString(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <StaticRouter location="/">
          <LandingPage />
        </StaticRouter>
        <Toaster />
      </QueryClientProvider>
    </StrictMode>,
  );
}
