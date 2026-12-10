import { Link } from 'react-router';
import { SITE_PAGE_META } from '@flame/shared';
import { Clause, LegalPage, ToConfirm } from '@/features/landing/legal-page';
import { OPERATOR } from '@/lib/brand';

/*
 * /terms (draft). Describes the service as it is today (invitation only, manual entry, no
 * submission to NUPRC, no carbon credits). The liability and warranty clauses are marked
 * for a lawyer to write; nothing here should be relied on until then.
 */

export function TermsPage() {
  return (
    <LegalPage
      title={SITE_PAGE_META.terms.title}
      name="Terms of use"
      heading="Terms of use"
      lede="The terms for using the Flame website and, if your organisation invites you, the Flame application."
      updated="2026-12-10"
    >
      <Clause id="who" title="1. Who we are">
        <p>
          Flame is operated by <strong>{OPERATOR.name}</strong>, {OPERATOR.address}. Flame is not
          yet a registered company. In these terms, “we” means the operator and “you” means anyone
          using the website or the application.
        </p>
      </Clause>

      <Clause id="service" title="2. The service">
        <p>
          The application is available by invitation only, to members of organisations that use it.
          Data is entered by hand. The application calculates emissions with the published,
          versioned <Link to="/methodology">methodology</Link> and prepares report data; it does not
          submit anything to a regulator for you.
        </p>
        <p>
          Flame is not approved or endorsed by NUPRC or any other regulator. A report exported from
          Flame is not accepted by a regulator because it was exported. Emissions figures (tCO2e)
          are not carbon credits, and Flame does not create, verify or issue credits.
        </p>
      </Clause>

      <Clause id="your-data" title="3. Your organisation’s data">
        <p>
          The operational data your organisation enters belongs to your organisation, which is
          responsible for its accuracy and for what it submits to regulators. We process it to
          provide the service, as the <Link to="/privacy">privacy notice</Link> explains, and keep
          each organisation’s data apart from every other’s.
        </p>
      </Clause>

      <Clause id="accounts" title="4. Accounts">
        <p>
          Keep your password to yourself and tell your organisation’s administrator if you think
          someone else has used your account. Do not try to reach data that is not yours, test or
          overload the service, or get around its security, rate limits or separation of duties.
        </p>
      </Clause>

      <Clause id="availability" title="5. Availability and changes">
        <p>
          We work to keep Flame available and correct, but it is being built and may change, be
          interrupted, or have errors. We may change these terms; the date at the top shows the
          current version.
        </p>
      </Clause>

      <Clause id="liability" title="6. Warranties and liability">
        <p>
          <ToConfirm>
            warranty disclaimer and limitation of liability, to be written by a lawyer
          </ToConfirm>
        </p>
      </Clause>

      <Clause id="law" title="7. Law">
        <p>
          These terms are governed by the laws of the Federal Republic of Nigeria.{' '}
          <ToConfirm>which courts, and dispute resolution</ToConfirm>
        </p>
      </Clause>

      <Clause id="contact" title="8. Contact">
        <p>
          Questions about these terms: use the <Link to="/contact">contact form</Link>.
        </p>
      </Clause>
    </LegalPage>
  );
}
