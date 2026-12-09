import { StrictMode } from 'react';
import { act } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderLandingPage } from '@/entry-server';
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
async function hydrateLanding(serverHtml: string, queryClient = createQueryClient()) {
  const container = document.createElement('div');
  container.innerHTML = serverHtml.replace(/^(?:<link [^>]*\/>)*/, '');
  document.body.appendChild(container);
  const errors: unknown[] = [];
  const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => {
    errors.push(args);
  });
  const router = createMemoryRouter(routes, { initialEntries: ['/'] });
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
    const html = renderLandingPage();
    expect(html).toContain('id="hero-heading"');
    expect(html).toContain('Every flare reading, accounted for');
    expect(html).not.toContain('Loading…');
    // Content revealed on scroll is in the HTML and visible without JavaScript.
    expect(html).not.toContain('data-visible="false"');
  });

  it('hydrates in the browser without a mismatch', async () => {
    // The session check is still running when the page hydrates, as in the browser.
    mockApi(on('GET', '/auth/session', () => PENDING));
    const { errors, container } = await hydrateLanding(renderLandingPage());
    expect(errors).toEqual([]);
    expect(container.querySelector('#hero-heading')?.textContent).toContain('Every flare reading');
  });

  it('hydrates without a mismatch when the session has already answered (signed in)', async () => {
    mockApi(on('GET', '/auth/session', () => ({ status: 200, body: { data: signedIn } })));
    const queryClient = createQueryClient();
    queryClient.setQueryData(sessionQueryKey, signedIn);
    const { errors, container } = await hydrateLanding(renderLandingPage(), queryClient);
    expect(errors).toEqual([]);
    // After hydration the page switches to the signed-in actions.
    await vi.waitFor(() => {
      expect(container.textContent).toContain('Open Delta Energy');
    });
  });

  it('hydrates without a mismatch in a later year than the build', async () => {
    mockApi(on('GET', '/auth/session', () => PENDING));
    const html = renderLandingPage();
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
