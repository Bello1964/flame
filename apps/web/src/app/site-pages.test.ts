import { describe, expect, it } from 'vitest';
import type { RouteObject } from 'react-router';
import { classifySitePage, SITE_PAGE_META } from '@flame/shared';
import { routes } from './router';

/** Every route path in the router, parameters filled in with a sample value. */
function routePaths(list: RouteObject[], parent = ''): string[] {
  return list.flatMap((route) => {
    const own = route.path ?? '';
    const joined = own.startsWith('/') ? own : `${parent.replace(/\/$/, '')}/${own}`;
    const here = route.path === undefined ? parent : joined;
    const sample = here.replace(/:[^/]+/g, 'x') || '/';
    const self = route.path !== undefined && route.path !== '*' && !route.index ? [sample] : [];
    return [...self, ...routePaths(route.children ?? [], here)];
  });
}

describe('server page list (classifySitePage)', () => {
  it('knows every route the web app has, so none of them is answered with 404', () => {
    const paths = routePaths(routes).filter((p) => !p.startsWith('/dev/'));
    expect(paths.length).toBeGreaterThan(20);
    const unknown = paths.filter((p) => classifySitePage(p) === 'unknown');
    expect(unknown, 'routes missing from packages/shared/src/site-pages.ts').toEqual([]);
  });

  it('lists only public pages in search results', () => {
    expect(classifySitePage('/')).toBe('public');
    expect(classifySitePage('/methodology/editions/x')).toBe('public');
    expect(classifySitePage('/login')).toBe('unlisted');
    expect(classifySitePage('/o/x/facilities')).toBe('app');
    expect(classifySitePage('/account')).toBe('app');
    expect(classifySitePage('/contact')).toBe('public');
    for (const draft of ['/about', '/privacy', '/terms']) {
      expect(classifySitePage(draft), draft).toBe('unlisted');
    }
    expect(classifySitePage('/admin/enquiries')).toBe('app');
    expect(classifySitePage('/admin/enquiries/x')).toBe('app');
    expect(classifySitePage('/apple')).toBe('unknown');
    expect(classifySitePage('/invite/a/b')).toBe('unknown');
  });

  it('keeps every page description short enough to show whole in search results', () => {
    for (const [page, meta] of Object.entries(SITE_PAGE_META)) {
      expect(meta.description.length, page).toBeLessThanOrEqual(160);
    }
  });
});
