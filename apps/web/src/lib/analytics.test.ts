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
    const load = vi.fn(() => Promise.reject(new Error('blocked')));
    const stop = trackPublicPageviews(router, load);
    await router.navigate('/contact');
    await router.navigate('/how-it-works');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(load).toHaveBeenCalledTimes(3); // '/', then each new page: no unhandled error.
    stop();
  });

  it('does not count the draft legal pages or unknown addresses', async () => {
    const { router, views, settle, stop } = setup('/privacy');
    await router.navigate('/terms');
    await router.navigate('/about');
    await router.navigate('/no-such-page');
    await settle();
    expect(views).toEqual([]);
    stop();
  });
});

const pageview = (properties: Record<string, unknown>, event = '$pageview') =>
  ({ event, properties }) as unknown as CaptureResult;

describe('stripEvent', () => {
  it('keeps only listed properties, without queries, fragments or other sites’ paths', () => {
    const stripped = stripEvent(
      pageview({
        $current_url: 'https://flameops.app/contact?email=ada@example.com#x',
        $pathname: '/contact',
        $host: 'flameops.app',
        $session_entry_url: 'https://flameops.app/?utm_source=mail&id=42',
        $session_entry_pathname: '/',
        $referrer: 'https://www.google.com/search?q=flaring+delta+energy',
        $session_entry_referrer: 'https://news.example/story/123?ref=abc',
        $referring_domain: 'www.google.com',
        $browser: 'Firefox',
        $timezone: 'Africa/Lagos',
        // Never sent: campaign and click parameters, search terms, first touch,
        // the full user-agent string and the page title.
        utm_source: 'newsletter',
        gclid: '<masked>',
        ph_keyword: 'flaring delta energy',
        $search_engine: 'google',
        $session_entry_utm_source: 'newsletter',
        $initial_current_url: 'https://flameops.app/?token=1',
        $raw_user_agent: 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0',
        title: 'Sign in · Flame',
      }),
    );
    expect(stripped?.properties).toEqual({
      $current_url: 'https://flameops.app/contact',
      $pathname: '/contact',
      $host: 'flameops.app',
      $session_entry_url: 'https://flameops.app/',
      $session_entry_pathname: '/',
      $referrer: 'https://www.google.com',
      $session_entry_referrer: 'https://news.example',
      $referring_domain: 'www.google.com',
      $browser: 'Firefox',
      $timezone: 'Africa/Lagos',
    });
  });

  it('takes the path from the page view, not from where the browser is when it is sent', () => {
    // The library arrived after the visitor had moved on to sign in.
    const stripped = stripEvent(
      pageview({ $current_url: 'https://flameops.app/', $pathname: '/login', title: 'Sign in' }),
    );
    expect(stripped?.properties).toEqual({ $current_url: 'https://flameops.app/', $pathname: '/' });
  });

  it('drops anything but a page view of a public page', () => {
    for (const url of [
      'https://flameops.app/login',
      'https://flameops.app/reset-password/abc123',
      'https://flameops.app/admin/enquiries',
      'https://flameops.app/privacy',
      'not a url',
    ]) {
      expect(stripEvent(pageview({ $current_url: url })), url).toBeNull();
    }
    expect(
      stripEvent(pageview({ $current_url: 'https://flameops.app/' }, '$autocapture')),
    ).toBeNull();
    expect(stripEvent(pageview({}))).toBeNull();
    expect(stripEvent(null)).toBeNull();
  });

  it('leaves a direct visit’s referrer as it is', () => {
    const stripped = stripEvent(
      pageview({ $current_url: 'https://flameops.app/', $referrer: '$direct' }),
    );
    expect(stripped?.properties['$referrer']).toBe('$direct');
  });
});
