/**
 * How the server treats each web-app path (SEO): listed in search results, reachable but
 * unlisted, part of the signed-in app, or unknown (answered with 404). Shared so the web
 * app's tests can check every route in apps/web/src/app/router.tsx against it.
 */

/**
 * The product pages (SEO PR C1): fixed paths, each with its head (SITE_PAGE_META), its
 * name in breadcrumbs, and built to HTML at build time (apps/web/scripts/prerender.js).
 */
export const PRODUCT_PAGES = [
  { path: '/gas-flaring-emissions', meta: 'gasFlaring', name: 'Gas-flaring emissions' },
  { path: '/gas-venting-emissions', meta: 'gasVenting', name: 'Gas-venting emissions' },
  { path: '/nuprc-reporting', meta: 'nuprcReporting', name: 'NUPRC reporting' },
  { path: '/how-it-works', meta: 'howItWorks', name: 'How it works' },
] as const satisfies readonly { path: string; meta: string; name: string }[];

export type ProductPage = (typeof PRODUCT_PAGES)[number];

/** A product page's entry, by its path. */
export function productPage<P extends ProductPage['path']>(path: P): ProductPage & { path: P } {
  const page = PRODUCT_PAGES.find((p): p is ProductPage & { path: P } => p.path === path);
  if (!page) throw new Error(`Unknown product page ${path}`);
  return page;
}

/** The contact form: public and listed. */
export const CONTACT_PATH = '/contact';

/**
 * Draft About, Privacy and Terms pages: public but unlisted (noindex, not in the sitemap)
 * until the product owner approves their final text.
 */
export const DRAFT_PAGES = [
  { path: '/about', meta: 'about' },
  { path: '/privacy', meta: 'privacy' },
  { path: '/terms', meta: 'terms' },
] as const satisfies readonly { path: string; meta: string }[];

/** Public pages search engines may list. */
const PUBLIC_PAGES: readonly RegExp[] = [
  /^\/$/,
  /^\/contact$/,
  /^\/methodology$/,
  /^\/methodology\/editions\/[^/]+$/,
  /^\/docs$/,
];

/** Public, but no use in search results: sign-in and one-time links. */
const UNLISTED_PAGES: readonly RegExp[] = [
  /^\/login$/,
  /^\/(about|privacy|terms)$/,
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
  /^\/admin\/enquiries(\/[^/]+)?$/,
  /^\/account$/,
];

export type SitePageKind = 'public' | 'unlisted' | 'app' | 'unknown';

export function classifySitePage(pathname: string): SitePageKind {
  if (PRODUCT_PAGES.some((page) => page.path === pathname)) return 'public';
  if (PUBLIC_PAGES.some((p) => p.test(pathname))) return 'public';
  if (UNLISTED_PAGES.some((p) => p.test(pathname))) return 'unlisted';
  if (SIGNED_IN_APP.some((p) => p.test(pathname))) return 'app';
  return 'unknown';
}

/** The product's name as search results and link previews show it. */
export const SITE_NAME = 'Flame';

export interface SitePageMeta {
  title: string;
  /** Shown under the title in search results and link previews; facts only, ≤ 160 characters. */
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
      'Flaring and venting emissions accounting for operators in Nigeria and West Africa: ISO 13443 volumes, sourced factors, tCO2e and an append-only audit trail.',
  },
  methodology: {
    title: 'Calculation methodology · Flame',
    description:
      'Every formula, emission factor, global warming potential and unit conversion Flame uses to calculate tCO2e, each with its source and edition.',
  },
  gasFlaring: {
    title: 'Gas-flaring emissions accounting · Flame',
    description:
      'Record routine, non-routine and emergency flaring, standardise volumes to ISO 13443, and calculate CO2, CH4, N2O and tCO2e from the gas and the flare.',
  },
  gasVenting: {
    title: 'Gas-venting emissions accounting · Flame',
    description:
      'Venting recorded and calculated apart from flaring: methane and CO2 from the gas composition, no combustion and no N2O, reported separately in tCO2e.',
  },
  nuprcReporting: {
    title: 'NUPRC GHG inventory and flare log data · Flame',
    description:
      'Prepare the data for NUPRC’s quarterly GHG emissions inventory (Appendix C) and the monthly flare and vent log from approved records, as frozen snapshots.',
  },
  howItWorks: {
    title: 'How Flame works: from flare source to approved tCO2e',
    description:
      'Flare sources, activity records, validation, calculation, three-person review and reporting: what each step of Flame records, and what is not built yet.',
  },
  contact: {
    title: 'Contact Flame',
    description:
      'Tell us about your flaring and venting operations. We reply by email; your message is kept for 24 months and then deleted.',
  },
  about: {
    title: 'About Flame (draft)',
    description: 'Who operates Flame, and what it is and is not.',
  },
  privacy: {
    title: 'Privacy notice (draft) · Flame',
    description: 'What personal data Flame processes, why, for how long, and your rights.',
  },
  terms: {
    title: 'Terms of use (draft) · Flame',
    description: 'The terms for using the Flame website and application.',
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
