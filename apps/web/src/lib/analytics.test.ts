import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRouter } from 'react-router';
import type { CaptureResult } from 'posthog-js';
import { ANALYTICS_META_NAME } from '@flame/shared';
import {
  OPT_OUT_STORAGE_KEY,
  analyticsRefusal,
  setAnalyticsOptOut,
  stripEvent,
  trackPublicPageviews,
  type AnalyticsClient,
} from './analytics';

const KEY = 'phc_abcdefghijklmnopqrstuvwxyz0123';

function setKey(content: string | null) {
  document.head.querySelector(`meta[name="${ANALYTICS_META_NAME}"]`)?.remove();
  if (content === null) return;
  const meta = document.createElement('meta');
  meta.name = ANALYTICS_META_NAME;
  meta.content = content;
  document.head.append(meta);
}

function setup(initial = '/') {
  const router = createMemoryRouter([{ path: '*', element: null }], {
    initialEntries: [initial],
  });
  const views: string[] = [];
  const client: AnalyticsClient = {
    capture: (event, properties) => {
      expect(event).toBe('$pageview');
      views.push(String(properties['$current_url']));
    },
  };
  const load = vi.fn((key: string) => {
    expect(key).toBe(KEY);
    return Promise.resolve(client);
  });
  const stop = trackPublicPageviews(router, load);
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  return { router, views, load, stop, settle };
}

const origin = window.location.origin;

beforeEach(() => {
  setKey(KEY);
  window.localStorage.clear();
});

afterEach(() => {
  setKey(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('public page views', () => {
  it('counts the first page and each new public path, without query or hash', async () => {
    const { router, views, settle, stop } = setup('/');
    await router.navigate('/gas-flaring-emissions?utm_source=x#limits');
    await router.navigate('/gas-flaring-emissions?other=1'); // Same path: not a new view.
    await router.navigate('/contact');
    await settle();
    expect(views).toEqual([`${origin}/`, `${origin}/gas-flaring-emissions`, `${origin}/contact`]);
    stop();
  });

  it('never counts sign-in, one-time links or the signed-in app', async () => {
    const { router, views, load, settle, stop } = setup('/login');
    await router.navigate('/reset-password?token=secret');
    await router.navigate('/dashboard');
    await settle();
    expect(views).toEqual([]);
    expect(load).not.toHaveBeenCalled(); // The library is never even downloaded.
    stop();
  });

  it('is off without a project key, or with a malformed one', async () => {
    for (const key of [null, 'not-a-key', 'phc_short']) {
      setKey(key);
      const { views, load, settle, stop } = setup('/');
      await settle();
      expect(views).toEqual([]);
      expect(load).not.toHaveBeenCalled();
      stop();
    }
  });

  it('sends nothing under Global Privacy Control or Do Not Track', async () => {
    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(navigator) as Navigator, { globalPrivacyControl: true }),
    );
    expect(analyticsRefusal()).toBe('gpc');
    let run = setup('/');
    await run.settle();
    expect(run.views).toEqual([]);
    run.stop();

    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(navigator) as Navigator, {
        globalPrivacyControl: false,
        doNotTrack: '1',
      }),
    );
    expect(analyticsRefusal()).toBe('dnt');
    run = setup('/');
    await run.settle();
    expect(run.views).toEqual([]);
    run.stop();
  });

  it('stops counting once the visitor turns it off, and resumes when turned back on', async () => {
    const { router, views, settle, stop } = setup('/');
    expect(setAnalyticsOptOut(true)).toBe(true);
    expect(window.localStorage.getItem(OPT_OUT_STORAGE_KEY)).toBe('1');
    expect(analyticsRefusal()).toBe('opted-out');
    await router.navigate('/how-it-works');
    setAnalyticsOptOut(false);
    expect(window.localStorage.getItem(OPT_OUT_STORAGE_KEY)).toBeNull();
    await router.navigate('/nuprc-reporting');
    await settle();
    expect(views).toEqual([`${origin}/`, `${origin}/nuprc-reporting`]);
    stop();
  });

  it('keeps working when the library cannot be loaded', async () => {
    const router = createMemoryRouter([{ path: '*', element: null }]);
    const stop = trackPublicPageviews(router, () => Promise.reject(new Error('blocked')));
    await router.navigate('/contact');
    await new Promise((resolve) => setTimeout(resolve, 0));
    stop();
  });
});

describe('stripEvent', () => {
  it('removes query strings and fragments, and cuts other sites to their origin', () => {
    const event = {
      event: '$pageview',
      properties: {
        $current_url: 'https://flameops.app/contact?email=ada@example.com#x',
        $session_entry_url: 'https://flameops.app/?utm_source=mail&id=42',
        $referrer: 'https://www.google.com/search?q=flaring+delta+energy',
        $session_entry_referrer: 'https://news.example/story/123?ref=abc',
        $referring_domain: 'www.google.com',
        $initial_current_url: 'https://flameops.app/?token=1',
        $initial_referrer: 'https://x.example/path',
        $pathname: '/contact',
      },
    } as unknown as CaptureResult;
    expect(stripEvent(event)?.properties).toEqual({
      $current_url: 'https://flameops.app/contact',
      $session_entry_url: 'https://flameops.app/',
      $referrer: 'https://www.google.com',
      $session_entry_referrer: 'https://news.example',
      $referring_domain: 'www.google.com',
      $pathname: '/contact',
    });
  });

  it('leaves non-URL values alone', () => {
    const event = {
      event: '$pageview',
      properties: { $referrer: '$direct', $current_url: 42 },
    } as unknown as CaptureResult;
    expect(stripEvent(event)?.properties).toEqual({ $referrer: '$direct', $current_url: 42 });
    expect(stripEvent(null)).toBeNull();
  });
});
