import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, CircleDashed } from 'lucide-react';
import { PRODUCT_PAGES, SITE_PAGE_META, type ProductPage } from '@flame/shared';
import { preloadAllPagesWhenIdle } from '@/app/lazy-pages';
import { useDocumentTitle } from '@/lib/document-title';
import { cn } from '@/lib/utils';
import { DisplayHeading, Eyebrow } from './editorial';
import { LandingHeader } from './landing-header';
import { Reveal } from './reveal';
import { ClosingCta, LandingFooter } from './sections';
import { WRAP } from './styles';

/*
 * The frame of the product pages (/gas-flaring-emissions and the others in PRODUCT_PAGES):
 * the homepage's header, a Basalt introduction, Limestone sections, links to the other
 * product pages, and the homepage's closing call to action and footer. Like the homepage,
 * every claim describes what the product does today; what is not built is said plainly.
 */

/** A product page's frame; `page` is its entry in PRODUCT_PAGES (title, breadcrumb name). */
export function ProductPageFrame({ page, children }: { page: ProductPage; children: ReactNode }) {
  return (
    <PublicPageShell title={SITE_PAGE_META[page.meta].title} current={page.path}>
      {children}
    </PublicPageShell>
  );
}

/**
 * The frame every public page below the homepage shares: header, the page, links to the
 * product pages (all but `current`), the closing call to action unless the page is itself
 * the contact form, and the footer.
 */
export function PublicPageShell({
  title,
  current,
  closingCta = true,
  children,
}: {
  title: string;
  current?: string;
  closingCta?: boolean;
  children: ReactNode;
}) {
  useDocumentTitle(title);
  // While a visitor reads, fetch the app's pages so signing in lands instantly.
  useEffect(preloadAllPagesWhenIdle, []);

  return (
    <div className="relative min-h-dvh bg-basalt">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-sm focus:bg-limestone focus:px-3 focus:py-2 focus:text-basalt"
      >
        Skip to content
      </a>
      <LandingHeader />
      <main id="main">
        {children}
        <RelatedPages current={current} />
        {closingCta && <ClosingCta />}
      </main>
      <LandingFooter />
    </div>
  );
}

/** The page's opening on Basalt: breadcrumb, eyebrow, the one h1, and a lede. */
export function PageIntro({
  name,
  eyebrow,
  title,
  lede,
  children,
}: {
  /** The page's name in the breadcrumb. */
  name: string;
  eyebrow: string;
  title: ReactNode;
  lede: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby="page-heading" className="bg-basalt text-limestone">
      <div className={cn(WRAP, 'pt-32 pb-20 md:pt-40 md:pb-28')}>
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-light">
            <li>
              <Link
                to="/"
                className="rounded-sm underline-offset-4 outline-none hover:text-limestone hover:underline focus-visible:ring-2 focus-visible:ring-oxide-on-dark"
              >
                Flame
              </Link>
            </li>
            <li
              aria-current="page"
              className="text-limestone before:mr-2 before:text-muted-light before:content-['/']"
            >
              {name}
            </li>
          </ol>
        </nav>
        <p className="mt-10 eyebrow text-patina-on-dark">{eyebrow}</p>
        <h1
          id="page-heading"
          className="mt-6 max-w-[18ch] font-display text-[2.75rem] leading-[0.98] tracking-[-0.015em] text-balance sm:text-display md:text-display-lg"
        >
          {title}
        </h1>
        <p className="mt-8 max-w-[38rem] text-lg leading-relaxed text-muted-light">{lede}</p>
        {children}
      </div>
    </section>
  );
}

/**
 * A Limestone section: heading on the left, content on the right (stacked on small
 * screens). `bordered` separates it from a Limestone section above.
 */
export function PageSection({
  id,
  eyebrow,
  heading,
  intro,
  bordered = false,
  children,
}: {
  id: string;
  eyebrow: string;
  heading: ReactNode;
  intro?: ReactNode;
  bordered?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={cn(
        'scroll-mt-4 bg-limestone text-basalt',
        bordered && 'border-t border-stone-line',
      )}
    >
      <div className={cn(WRAP, 'grid gap-12 py-20 md:py-28 lg:grid-cols-[5fr_7fr] lg:gap-24')}>
        <Reveal className="lg:sticky lg:top-12 lg:self-start">
          <Eyebrow>{eyebrow}</Eyebrow>
          <DisplayHeading id={`${id}-heading`}>{heading}</DisplayHeading>
          {intro && <p className="mt-6 max-w-md leading-relaxed text-muted-foreground">{intro}</p>}
        </Reveal>
        <Reveal delay={120}>{children}</Reveal>
      </div>
    </section>
  );
}

