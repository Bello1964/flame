/**
 * Product analytics (SEO PR D): PostHog, EU region, cookieless. Rules:
 * docs/architecture/ARCHITECTURAL_WORKFLOW.md §7.5.
 */

/** Where events are sent: PostHog's EU region, never the US one. */
export const POSTHOG_API_HOST = 'https://eu.i.posthog.com';

/** The <meta> through which the server gives the page the project key, when one is set. */
export const ANALYTICS_META_NAME = 'flame-analytics-key';

/** A PostHog project API key: public by design, but checked so it is safe in HTML. */
export const POSTHOG_KEY_PATTERN = /^phc_[A-Za-z0-9]{20,64}$/;
