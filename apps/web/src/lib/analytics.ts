import type { createBrowserRouter } from 'react-router';
import type { CaptureResult } from 'posthog-js';
import {
  ANALYTICS_META_NAME,
  POSTHOG_API_HOST,
  POSTHOG_KEY_PATTERN,
  classifySitePage,
} from '@flame/shared';

/**
 * Product analytics (ARCHITECTURAL_WORKFLOW.md §7.5): page views on the public pages only,
 * sent to PostHog's EU region in its cookieless mode. Nothing is stored in the browser for
 * it, there is no session recording and no click capture, and nothing is sent at all when
 * the browser signals Global Privacy Control or Do Not Track, or the visitor has turned
 * analytics off on the privacy page. Off entirely until the server gives the page a
 * project key (POSTHOG_KEY); the library is downloaded only once there is a view to send.
 */

/** The browser's record of a visitor's choice to turn analytics off (privacy notice §4). */
export const OPT_OUT_STORAGE_KEY = 'flame-analytics-off';

/** Why nothing is sent from this browser, or null when page views may be sent. */
export type AnalyticsRefusal = 'gpc' | 'dnt' | 'opted-out';

/** The project key the server put in the page, or null: analytics off. */
export function analyticsKey(): string | null {
  const content = document
    .querySelector(`meta[name="${ANALYTICS_META_NAME}"]`)
    ?.getAttribute('content');
  return content && POSTHOG_KEY_PATTERN.test(content) ? content : null;
}

function readOptOut(): boolean {
  try {
    return window.localStorage.getItem(OPT_OUT_STORAGE_KEY) === '1';
  } catch {
    return false; // Storage blocked: nothing was ever stored, so no choice was recorded.
  }
}

export function analyticsRefusal(): AnalyticsRefusal | null {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl === true) return 'gpc';
  if (nav.doNotTrack === '1' || nav.doNotTrack === 'yes') return 'dnt';
  if (readOptOut()) return 'opted-out';
  return null;
}

/** Records the visitor's choice. Returns false when the browser refuses to store it. */
export function setAnalyticsOptOut(off: boolean): boolean {
  try {
    if (off) window.localStorage.setItem(OPT_OUT_STORAGE_KEY, '1');
    else window.localStorage.removeItem(OPT_OUT_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** A URL without its query string or fragment, which could carry something personal. */
function bare(value: unknown, keep: 'path' | 'origin'): unknown {
  if (typeof value !== 'string') return value;
  try {
    const url = new URL(value);
    return keep === 'origin' ? url.origin : url.origin + url.pathname;
  } catch {
    return value; // e.g. '$direct'
  }
}

/**
 * Applied to every event before it leaves the browser: every address loses its query
 * string and fragment, and another site's address (where a visitor came from) is cut to
 * its origin, since its path may say more. First-touch properties are dropped.
 */
export function stripEvent(event: CaptureResult | null): CaptureResult | null {
  if (!event) return null;
  const kept: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(event.properties)) {
    if (name.startsWith('$initial_')) continue;
    if (name.endsWith('referrer')) kept[name] = bare(value, 'origin');
    else if (name.endsWith('_url')) kept[name] = bare(value, 'path');
    else kept[name] = value;
  }
  event.properties = kept;
  return event;
}

export interface AnalyticsClient {
  capture: (event: string, properties: Record<string, unknown>) => void;
}

let client: Promise<AnalyticsClient> | null = null;

/** Downloads and starts PostHog once, with every optional collection switched off. */
function loadPostHog(key: string): Promise<AnalyticsClient> {
  // The slim build: the core alone, without the extensions every option below turns off.
  client ??= import('posthog-js/dist/module.slim').then(({ default: posthog }) => {
    posthog.init(key, {
      api_host: POSTHOG_API_HOST,
      cookieless_mode: 'always',
      persistence: 'memory',
      respect_dnt: true,
      person_profiles: 'never',
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_dead_clicks: false,
      capture_heatmaps: false,
      capture_performance: false,
      capture_exceptions: false,
      rageclick: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_web_experiments: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
      mask_personal_data_properties: true,
      before_send: stripEvent,
    });
    return {
      capture: (event, properties) => {
        posthog.capture(event, properties);
      },
    };
  });
  return client;
}

/** The parts of the data router this needs (createBrowserRouter's and createMemoryRouter's). */
type AnalyticsRouter = Pick<ReturnType<typeof createBrowserRouter>, 'state' | 'subscribe'>;

/**
 * Sends a page view for the first page and each new public page after it (a change of
 * path; not of query string or hash). Sign-in, one-time links and the signed-in app are
 * never counted. Returns the unsubscribe function.
 */
export function trackPublicPageviews(
  router: AnalyticsRouter,
  load: (key: string) => Promise<AnalyticsClient> = loadPostHog,
): () => void {
  const key = analyticsKey();
  if (!key) return () => undefined;
  let last: string | null = null;
  const view = (pathname: string) => {
    if (pathname === last) return;
    last = pathname;
    if (classifySitePage(pathname) !== 'public' || analyticsRefusal()) return;
    void load(key)
      .then((posthog) => {
        posthog.capture('$pageview', { $current_url: window.location.origin + pathname });
      })
      .catch(() => undefined); // Blocked or offline: the page works the same without it.
  };
  view(router.state.location.pathname);
  return router.subscribe((state) => {
    view(state.location.pathname);
  });
}
