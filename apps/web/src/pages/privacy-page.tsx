import { Link } from 'react-router';
import { ENQUIRY_RETENTION_MONTHS, PRIVACY_NOTICE_VERSION, SITE_PAGE_META } from '@flame/shared';
import { AnalyticsChoice } from '@/features/analytics/analytics-choice';
import { Clause, LegalPage, ToConfirm } from '@/features/landing/legal-page';
import { OPERATOR } from '@/lib/brand';

/*
 * /privacy (draft). Facts checked against the code on 2026-12-10: the contact form
 * (apps/api/src/modules/enquiries), sessions and the audit log (ARCHITECTURAL_WORKFLOW.md
 * §9, §11), the only cookie (__Host-flame_sid), analytics (lib/analytics.ts, §7.5), and the
 * hosting regions (Heroku EU, Neon AWS eu-central-1, PostHog EU). Written for the Nigeria Data Protection Act 2023; a lawyer should
 * review it before it is published.
 */

export function PrivacyPage() {
  const mail = `mailto:${OPERATOR.privacyEmail}`;
  return (
    <LegalPage
      title={SITE_PAGE_META.privacy.title}
      name="Privacy notice"
      heading="Privacy notice"
      lede="What personal data Flame processes, why, where it is kept, for how long, and the rights you have under the Nigeria Data Protection Act 2023."
      updated="2026-12-10"
    >
      <Clause id="who" title="1. Who is responsible">
        <p>
          Flame is operated by <strong>{OPERATOR.name}</strong>, {OPERATOR.address}, who is the data
          controller for the personal data described here. Flame is not yet a registered company.
          For anything about your personal data, write to <a href={mail}>{OPERATOR.privacyEmail}</a>
          .
        </p>
      </Clause>

      <Clause id="contact-form" title="2. When you use the contact form">
        <p>
          <strong>What we collect:</strong> your name, work email, organisation and message, and, if
          you give them, your job title and phone number. We also record the date and time, and
          which version of this notice you agreed to.
        </p>
        <p>
          <strong>Why, and on what basis:</strong> to read and answer your enquiry, which you asked
          us to do. Our lawful basis is our legitimate interest in replying to people who contact
          us, and taking steps you ask for before any contract.
        </p>
        <p>
          <strong>What happens to it:</strong> the enquiry is stored in Flame’s database, where only
          Flame’s platform administrators can read it. An email with your details goes to the
          operator’s mailbox, and an automatic receipt goes to the address you gave; the receipt
          repeats nothing you wrote. Once these emails are sent, their content is erased from
          Flame’s email queue. Resend, which delivers them, keeps its own record of each email for a
          limited time. <ToConfirm>how long Resend keeps sent emails and their logs</ToConfirm>
        </p>
        <p>
          <strong>How long:</strong> {ENQUIRY_RETENTION_MONTHS} months from when we receive it. A
          daily job then deletes it from the database automatically, together with the addresses its
          emails were sent to. If you ask us to delete it sooner, we do so straight away. The copy
          in the operator’s mailbox is deleted within the same period.{' '}
          <ToConfirm>the operator deletes mailbox copies on this schedule</ToConfirm>
        </p>
        <p>
          <strong>Corrections:</strong> an enquiry is kept exactly as it was sent. To correct one,
          send a new message and ask us to delete the old one.
        </p>
      </Clause>

      <Clause id="accounts" title="3. If you have a Flame account">
        <p>
          Accounts are created by invitation from an organisation that uses Flame.{' '}
          <strong>We hold:</strong> your name, email address, a one-way hash of your password (never
          the password itself), your roles in each organisation, and your sessions: when each
          started and was last used, and the IP address and browser it came from.
        </p>
        <p>
          <strong>Why, and on what basis:</strong> to let you sign in, keep each organisation’s data
          separate and secure, and keep the record of who did what that emissions accounting needs.
          Our lawful basis is providing the service you and your organisation use (contract), and
          our legitimate interest in keeping it secure.
        </p>
        <p>
          <strong>The audit trail:</strong> every change in Flame (sign-ins, records entered,
          reviewed and approved, calculations, reports) is written to an append-only audit log with
          the person who made it and the IP address the request came from. This log cannot be edited
          or deleted, because emissions figures must stay traceable. It is kept for as long as the
          service runs.{' '}
          <ToConfirm>the retention period for the audit log and for closed accounts</ToConfirm>
        </p>
        <p>
          <strong>Your organisation’s operational data</strong> (facilities, flare sources, activity
          records, calculations and reports) belongs to your organisation. Flame processes it on
          your organisation’s behalf and on its instructions.{' '}
          <ToConfirm>a data processing agreement with each customer organisation</ToConfirm>
        </p>
      </Clause>

      <Clause id="cookies" title="4. Cookies">
        <p>
          Flame sets one cookie, and only when you sign in: <code>__Host-flame_sid</code>, which
          keeps you signed in. It is strictly necessary, holds a random token rather than any
          personal data, cannot be read by scripts, and expires when you sign out, after an hour
          without activity, or after twelve hours at most. Flame uses no advertising cookies, and
          its analytics uses no cookies at all (section 5).
        </p>
        <p>
          If you turn analytics off in section 5, your browser remembers that choice in its local
          storage, under <code>flame-analytics-off</code>. Nothing else is stored in your browser
          for analytics.
        </p>
      </Clause>

      <Clause id="analytics" title="5. Analytics on the public pages">
        <p>
          To learn which pages are useful, Flame counts visits to its public pages (such as the home
          page, the product pages, the methodology and the contact page) with{' '}
          <strong>PostHog</strong>, in PostHog’s European Union region. Sign-in pages, links sent by
          email and everything inside the signed-in application are never counted.
        </p>
        <p>
          <strong>What is sent:</strong> the page’s address without anything after a <code>?</code>{' '}
          or <code>#</code>; the website that sent you, without the page on it; your browser and its
          version, operating system, device type, screen and window size, language and time zone;
          and a random number for the open browser tab, held only in memory and gone when the tab
          closes. Campaign tags and search terms in an address, page titles, session recordings,
          clicks, keystrokes and form contents are not collected, and a visit is never linked to
          your name, your email address or a Flame account.
        </p>
        <p>
          <strong>No cookies:</strong> PostHog runs in its cookieless mode. To tell one visitor from
          another during a day, PostHog’s servers combine your IP address and browser details with a
          secret that changes every day and keep only a one-way hash of the result; PostHog does not
          link visits on different days. PostHog is set to discard IP addresses rather than store
          them.{' '}
          <ToConfirm>
            whether PostHog derives an approximate location (country, city) before discarding the IP
            address, and how long it keeps the events
          </ToConfirm>
        </p>
        <p>
          <strong>Why, and on what basis:</strong> our legitimate interest in knowing which pages
          visitors find useful, so we can improve them. Because nothing is stored on your device and
          we do not use what is kept to identify anyone, we do not ask for consent first.
        </p>
        <p>
          <strong>Turning it off:</strong> if your browser sends the Global Privacy Control or Do
          Not Track signal, Flame sends nothing from it. You can also turn analytics off here:
        </p>
        <AnalyticsChoice />
      </Clause>

      <Clause id="where" title="6. Where your data is kept, and who helps us">
        <p>These providers process personal data for us, under their own security terms:</p>
        <ul>
          <li>
            <strong>Heroku</strong> (Salesforce), which runs the application, in its European Union
            region. Its logs record requests, including IP addresses, for a short time.
          </li>
          <li>
            <strong>Neon</strong>, which hosts the database, in Frankfurt, Germany (AWS
            eu-central-1).
          </li>
          <li>
            <strong>Resend</strong>, which delivers Flame’s emails.{' '}
            <ToConfirm>Resend’s sending region</ToConfirm>
          </li>
          <li>
            <strong>Google</strong> (Gmail), the operator’s mailbox, which receives enquiry
            notifications.
          </li>
          <li>
            <strong>PostHog</strong>, which counts visits to the public pages (section 5), in its
            European Union region.
          </li>
        </ul>
        <p>
          These providers are outside Nigeria, so your data is transferred abroad. We rely on their
          contractual and security safeguards for this, as the Act allows.{' '}
          <ToConfirm>the transfer basis under Part VIII of the Act, checked by a lawyer</ToConfirm>
        </p>
        <p>We do not sell personal data or share it for advertising.</p>
      </Clause>

      <Clause id="rights" title="7. Your rights">
        <p>Under the Nigeria Data Protection Act 2023 you may ask us to:</p>
        <ul>
          <li>tell you what personal data we hold about you and give you a copy;</li>
          <li>correct data that is wrong or incomplete;</li>
          <li>
            delete your data, or stop or restrict using it, unless we must keep it (for example the
            audit trail described above);
          </li>
          <li>object to our using it on the basis of legitimate interest;</li>
          <li>give you your data in a common, machine-readable format.</li>
        </ul>
        <p>
          Write to <a href={mail}>{OPERATOR.privacyEmail}</a>. We will answer within one month. You
          may also complain to the{' '}
          <a href="https://ndpc.gov.ng" rel="noreferrer">
            Nigeria Data Protection Commission
          </a>
          .
        </p>
      </Clause>

      <Clause id="security" title="8. Security">
        <p>
          Flame is served only over HTTPS. Passwords are stored as one-way hashes. Each
          organisation’s data is kept apart by the application and again by the database itself, and
          every change is recorded in the audit trail.
        </p>
      </Clause>

      <Clause id="changes" title="9. Changes to this notice">
        <p>
          When this notice changes, the date at the top changes too, and the contact form records
          which version each sender agreed to (this one: <code>{PRIVACY_NOTICE_VERSION}</code>). See
          also the <Link to="/terms">terms of use</Link>.
        </p>
      </Clause>
    </LegalPage>
  );
}
