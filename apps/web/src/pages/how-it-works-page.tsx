import { productPage } from '@flame/shared';
import {
  FactList,
  Limits,
  PageIntro,
  PageSection,
  ProductPageFrame,
  TextLink,
} from '@/features/landing/product-page';

const PAGE = productPage('/how-it-works');

/*
 * /how-it-works. Facts from docs/architecture/ARCHITECTURAL_WORKFLOW.md §4 (data flow),
 * §6 (roles), §7 (review and approval), §8 (calculations and reports), §9 (audit log)
 * and §10 (evidence, not built).
 */

const STEPS = [
  {
    title: 'Set up the hierarchy',
    text: 'Owners and Administrators add the organisation’s facilities, their assets and each flare source. Every facility keeps its own time zone.',
  },
  {
    title: 'Record the activity',
    text: 'A Data Entry Officer or Administrator enters a daily or reporting-period record for a flare source: the activity type, rate or volume, hours, conditions, and whether it was measured or estimated.',
  },
  {
    title: 'See the warnings',
    text: 'Overlapping records and rates that disagree with volumes are flagged. A record that overlaps another must be confirmed before it is saved, and cannot be submitted while the record it overlaps is in review or approved.',
  },
  {
    title: 'Review, then approve',
    text: 'A Reviewer checks the record and forwards it or returns it for correction; an Approver approves or rejects it. Whoever entered it can do neither, and its reviewer cannot approve it.',
  },
  {
    title: 'Add the gas inputs',
    text: 'For each flare source, the gas analysis and the flare’s efficiency, each with its source and the date it applies from. A correction is a new entry; nothing is edited in place.',
  },
  {
    title: 'Calculate',
    text: 'On an approved record, choose the route and run it with the approved methodology edition. Missing inputs stop it and are listed; nothing is assumed.',
  },
  {
    title: 'Review the calculation',
    text: 'The calculation goes through its own review by three different people. A correction is a new version; approving it supersedes the old one.',
  },
  {
    title: 'Report',
    text: 'Monthly, quarterly and annual totals from approved calculations only, with a chart, a table, a CSV and a print view; then the NUPRC reports, issued and approved as snapshots.',
  },
];

const ROLES = [
  {
    role: 'Data Entry Officer',
    does: 'Records activity, gas analyses and flare efficiency; runs calculations',
  },
  { role: 'Reviewer', does: 'Reviews records and calculations they were not involved in' },
  {
    role: 'Approver',
    does: 'Approves records and calculations they did not prepare or review; issues NUPRC reports, and approves those someone else issued',
  },
  {
    role: 'Administrator',
    does: 'Manages facilities, members and settings; can also record and run calculations',
  },
  {
    role: 'Organisation Owner',
    does: 'Everything in the organisation, under the same separation of duties',
  },
  { role: 'Viewer', does: 'Reads records, calculations and reports' },
];

const ALWAYS = [
  {
    title: 'Each organisation sees only its own data',
    text: 'Access comes from your membership, checked on every request and again by the database’s own row-level security.',
  },
  {
    title: 'Nothing is silently changed',
    text: 'The values of approved records and calculations never change: a correction is a new version, and the old one is kept. Records are never deleted.',
  },
  {
    title: 'Everything is attributed',
    text: 'Every step is written to an append-only audit trail that the application itself cannot rewrite.',
  },
];

const NOT_BUILT = [
  {
    title: 'Supporting evidence',
    text: 'Meter certificates and laboratory reports cannot be attached yet, so every record is flagged “no evidence” for now.',
  },
  {
    title: 'Mitigation tracking',
    text: 'Reduction initiatives measured against an approved baseline are planned, not built.',
  },
  {
    title: 'Imports and integrations',
    text: 'Data is entered by hand, record by record. CSV import and meter, sensor or operational-system integrations are not available yet.',
  },
  {
    title: 'Carbon credits',
    text: 'Calculating tCO2e never creates or issues a carbon credit. A marketplace for credits issued by recognised programmes is a possible later module.',
  },
];

export function HowItWorksPage() {
  return (
    <ProductPageFrame page={PAGE}>
      <PageIntro
        name={PAGE.name}
        eyebrow="How it works"
        title={
          <>
            From flare source to approved tCO2e,{' '}
            <em className="text-oxide-on-dark">step by step.</em>
          </>
        }
        lede="Each step builds on the one before, and each is done by someone with the right role. Here is the whole path, who does what, and what is not built yet."
      />
      <PageSection
        id="steps"
        eyebrow="The path"
        heading="Eight steps, in order."
        intro={
          <>
            How each tonne is calculated is public:{' '}
            <TextLink to="/methodology">read the methodology</TextLink>.
          </>
        }
      >
        <FactList facts={STEPS} label="From flare source to report" />
      </PageSection>
      <PageSection
        id="roles"
        eyebrow="Who does what"
        heading="Six roles, and nobody approves their own work."
        intro="A person may hold several roles. Whoever entered, edited or submitted a record cannot review or approve it, and its reviewer cannot approve it."
        bordered
      >
        <table className="w-full border-t border-basalt text-left text-[0.9375rem]">
          <caption className="sr-only">Organisation roles and what each can do</caption>
          <thead>
            <tr className="border-b border-stone-line">
              <th scope="col" className="py-3 pr-6 eyebrow font-normal text-muted-foreground">
                Role
              </th>
              <th scope="col" className="py-3 eyebrow font-normal text-muted-foreground">
                What it does
              </th>
            </tr>
          </thead>
          <tbody>
            {ROLES.map(({ role, does }) => (
              <tr key={role} className="border-b border-stone-line align-top">
                <th
                  scope="row"
                  className="py-4 pr-6 font-semibold whitespace-nowrap max-sm:whitespace-normal"
                >
                  {role}
                </th>
                <td className="py-4 leading-relaxed text-muted-foreground">{does}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PageSection>
      <PageSection id="always" eyebrow="Throughout" heading="What holds at every step." bordered>
        <FactList facts={ALWAYS} label="What holds at every step" />
      </PageSection>
      <Limits id="not-built" heading="Not built yet." items={NOT_BUILT} />
    </ProductPageFrame>
  );
}
