import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { router } from './app/router';
import { createQueryClient } from './lib/query-client';
import { Toaster } from './components/ui/sonner';
import { prefetchSession } from './features/auth/session';
import { scrollOnNavigate } from './lib/scroll-on-navigate';
import { trackPublicPageviews } from './lib/analytics';
// FLAME typefaces, self-hosted (each subset downloads only when a page uses it, e.g. latin-ext for ₦): Plex Sans for the interface, Plex Mono for
// values and identifiers, Instrument Serif for editorial display type.
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import './index.css';

const queryClient = createQueryClient();
prefetchSession(queryClient);
scrollOnNavigate(router);
trackPublicPageviews(router);

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

const app = (
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
  </StrictMode>
);

// Pre-rendered pages (the API marks them) are hydrated: React takes over the HTML that is
// already on screen instead of drawing the page again (src/entry-server.tsx).
if (rootElement.hasAttribute('data-prerendered')) hydrateRoot(rootElement, app);
else createRoot(rootElement).render(app);
