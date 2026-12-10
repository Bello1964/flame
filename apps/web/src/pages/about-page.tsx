import { Link } from 'react-router';
import { SITE_PAGE_META } from '@flame/shared';
import { Clause, LegalPage } from '@/features/landing/legal-page';
import { OPERATOR } from '@/lib/brand';

/*
 * /about (draft). Only facts the product owner gave (2026-12-10) and what the code does;
 * no customers, results, team, funding or partnerships are claimed.
 */

export function AboutPage() {
  return (
    <LegalPage
      title={SITE_PAGE_META.about.title}
      name="About"
      heading="About Flame"
      lede="Gas-flaring and venting emissions accounting, built in Nigeria for operators in Nigeria and West Africa."
      updated="2026-12-10"
    >
      <Clause id="what" title="What Flame is">
        <p>
          Flame records what each flare source burns or vents, standardises it to ISO 13443,
          calculates emissions in tCO2e from sourced, versioned factors, and keeps an append-only
          record of who entered, reviewed and approved every figure. It prepares the data for
          NUPRC’s quarterly GHG inventory and monthly flare and vent log.{' '}
          <Link to="/how-it-works">See how it works</Link>.
        </p>
      </Clause>
      <Clause id="who" title="Who runs it">
        <p>
          Flame is operated by <strong>{OPERATOR.name}</strong> from {OPERATOR.address}. It is not
          yet a registered company.
        </p>
      </Clause>
      <Clause id="where" title="Where it stands">
        <p>
          Flame is available by invitation while it grows. Data is entered by hand today; supporting
          evidence, mitigation tracking and imports are not built yet. It does not claim regulatory
          compliance, independent verification or NUPRC approval, and its emissions figures are not
          carbon credits.
        </p>
        <p>
          To talk about using it, <Link to="/contact">write to us</Link>.
        </p>
      </Clause>
    </LegalPage>
  );
}