export interface Fact {
  title: string;
  text: ReactNode;
}

/** Numbered rows of facts, ruled like a ledger. */
export function FactList({ facts, label }: { facts: Fact[]; label?: string }) {
  return (
    <ol aria-label={label} className="border-t border-basalt">
      {facts.map((fact, i) => (
        <li
          key={fact.title}
          className="grid gap-2 border-b border-stone-line py-6 sm:grid-cols-[3rem_13rem_1fr] sm:gap-6"
        >
          <span className="figure text-xs text-muted-foreground" aria-hidden>
            {String(i + 1).padStart(2, '0')}
          </span>
          <h3 className="font-semibold">{fact.title}</h3>
          <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">{fact.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** What the product does not do or does not have yet, on Basalt. */
export function Limits({
  id,
  heading,
  intro,
  items,
}: {
  id: string;
  heading: ReactNode;
  intro?: ReactNode;
  items: Fact[];
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="bg-basalt text-limestone">
      <div className={cn(WRAP, 'grid gap-12 py-20 md:py-28 lg:grid-cols-[5fr_7fr] lg:gap-24')}>
        <Reveal>
          <Eyebrow tone="dark">Limits, stated plainly</Eyebrow>
          <DisplayHeading id={`${id}-heading`}>{heading}</DisplayHeading>
          {intro && (
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-light">{intro}</p>
          )}
        </Reveal>
        <ul className="border-t border-dark-line">
          {items.map((item, i) => (
            <Reveal
              as="li"
              key={item.title}
              delay={Math.min(i, 4) * 60}
              className="grid grid-cols-[2rem_1fr] gap-4 border-b border-dark-line py-6"
            >
              <CircleDashed className="mt-1 size-4 text-muted-light" aria-hidden />
              <div>
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="mt-1.5 leading-relaxed text-muted-light">{item.text}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** An inline link inside Limestone copy. */
export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="rounded-sm font-medium text-oxide underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </Link>
  );
}

const RELATED_LEDE: Record<ProductPage['path'], string> = {
  '/gas-flaring-emissions': 'Routine, non-routine and emergency flaring, and both flaring routes.',
  '/gas-venting-emissions': 'Unburned releases, recorded and calculated on their own.',
  '/nuprc-reporting': 'The quarterly GHG inventory and the monthly flare and vent log.',
  '/how-it-works': 'Every step from flare source to approved tCO2e, and who does what.',
};

/** Links to the other product pages and the methodology. */
function RelatedPages({ current }: { current: string | undefined }) {
  const others = PRODUCT_PAGES.filter((page) => page.path !== current);
  return (
    <nav
      aria-labelledby="related-heading"
      className="border-t border-stone-line bg-limestone text-basalt"
    >
      <div className={cn(WRAP, 'py-16 md:py-20')}>
        <h2 id="related-heading" className="eyebrow text-oxide">
          Read on
        </h2>
        <ul className="mt-8 grid gap-px border border-stone-line bg-stone-line md:grid-cols-2 lg:grid-cols-4">
          {[
            ...others.map((page) => ({
              to: page.path,
              name: page.name,
              lede: RELATED_LEDE[page.path],
            })),
            {
              to: '/methodology',
              name: 'Calculation methodology',
              lede: 'Every formula, factor and GWP value, with its source.',
            },
          ].map((link) => (
            <li key={link.to} className="bg-limestone">
              <Link
                to={link.to}
                className="group flex h-full flex-col gap-3 p-6 outline-none hover:bg-mineral focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <span className="flex items-center justify-between gap-3 font-semibold">
                  {link.name}
                  <ArrowRight
                    className="size-4 shrink-0 text-oxide transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
                <span className="text-sm leading-relaxed text-muted-foreground">{link.lede}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
