import { SITE_NAME, type SitePageMeta } from '@flame/shared';

/**
 * The <head> tags of a web-app page, written into index.html by the API (SEO PR B), so
 * search engines and link previews get each page's own title, description and canonical
 * address without running JavaScript.
 */
export interface PageHead extends SitePageMeta {
  /** Path of the page's canonical address; null for pages that have none (404). */
  canonicalPath: string | null;
  /** Breadcrumb trail for structured data, home first; omitted for the homepage. */
  breadcrumbs?: { name: string; path: string }[];
  /** Extra tags for <head> (e.g. a pre-rendered page's image preload). */
  extra?: string;
}

/** Static files in apps/web/public, served at the site root. */
const FAVICON_PATH = '/favicon.svg';
const PREVIEW_IMAGE_PATH = '/og-image.jpg';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** JSON inside <script>: "<" escaped so no value can close the element. */
function jsonLd(value: unknown): string {
  const json = JSON.stringify(value).replaceAll('<', '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

/**
 * Renders the head tags. Absolute addresses (canonical, Open Graph, structured data) need
 * the canonical origin: without PUBLIC_ORIGIN only the title and description are written,
 * so a copy of the site that is not the canonical one never claims to be.
 */
export function renderHead(head: PageHead, publicOrigin: string | null): string {
  const tags = [
    `<title>${escapeHtml(head.title)}</title>`,
    `<meta name="description" content="${escapeHtml(head.description)}" />`,
  ];
  if (publicOrigin && head.canonicalPath !== null) {
    const url = publicOrigin + head.canonicalPath;
    const image = publicOrigin + PREVIEW_IMAGE_PATH;
    tags.push(
      `<link rel="canonical" href="${escapeHtml(url)}" />`,
      `<meta property="og:site_name" content="${SITE_NAME}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:title" content="${escapeHtml(head.title)}" />`,
      `<meta property="og:description" content="${escapeHtml(head.description)}" />`,
      `<meta property="og:url" content="${escapeHtml(url)}" />`,
      `<meta property="og:image" content="${escapeHtml(image)}" />`,
      `<meta property="og:locale" content="en_GB" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
    );
    if (head.canonicalPath === '/') {
      tags.push(
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: SITE_NAME,
          url: `${publicOrigin}/`,
        }),
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: SITE_NAME,
          url: `${publicOrigin}/`,
          logo: publicOrigin + FAVICON_PATH,
        }),
      );
    }
    if (head.breadcrumbs && head.breadcrumbs.length > 0) {
      tags.push(
        jsonLd({
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: head.breadcrumbs.map((crumb, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: crumb.name,
            item: publicOrigin + crumb.path,
          })),
        }),
      );
    }
  }
  if (head.extra) tags.push(head.extra);
  return tags.join('\n    ');
}
