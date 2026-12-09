# Flame — SEO Audit and Search Strategy

> **Status:** Phase A (audit) and Phase B (strategy), 2026-12-09. Nothing in Phase C has been implemented yet; every implementation item below awaits the product owner's approval (§9).
>
> **Governing rule.** SEO, the FLAME design system (`.claude/skills/ui-design/SKILL.md`, Precise Industrial Elegance) and its copy rules (visualisation, falsifiability, uniqueness; no invented customers, results or certifications) must work together. Where they appear to pull apart, §8 records how each case is resolved.

## 1. What was inspected

- Repository: `apps/web` (React 19, React Router 8, Vite 8, Tailwind; client-side rendered SPA), `apps/api/src/middleware/web-app.ts` (how production serves the SPA), landing page and sections, methodology and not-found pages, `index.html`, build output.
- Live site `https://flame-d349ce86ab09.herokuapp.com`, fetched on 2026-12-09: status codes, headers, compression, response time.
- Official guidance (read 2026-12-09): Google Search Central [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics), [Search documentation updates](https://developers.google.com/search/updates), [SoftwareApplication](https://developers.google.com/search/docs/appearance/structured-data/software-app) and [Organization](https://developers.google.com/search/docs/appearance/structured-data/organization) structured data.
- Search results pages for sample queries (US-located search tool; see §4 limits).

Not available: Search Console data (no property exists), field Core Web Vitals (CrUX has no data for a site with this little traffic), keyword volume tools. Lab Lighthouse was not run in this phase.

## 2. Initial audit

### 2.1 Technical SEO

| #   | Finding                                                                                                                                                                                  | Evidence                                                                                                                                                                                                                                             | Severity           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| T1  | **`/robots.txt` and `/sitemap.xml` return the app's HTML page** with status 200. Crawlers get no robots rules and an invalid sitemap.                                                    | Live: both `200 text/html`, 2,234 bytes, identical to `/`. Cause: the SPA fallback answers every GET outside `/api/`.                                                                                                                                | Critical           |
| T2  | **Every unknown URL returns 200** (soft 404). `/this-does-not-exist` returns the same page as `/`.                                                                                       | Live check. Google classifies these as soft 404s and can waste crawl on them.                                                                                                                                                                        | High               |
| T3  | **Every URL serves identical HTML**: `<title>Flame</title>`, no meta description, no canonical, no Open Graph, no structured data. The body is "Flame · Loading…" until JavaScript runs. | `apps/web/index.html`. Google renders JavaScript, but other search engines, link previews (LinkedIn, WhatsApp, Slack) and AI crawlers often do not; Google itself recommends server-side or pre-rendering because "not all bots can run JavaScript". | High               |
| T4  | Only the homepage sets a title (by JavaScript). `/methodology`, `/docs`, `/login` and every app page show "Flame".                                                                       | `landing-page.tsx` is the only page that sets `document.title` apart from the print view.                                                                                                                                                            | High               |
| T5  | **No compression.** About 615 KB of JavaScript and 80 KB of CSS are sent uncompressed on the first visit (Brotli would cut this by roughly 70–75%).                                      | Live: no `Content-Encoding` on `/assets/*.js` even with `Accept-Encoding: gzip, br`; no compression middleware in the API.                                                                                                                           | High (LCP, mobile) |
| T6  | Private pages are indexable: `/login`, `/forgot-password`, `/invite/:token`, `/reset-password/:token`, `/app`, `/o/*`, `/admin/*`, `/account`.                                           | No `noindex`, no `X-Robots-Tag`. The token pages already send no Referer, but nothing tells crawlers not to index them.                                                                                                                              | Medium             |
| T7  | Host is `*.herokuapp.com`.                                                                                                                                                               | A shared platform subdomain cannot be verified as a Search Console **Domain** property (that needs DNS). It is a weak brand and trust signal, and moving to a custom domain later means a site move with redirects.                                  | High (strategic)   |
| T8  | Favicon is an inline `data:` URI.                                                                                                                                                        | Google's favicon in search results needs a crawlable favicon file at a stable URL.                                                                                                                                                                   | Low                |
| T9  | Possible cold starts: if the dyno is Eco, it sleeps after 30 minutes and the first request (often a crawler's) waits for it to boot.                                                     | §12.3 of the architecture doc; the dashboard showed Basic on 2026-11-20 — to be confirmed.                                                                                                                                                           | Medium if Eco      |
| T10 | `Referrer-Policy: no-referrer` on every page.                                                                                                                                            | Right for token pages. On public pages it hides Flame as a source when readers follow its citations, which only matters for partner analytics.                                                                                                       | Informational      |
| T11 | HTTPS, HSTS, CSP, `X-Content-Type-Options`, hashed assets with 1-year cache, `index.html` `no-cache`.                                                                                    | Live headers.                                                                                                                                                                                                                                        | Good — keep        |
| T12 | Routing uses the History API with real `<a href>` links (React Router `Link`); no hash URLs. URLs are lowercase, hyphenated and readable.                                                | Code. Matches Google's guidance.                                                                                                                                                                                                                     | Good — keep        |

### 2.2 On-page

| Page                                        | Title today                                           | H1                                                        | Findings                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                         | "Flame: gas-flaring emissions accounting" (set by JS) | "Every flare reading, accounted for to the last decimal." | Strong, specific, verifiable copy (§2.4). No meta description. The H1 is brand voice, not descriptive; the eyebrow above it carries the topic ("Gas-flaring emissions accounting · Nigeria and West Africa"). The hero photo has `alt=""` (decorative, correct); the photo band has good alt text. FAQ in `<details>` is fine for indexing. |
| `/methodology`, `/methodology/editions/:id` | "Flame"                                               | Edition content                                           | The most authoritative, unique content on the site (sourced factors, formulas, decisions), but it is loaded from the API after render and has no title or description. Highest-value page to fix after the homepage.                                                                                                                        |
| `/docs`                                     | "Flame"                                               | Swagger UI                                                | API reference rendered by a CDN script; thin to crawlers. Keep indexable, low priority.                                                                                                                                                                                                                                                     |
| `/login` and other private pages            | "Flame"                                               | —                                                         | Should be `noindex` (T6).                                                                                                                                                                                                                                                                                                                   |
| Unknown URLs                                | "Flame"                                               | "Page not found"                                          | Shown with status 200 (T2).                                                                                                                                                                                                                                                                                                                 |

### 2.3 Trust and credibility

| Signal                           | State                                                                                                                                                                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Product identity and limits      | **Strong.** The homepage states what is built, marks "Not yet built" items, and says Flame does not submit to NUPRC or claim compliance or verification. Keep this.                                                                  |
| Methodology transparency         | **Strong and rare among competitors.** A public, versioned methodology with sources. Currently invisible to search (T3/T4).                                                                                                          |
| About page / who is behind Flame | **Missing.** No organisation name, location or people.                                                                                                                                                                               |
| Contact                          | `mailto:` only, to a personal webmail address. No contact or demo page, no way to measure enquiries. A domain address (e.g. `hello@<domain>`) would read as more credible.                                                           |
| Privacy policy and terms         | **Missing.** Needed for any enquiry form, for analytics, and expected by enterprise buyers. Nigeria Data Protection Act 2023 applies to personal data collected. Legal text must come from the product owner; it cannot be invented. |
| Author / reviewer attribution    | None yet (no editorial content).                                                                                                                                                                                                     |
| Measured vs estimated            | Clearly distinguished in product and homepage copy.                                                                                                                                                                                  |

### 2.4 Content inventory

Indexable, useful pages today: 2 (`/`, `/methodology` with its editions). That is not enough to rank for anything beyond the brand name or to show expertise on the topics in §4. The homepage alone tries to serve flaring, venting, NUPRC reporting and audit trail at once.

## 3. Prioritised problems

| Priority | Problem                             | Why it matters                                                                       | Fix (Phase C)                                                                                                                                            |
| -------- | ----------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0       | T1 robots.txt and sitemap are HTML  | Search engines cannot read either                                                    | Serve real files; sitemap generated from public routes and published methodology editions                                                                |
| P0       | T2 soft 404s                        | Wasted crawl, index noise                                                            | Server knows the public route list; unknown paths return 404 with the not-found page                                                                     |
| P0       | T3/T4 identical, empty HTML per URL | Weak indexing outside Google, no link previews, no per-page titles                   | Pre-render public pages at build; per-route title, description, canonical, Open Graph; methodology pages get server-injected head tags from the database |
| P0       | T7 platform subdomain               | Search Console Domain property impossible; a later domain move costs ranking history | Choose and connect the custom domain **before** submitting anything to Search Console                                                                    |
| P1       | T5 no compression                   | LCP on mobile networks in Nigeria                                                    | Pre-compress assets at build (Brotli + gzip with `node:zlib`, no new package) and serve the matching file                                                |
| P1       | T6 private pages indexable          | Login and token pages in the index                                                   | `X-Robots-Tag: noindex` from the server on private routes (works without rendering); not blocked in robots.txt, so crawlers can see the header           |
| P1       | Thin site (§2.4)                    | No topical authority                                                                 | Architecture in §5, content plan in §6                                                                                                                   |
| P1       | Trust gaps (§2.3)                   | Enterprise buyers and Google's quality raters look for who is behind a site          | About, contact/demo, privacy, terms                                                                                                                      |
| P2       | T8 favicon                          | Favicon in results                                                                   | Static `/favicon.svg` and `/favicon.ico`                                                                                                                 |
| P2       | `webpic.jpg` 200 KB                 | Below the fold and lazy, so not LCP, but heavy on mobile data                        | WebP/AVIF with `srcset`                                                                                                                                  |
| P2       | T9 cold starts                      | Slow first byte for crawlers                                                         | Confirm dyno type                                                                                                                                        |

## 4. Keyword and search-intent map

**Limits.** No keyword-volume tool was available, and the search tool returns US results only. The clusters below are hypotheses ranked by intent and by what ranks today. Real demand must come from Search Console impressions once the site is verified (§7) and, optionally, Google Ads Keyword Planner (needs an Ads account).

**What ranks today (sample searches, 2026-12-09).**

- Software queries: vendor pages (SLB Emissions Advisor, Envirosoft Emission Manager, Emerson FlareCheck, Panametrics flare.IQ, a monitoring product) plus World Bank, UNFCCC and IPCC-related documents. These are competitive and global.
- Calculation queries: UNFCCC CDM "Tool 06" (project emissions from flaring), EEA/EMEP guidebook, an IPCC 2006 copy. These are reference PDFs with no plain-language explanation, which leaves room for a sourced, worked explanation.
- Nigeria/NUPRC queries: NUPRC's own PDFs (the April 2026 directive and its inventory and GHGEMP templates) and Nigerian news. No software vendor or practitioner explainer appears. **This is Flame's clearest opportunity.** The directive is recent, specific, and Flame already implements its Appendix C layout.

| Cluster                                | Intent                     | Audience                                                    | Landing page             | Supporting content                                     | Example long-tail                                                                           | Conversion                                            |
| -------------------------------------- | -------------------------- | ----------------------------------------------------------- | ------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Nigeria / NUPRC reporting              | Commercial + informational | Regulatory reporting staff, HSE leads at Nigerian operators | `/nuprc-reporting`       | Guide: NUPRC's April 2026 directive explained          | "NUPRC GHG inventory template", "NUPRC Appendix C", "monthly flare and vent report Nigeria" | Demo request                                          |
| Flaring emissions accounting (product) | Commercial                 | Environmental managers, emissions accountants               | `/gas-flaring-emissions` | Guide: how to calculate GHG emissions from gas flaring | "flare gas emissions accounting software", "flare emissions calculation software"           | Demo request                                          |
| Venting / methane                      | Commercial + informational | Same, plus methane programme leads                          | `/gas-venting-emissions` | Guide: flaring vs venting; methane from unlit flares   | "venting emissions calculation", "methane from vented gas"                                  | Demo request                                          |
| Calculation how-to                     | Informational              | Engineers, consultants, students                            | Guides (`/guides/...`)   | Methodology pages                                      | "how to calculate CO2 from gas flaring", "flare combustion efficiency 98%"                  | Newsletter-free: link to product page and methodology |
| Methodology / factors                  | Informational, high trust  | Auditors, verifiers, specialists                            | `/methodology` (exists)  | Guide: IPCC flaring factors explained; AR5 GWP         | "IPCC gas flaring emission factor", "GWP CH4 AR5 28"                                        | Trust; link to product                                |
| Audit trail / approval                 | Commercial                 | Management, auditors                                        | `/how-it-works`          | Guide: why an auditable calculation matters            | "emissions data audit trail", "GHG data approval workflow"                                  | Demo request                                          |
| Brand                                  | Navigational               | Existing users, prospects who heard of Flame                | `/`                      | —                                                      | "Flame emissions", "Flame flaring"                                                          | Sign in / demo                                        |

Cannibalisation rules: one page per intent; guides explain and link to the product page, product pages show Flame's capability and link to the guide for the theory; the homepage targets the brand and the umbrella ("gas flaring and venting emissions accounting"), not each sub-topic.

Deliberately **not** targeted now, because the product does not do them and a page would overclaim: "methane emissions accounting software" in general (fugitives, pneumatics and LDAR are not built), "GHG inventory software" for full inventories (only flaring and venting), carbon credits, and "West Africa" location variants (no doorway pages; the Nigeria page is the only regional page, because the regulation is Nigerian).

## 5. Proposed architecture

Every page below has a distinct purpose. Proposed URLs are lowercase, hyphenated and stable.

| URL                                                   | Purpose                                                                                                                 | Status                                                         |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `/`                                                   | What Flame is, who it is for, how it works, why it is credible, next step                                               | Exists; add meta, structured data, links to the new pages      |
| `/gas-flaring-emissions`                              | Flaring accounting in Flame: activity data, gas analysis, flare efficiency, CO₂/CH₄/N₂O, routine/non-routine/emergency  | New                                                            |
| `/gas-venting-emissions`                              | Venting accounted separately: composition-based CH₄ and CO₂, no combustion, unlit flares                                | New                                                            |
| `/nuprc-reporting`                                    | Quarterly GHG inventory (Appendix C/A), monthly Reg. 20 log, issued snapshots; what Flame does not do (submit, certify) | New                                                            |
| `/how-it-works`                                       | Hierarchy → activity data → standardisation → calculation → three-person approval → reports; audit trail                | New (homepage section expanded)                                |
| `/methodology`, `/methodology/editions/:id`           | Published methodology                                                                                                   | Exists; add titles, descriptions, breadcrumbs, sitemap entries |
| `/guides` and `/guides/<slug>`                        | Technical articles (§6)                                                                                                 | New                                                            |
| `/about`                                              | Who builds Flame, product stage, principles, contact                                                                    | New; needs facts from the product owner                        |
| `/contact`                                            | Demo or enquiry request                                                                                                 | New; form or `mailto` (§9)                                     |
| `/privacy`, `/terms`                                  | Legal                                                                                                                   | New; text from the product owner                               |
| `/docs`                                               | API reference                                                                                                           | Exists; add title and description                              |
| `/login` etc., `/app`, `/o/*`, `/admin/*`, `/account` | Application                                                                                                             | `noindex`                                                      |

Navigation: the landing header gains Product (flaring, venting, NUPRC reporting, how it works), Methodology, Guides, About and Contact. The footer repeats them. Product pages link to their guide, the methodology and contact.

## 6. Content strategy

Rules: each article answers a real query, cites primary sources (IPCC 2006 Vol. 2 Ch. 4, API Compendium 2009, NUPRC instruments, ISO 13443), states assumptions and limits, links to the product and methodology, names an author and a technical reviewer, and shows the date it was last reviewed. Drafts are written from the methodology edition and the code; a qualified person reviews them before publication. No invented statistics, quotes, case studies or customers.

| #   | Article (working title)                                                                     | Query it answers                            | Why Flame can write it credibly                                                                          |
| --- | ------------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 1   | NUPRC's April 2026 methane and GHG reporting directive: what operators must report          | NUPRC directive, templates, Tier 2 timeline | Flame implemented Appendix C; must be checked against the full directive text before publishing          |
| 2   | How to calculate greenhouse gas emissions from gas flaring                                  | Flaring calculation                         | Edition 1 routes (API Eq. 4-15/4-16, IPCC factors), with a worked example run through Flame's own engine |
| 3   | Flaring vs venting: why they are accounted for differently                                  | Difference between flaring and venting      | Separate routes and record types in Flame                                                                |
| 4   | Why "1 MMscf ≈ 55 tCO2e" is not an emission factor                                          | Rule-of-thumb queries                       | Unique and falsifiable: shows how composition and efficiency move the result                             |
| 5   | Standardising flare gas volumes: ISO 13443 reference conditions and the real-gas correction | MMscf at standard conditions                | Flame's own `iso13443-real-gas-v1` conversion, exact constants                                           |
| 6   | CO₂, CH₄ and N₂O in oil and gas inventories, and which GWP values to use                    | GWP AR5 vs AR6                              | Edition 1 uses AR5 (CH₄ 28), with reasons                                                                |
| 7   | Methane from unlit flares                                                                   | Unlit flare emissions                       | Venting route; limits stated                                                                             |
| 8   | Measurement-based vs default-factor accounting                                              | Tier 1/2/3 meaning                          | Connects to the NUPRC directive; must not claim Tier 3 for Flame (see roadmap T1)                        |

Schedule: 2 articles a month, in the order above, after the site's technical fixes are live. Quality first: an article is published only after technical review, never to keep up a schedule. Review each article when a methodology edition or a NUPRC instrument changes.

## 7. Measurement

Search Console (no analytics script needed): verify the property (Domain property via DNS once a custom domain exists; URL-prefix via an HTML file or meta tag on herokuapp.com), submit the sitemap, inspect key URLs, then track indexed pages, impressions and clicks by query cluster, CTR by landing page, Core Web Vitals and enhancement reports.

Framework (always stated with query, country, device and period):

| Metric                                                                     | Source                                                                                 |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Indexed public pages vs sitemap                                            | Search Console, Pages report                                                           |
| Non-branded impressions and clicks, by cluster (§4), Nigeria and worldwide | Search Console, Performance, regex filters per cluster                                 |
| Average position per cluster                                               | Search Console, never a single "ranking" figure                                        |
| Organic enquiries and conversion rate                                      | Enquiries recorded by Flame itself (if a contact form is built), with the landing page |
| Core Web Vitals (field)                                                    | Search Console report once enough traffic exists; until then Lighthouse lab runs       |

Google Analytics is optional: it adds a third-party script, a Content Security Policy change and a consent requirement under the Nigeria Data Protection Act. Search Console plus first-party enquiry counts cover the framework above without it.

## 8. How SEO, design and copy rules are reconciled

| Possible tension                                 | Resolution                                                                                                                                                                                                                  |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The hero H1 is brand voice, not a keyword phrase | Keep it. The title tag, meta description, eyebrow and first paragraph carry the descriptive terms. Google uses the title element and page content; the copy rules forbid generic statements, and a keyword H1 would be one. |
| More pages could mean generic feature-card pages | New pages use the existing editorial compositions (split layouts, ledgers, the trace list), Instrument Serif headings, Basalt/Limestone alternation, and real product facts only. No three-column card grids.               |
| Keywords vs falsifiable copy                     | Every claim on a new page must be checkable in the product or the methodology, the same test the homepage already passes. Keywords appear where they describe what Flame really does.                                       |
| Scroll-reveal animation hiding content           | Pre-rendered HTML contains all text; the reveal only changes opacity, never layout, so no CLS. Reduced-motion users see everything at once.                                                                                 |
| FAQ accordion                                    | Stays as `<details>`; no FAQPage markup (Google retired FAQ rich results on 7 May 2026).                                                                                                                                    |
| Structured data vs no fabricated proof           | Organization, WebSite, BreadcrumbList and Article only. **No SoftwareApplication markup**: Google requires a rating or review for that rich result, and Flame has none to show.                                             |
| Photography                                      | Images keep their art direction. Performance work changes only format and size, never the grading or crop.                                                                                                                  |

## 9. Phase C plan and decisions needed

Implementation, in order (each item tested; nothing claimed without verification):

1. Server: real `robots.txt`, dynamic `sitemap.xml`, real 404 status, `X-Robots-Tag: noindex` on private routes, precompressed assets.
2. Head tags: per-route title, description, canonical, Open Graph/Twitter, favicon files, Organization + WebSite + BreadcrumbList JSON-LD.
3. Pre-rendering of public marketing pages at build (Vite's own SSR build and React's `renderToString`; no new package), hydrated in the browser.
4. New pages (§5) in the FLAME design system, with copy checked against the code.
5. Image formats for the photo band.
6. Guides 1–2 as drafts for technical review.

Decisions for the product owner:

1. **Domain.** Connect a custom domain before Search Console submission (recommended), or optimise on herokuapp.com now and move later with 301 redirects?
2. **Contact.** Build an enquiry form (stored in Flame, notification by the existing email outbox, needs a privacy notice) or keep `mailto`? Which address should be public?
3. **About, privacy and terms.** Organisation name, location, who is behind Flame, and the legal text, or approval to publish placeholders that are clearly marked as drafts and kept out of the index until finished.
4. **Articles.** Author and technical reviewer names to show, and who reviews drafts before publication.
5. **Analytics.** Search Console only (recommended) or Google Analytics as well?

### 9.1 Decisions (2026-12-09)

Phase C is **postponed** at the product owner's request; it is the next piece of work to be picked up, before the Flame 1.0 R0 audit.

1. **Domain:** `flameops.app` and `www.flameops.app` (TLS certificate being issued). Building the SEO changes does not need Search Console verification: canonical URLs, the sitemap and Open Graph tags take the public origin from one configuration value. Verification is needed only when the site is submitted to Search Console. Still to confirm: which host is canonical (recommended: `https://flameops.app`, with `www` and the herokuapp.com host redirecting to it with 301). `.app` is on the browsers' HSTS preload list, so it is served over HTTPS only.
2. **Contact:** an enquiry form in Flame (stored in the database, notification through the existing email outbox, with a privacy notice).
3. **About, privacy and terms:** drafted from what the product actually is, clearly marked as drafts, served `noindex` and left out of the sitemap until the product owner approves the final text.
4. **Analytics:** Google Analytics 4 in addition to Search Console, with a consent banner (Nigeria Data Protection Act 2023) and the Content Security Policy widened only for Google's tag domains. The product owner supplies the measurement ID. Analytics loads only after consent.
5. **Articles:** author and reviewer names still to be given (question 4 above).
