import { createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scrollOnNavigate } from './scroll-on-navigate';

const routes = ['/', '/a', '/b'].map((path) => ({ path, element: null }));

describe('scroll position across navigation', () => {
  let scrollTo: ReturnType<typeof vi.spyOn>;
  let stop: () => void;
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    // Frames run at once, so the "after render" scrolls happen synchronously here.
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => {
      run(0);
      return 0;
    });
    scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    router = createMemoryRouter(routes, { initialEntries: ['/'] });
    stop = scrollOnNavigate(router);
  });

  afterEach(() => {
    stop();
    router.dispose();
    vi.restoreAllMocks();
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  const scrolledTo = (y: number) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
  };

  it('starts a new page at its top', async () => {
    scrolledTo(900);
    await router.navigate('/a');
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it('returns to where a page was left on back', async () => {
    scrolledTo(900);
    await router.navigate('/a');
    scrolledTo(300);
    await router.navigate(-1);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 900);
    await router.navigate(1);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 300);
  });

  it('leaves the position alone when only the query string changes', async () => {
    await router.navigate('/a');
    scrollTo.mockClear();
    await router.navigate('/a?tab=assets');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('scrolls to the element a #hash names', async () => {
    const target = document.createElement('section');
    target.id = 'roles';
    const scrollIntoView = vi.fn();
    target.scrollIntoView = scrollIntoView;
    document.body.appendChild(target);
    try {
      await router.navigate('/b#roles');
      expect(scrollIntoView).toHaveBeenCalled();
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      target.remove();
    }
  });
});
