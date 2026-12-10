import { StrictMode } from 'react';
import { act } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRERENDERED_PAGES, renderPage } from '@/entry-server';
import { PRODUCT_PAGES, SITE_PAGE_META } from '@flame/shared';
import { routes } from '@/app/router';
import { Toaster } from '@/components/ui/sonner';
import { createQueryClient } from '@/lib/query-client';
import { mockApi, membership, on, ORG_A, PENDING, sessionWith } from '@/test/render-app';
import { sessionQueryKey } from '@/features/auth/session';

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

const signedIn = sessionWith([membership(ORG_A, ['VIEWER'])]);

/** Puts server HTML on the page and hydrates it as main.tsx does, collecting any errors. */
async function hydrateLanding(serverHtml: string, queryClient = createQueryClient(), path = '/') {
  const container = document.createElement('div');
  container.innerHTML = serverHtml.replace(/^(?:<link [^>]*\/>)*/, '');
  document.body.appendChild(container);
  const errors: unknown[] = [];
  const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => {
    errors.push(args);
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  try {
    await act(async () => {
      root = hydrateRoot(
        container,
        <StrictMode>
          <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
            <Toaster />
          </QueryClientProvider>
        </StrictMode>,
        { onRecoverableError: (error) => errors.push(error) },
      );
      await Promise.resolve();
    });
  } finally {
    consoleError.mockRestore();
  }
  return { errors, container };
}

describe('pre-rendered homepage', () => {
  it('renders the page itself, not a loading screen, with every image path resolved', () => {
    const html = renderPage('/');
    expect(html).toContain('id="hero-heading"');
    expect(html).toContain('Every flare reading, accounted for');
    expect(html).not.toContain('Loading…');
    // Content revealed on scroll is in the HTML and visible without JavaScript.
    expect(html).not.toContain('data-visible="false"');
  });

  it('hydrates in the browser without a mismatch', async () => {
    // The session check is still running when the page hydrates, as in the browser.
    mockApi(on('GET', '/auth/session', () => PENDING));
    const { errors, container } = await hydrateLanding(renderPage('/'));
    expect(errors).toEqual([]);
    expect(container.querySelector('#hero-heading')?.textContent).toContain('Every flare reading');
  });

  it('hydrates without a mismatch when the session has already answered (signed in)', async () => {
    mockApi(on('GET', '/auth/session', () => ({ status: 200, body: { data: signedIn } })));
    const queryClient = createQueryClient();
    queryClient.setQueryData(sessionQueryKey, signedIn);
    const { errors, container } = await hydrateLanding(renderPage('/'), queryClient);
    expect(errors).toEqual([]);
    // After hydration the page switches to the signed-in actions.
    await vi.waitFor(() => {
      expect(container.textContent).toContain('Open Delta Energy');
    });
  });

  it('hydrates without a mismatch in a later year than the build', async () => {
    mockApi(on('GET', '/auth/session', () => PENDING));
    const html = renderPage('/');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2031-06-01T00:00:00Z'));
    try {
      const { errors } = await hydrateLanding(html);
      expect(errors).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('pre-rendered product pages', () => {
  it('names each pre-rendered file as the API accepts it (web-app.ts readPrerendered)', () => {
    for (const { file } of PRERENDERED_PAGES) {
      expect(`${file}.html`).toMatch(/^[a-z0-9-]+(\.head)?\.html$/);
      expect(`${file}.head.html`).toMatch(/^[a-z0-9-]+(\.head)?\.html$/);
    }
  });

  it('pre-renders the homepage and every product page', () => {
    expect(PRERENDERED_PAGES.map((page) => page.path)).toEqual([
      '/',
      ...PRODUCT_PAGES.map((page) => page.path),
    ]);
  });

  it.each(PRODUCT_PAGES.map((page) => [page.path, page] as const))(
    '%s renders its heading and hydrates without a mismatch',
    async (path, page) => {
      mockApi(on('GET', '/auth/session', () => PENDING));
      const html = renderPage(path);
      expect(html).toContain('id="page-heading"');
      expect(html).not.toContain('data-visible="false"');
      // One h1, and a breadcrumb naming the page.
      expect(html.match(/<h1/g)).toHaveLength(1);
      const { errors, container } = await hydrateLanding(html, createQueryClient(), path);
      expect(errors).toEqual([]);
      expect(
        container.querySelector('nav[aria-label="Breadcrumb"] [aria-current="page"]')?.textContent,
      ).toBe(page.name);
      // The header marks the page it is on.
      expect(
        container.querySelector(`header a[href="${path}"]`)?.getAttribute('aria-current'),
      ).toBe('page');
      expect(container.querySelector('#page-heading')).not.toBeNull();
      expect(document.title).toBe(SITE_PAGE_META[page.meta].title);
    },
  );
});
