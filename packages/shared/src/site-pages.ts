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
