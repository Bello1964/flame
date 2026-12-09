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
const PREVIEW_IMAGE = {
  path: '/og-image.jpg',
  width: 1280,
  height: 670,
  alt: 'Gas flare stacks burning above a stand of oil palms under a pale evening sky',
};
/** Search results show about this many characters of a description. */
const DESCRIPTION_LIMIT = 160;

/** Shortens long text (e.g. an edition summary) on a word boundary, with an ellipsis. */
export function clip(text: string, limit = DESCRIPTION_LIMIT): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= limit) return flat;
  const cut = flat.slice(0, limit - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > limit / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, '')}…`;
}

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
  const description = escapeHtml(clip(head.description));
  const tags = [
    `<title>${escapeHtml(head.title)}</title>`,
    `<meta name="description" content="${description}" />`,
  ];
  if (publicOrigin && head.canonicalPath !== null) {
    const url = publicOrigin + head.canonicalPath;
    const image = publicOrigin + PREVIEW_IMAGE.path;
    tags.push(
      `<link rel="canonical" href="${escapeHtml(url)}" />`,
      `<meta property="og:site_name" content="${SITE_NAME}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:title" content="${escapeHtml(head.title)}" />`,
      `<meta property="og:description" content="${description}" />`,
      `<meta property="og:url" content="${escapeHtml(url)}" />`,
      `<meta property="og:image" content="${escapeHtml(image)}" />`,
      `<meta property="og:image:width" content="${String(PREVIEW_IMAGE.width)}" />`,
      `<meta property="og:image:height" content="${String(PREVIEW_IMAGE.height)}" />`,
      `<meta property="og:image:alt" content="${escapeHtml(PREVIEW_IMAGE.alt)}" />`,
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
