import type { ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageIntro, PublicPageShell } from './product-page';
import { WRAP } from './styles';

/*
 * The draft About, Privacy and Terms pages (SEO PR C2). Served noindex and kept out of the
 * sitemap (packages/shared/src/site-pages.ts DRAFT_PAGES) until the product owner approves
 * the final text; each says plainly that it is a draft.
 */

export function LegalPage({
  title,
  name,
  heading,
  lede,
  updated,
  children,
}: {
  /** The document title (SITE_PAGE_META). */
  title: string;
  /** The page's name in the breadcrumb. */
  name: string;
  heading: ReactNode;
  lede: ReactNode;
  /** The date this draft was written, as YYYY-MM-DD. */
  updated: string;
  children: ReactNode;
}) {
  return (
    <PublicPageShell title={title}>
      <PageIntro name={name} eyebrow="Draft" title={heading} lede={lede} />
      <section aria-label={name} className="bg-limestone text-basalt">
        <div className={cn(WRAP, 'py-16 md:py-24')}>
          <div
            role="note"
            className="flex max-w-3xl gap-3 border-l-2 border-warning bg-mineral px-4 py-3 text-sm leading-relaxed"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <p>
              <strong>Draft, not yet in force.</strong> This text is being reviewed and may change
              before it is published. Draft written{' '}
              <time dateTime={updated} className="figure">
                {updated}
              </time>
              .
            </p>
          </div>
          <div className="mt-12 max-w-3xl">{children}</div>
        </div>
      </section>
    </PublicPageShell>
  );
}

/** A numbered section of a legal page. */
export function Clause({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="border-t border-stone-line py-8 first:border-t-basalt">
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      <div className="mt-4 grid gap-4 leading-relaxed text-muted-foreground [&_a]:font-medium [&_a]:text-oxide [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-basalt [&_ul]:grid [&_ul]:gap-2">
        {children}
      </div>
    </section>
  );
}

/** Text a lawyer or the product owner must still confirm, shown as such. */
export function ToConfirm({ children }: { children: ReactNode }) {
  return <mark className="rounded-sm bg-flare/30 px-1 text-basalt">[To confirm: {children}]</mark>;
}
