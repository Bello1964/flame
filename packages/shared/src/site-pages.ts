/**
 * How the server treats each web-app path (SEO): listed in search results, reachable but
 * unlisted, part of the signed-in app, or unknown (answered with 404). Shared so the web
 * app's tests can check every route in apps/web/src/app/router.tsx against it.
 */

/** Public pages search engines may list. */
const PUBLIC_PAGES: readonly RegExp[] = [
  /^\/$/,
  /^\/methodology$/,
  /^\/methodology\/editions\/[^/]+$/,
  /^\/docs$/,
];

/** Public, but no use in search results: sign-in and one-time links. */
const UNLISTED_PAGES: readonly RegExp[] = [
  /^\/login$/,
  /^\/forgot-password$/,
  /^\/invite\/[^/]+$/,
  /^\/reset-password\/[^/]+$/,
];

/**
 * The signed-in application: the landing redirect, organisation pages, platform
 * administration and the account page. The app's own not-found page handles unknown
 * paths inside an organisation.
 */
const SIGNED_IN_APP: readonly RegExp[] = [
  /^\/app$/,
  /^\/o\/[^/]+(\/.*)?$/,
  /^\/admin\/methodology(\/[^/]+)?$/,
  /^\/admin\/organisations$/,
  /^\/admin\/platform-admins$/,
  /^\/account$/,
];

export type SitePageKind = 'public' | 'unlisted' | 'app' | 'unknown';

export function classifySitePage(pathname: string): SitePageKind {
  if (PUBLIC_PAGES.some((p) => p.test(pathname))) return 'public';
  if (UNLISTED_PAGES.some((p) => p.test(pathname))) return 'unlisted';
  if (SIGNED_IN_APP.some((p) => p.test(pathname))) return 'app';
  return 'unknown';
}

/** The product's name as search results and link previews show it. */
export const SITE_NAME = 'Flame';

export interface SitePageMeta {
  title: string;
  /** Shown under the title in search results and link previews; facts only. */
  description: string;
}

/**
 * Titles and descriptions of the public pages, used by the server (the HTML head) and by
 * the web app (the document title while browsing), so the two always agree.
 */
export const SITE_PAGE_META = {
  home: {
    title: 'Flame: gas-flaring and venting emissions accounting',
    description:
      'Flame records what each flare source burns or vents, standardises volumes to ISO 13443, calculates tCO2e from versioned, sourced factors, and keeps an append-only audit trail. Built for oil and gas operators in Nigeria and West Africa.',
  },
  methodology: {
    title: 'Calculation methodology · Flame',
    description:
      'Flame’s published calculation methodology: every formula, emission factor, global warming potential and unit conversion it uses, each with its source and edition.',
  },
  docs: {
    title: 'API reference · Flame',
    description:
      'The Flame REST API, described in OpenAPI 3.1: every endpoint, the permission it needs, and its request and response schemas.',
  },
  login: {
    title: 'Sign in · Flame',
    description: 'Sign in to Flame.',
  },
  notFound: {
    title: 'Page not found · Flame',
    description: 'This page does not exist.',
  },
} as const satisfies Record<string, SitePageMeta>;

/** The head of one published methodology edition's page. */
export function methodologyEditionMeta(edition: {
  title: string;
  edition: number;
  summary: string;
}): SitePageMeta {
  return {
    title: `${edition.title}, edition ${String(edition.edition)} · Flame`,
    description: edition.summary,
  };
}
