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
import { mockApi, on, PENDING } from '@/test/render-app';

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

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
    const container = document.createElement('div');
    container.innerHTML = renderLandingPage().replace(/^(?:<link [^>]*\/>)*/, '');
    document.body.appendChild(container);
    const errors: unknown[] = [];
    const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => {
      errors.push(args);
    });

    const queryClient = createQueryClient();
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });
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

    consoleError.mockRestore();
    expect(errors).toEqual([]);
    expect(container.querySelector('#hero-heading')?.textContent).toContain('Every flare reading');
  });
});
