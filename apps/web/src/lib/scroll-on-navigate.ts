import { NavigationType, type createBrowserRouter } from 'react-router';

/** The parts of the data router this needs (createBrowserRouter's and createMemoryRouter's). */
type ScrollRouter = Pick<ReturnType<typeof createBrowserRouter>, 'state' | 'subscribe'>;

/**
 * Scroll position across client-side navigation, for every route:
 * - A new page (a different path, pushed or replaced) starts at its top, or at the
 *   element its #hash names. The reset happens as soon as the router commits the
 *   navigation, before the new page renders, so its below-the-fold Reveal content
 *   measures itself against the top of the page (features/landing/reveal.tsx).
 * - Back and forward return to where that entry was left.
 * - A change of query string or hash on the same path (tabs, filters) does not move the
 *   page, apart from scrolling to a newly named #hash.
 * Returns the unsubscribe function.
 */
export function scrollOnNavigate(router: ScrollRouter): () => void {
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  const positions = new Map<string, number>();
  let current = router.state.location;

  const afterRender = (run: () => void) => {
    // Two frames: React commits the new page, then the browser lays it out.
    requestAnimationFrame(() => requestAnimationFrame(run));
  };
  const scrollToHash = (hash: string) => {
    const id = decodeURIComponent(hash.slice(1));
    afterRender(() => {
      document.getElementById(id)?.scrollIntoView();
    });
  };

  return router.subscribe((state) => {
    const next = state.location;
    if (next.key === current.key) return;
    positions.set(current.key, window.scrollY);
    const samePath = next.pathname === current.pathname;
    current = next;

    if (state.historyAction === NavigationType.Pop) {
      const saved = positions.get(next.key);
      if (saved !== undefined) {
        afterRender(() => {
          window.scrollTo(0, saved);
        });
      } else if (next.hash) scrollToHash(next.hash);
      return;
    }
    if (next.hash) {
      scrollToHash(next.hash);
      return;
    }
    if (!samePath) window.scrollTo(0, 0);
  });
}
