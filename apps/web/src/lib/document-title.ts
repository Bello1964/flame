import { useEffect } from 'react';
import { SITE_NAME } from '@flame/shared';

/**
 * Sets the tab title while a page is shown, and puts the plain product name back when it
 * goes. Public pages use the titles in @flame/shared (SITE_PAGE_META), which the server
 * also writes into the page's HTML head, so a visitor arriving by link and one arriving
 * from inside the app see the same title.
 */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title;
    return () => {
      document.title = SITE_NAME;
    };
  }, [title]);
}
