import { productPage } from '@flame/shared';
import {
  FactList,
  Limits,
  PageIntro,
  PageSection,
  ProductPageFrame,
} from '@/features/landing/product-page';

const PAGE = productPage('/nuprc-reporting');

/*
 * /nuprc-reporting. Facts from docs/architecture/ARCHITECTURAL_WORKFLOW.md §8.3. Flame
 * prepares the data parts of the reports; it never claims compliance, verification,
 * NUPRC approval or acceptance.
 */

const QUARTERLY = [
  {
    title: 'The source',
    text: 'NUPRC’s Guidance Template for GHG Emissions Inventory Reporting in Upstream Oil and Gas Operations (2026).',
  },
  {
    title: 'Appendix C',
    text: 'Its 20 column headings, in order: a row per month, facility, emission source and equipment type (a flare point or a vent), and a row of its own for a record that spans months. Exported as CSV, to paste into NUPRC’s Excel template where you have it.',
  },
  {
    title: 'Appendix A',
    text: 'The flaring and venting sources, with uncertainty given as “Not quantified in Flame”.',
  },
  {
    title: 'Totals behind it',
    text: 'Emissions by gas per facility and source, activity totals in MMscf, and the methodology editions used with their GWP values.',
  },
  {
    title: 'Nothing guessed',
    text: 'Optional details you have not recorded (terrain, concession, field, coordinates) are left blank and named in the comments. Flame never assigns a reporting tier.',
  },
];

const MONTHLY = [
  {
    title: 'The source',
    text: 'Regulation 15 of the Gas Flaring, Venting and Methane Emissions (Prevention of Waste and Pollution) Regulations, 2023 (S.I. No. 47 of 2023).',
  },
  {
    title: 'One entry per event',
    text: 'Each approved flaring or venting record of the month: dates, start time, duration, the standardised rate and volume, the volume as entered, the gas source, and whether it was measured or estimated.',
  },
  {
    title: 'Venting methane',
    text: 'Venting entries also carry their methane in tCO2e from the approved calculation.',
  },
  {
    title: 'Events across months',
    text: 'An event that crosses a month boundary is listed in each month it touches, flagged, and left out of those months’ totals. Volumes are never split.',
  },
];

const ISSUE = [
  {
    title: 'Approved records only',
    text: 'Volumes come from approved records; emissions only from approved calculations of those records. Records still in review appear only as coverage, never in the figures.',
  },
  {
    title: 'Issued as a snapshot',
    text: 'Once the period has ended, an Owner or Approver issues the report as a frozen snapshot. Its figures no longer change when records do.',
  },
  {
    title: 'Approved by someone else',
    text: 'A different Owner or Approver approves it or rejects it with a comment. The database enforces the separation too.',
  },
  {
    title: 'Corrected by a new version',
    text: 'A correction is a new version with a reason, and approving it supersedes the old one. Issued reports are never deleted.',
  },
  {
    title: 'Your submission, recorded',
    text: 'Record when you submitted it, and NUPRC’s reference if you have one. A file not yet approved is named with its status, and the page warns against submitting it.',
  },
];

const LIMITS = [
  {
    title: 'Flame does not submit for you',
    text: 'Flame prepares the figures; you submit them. Exporting a report does not make it accepted by NUPRC, and Flame is not approved or endorsed by NUPRC.',
  },
  {
    title: 'No compliance claim',
    text: 'The reports never claim regulatory compliance or independent verification.',
  },
  {
    title: 'Two documents are not available',
    text: 'NUPRC’s Excel template is not publicly accessible, and the Metering and Data Collection Standards that set the log’s exact layout are unpublished. So the log carries the items regulation 15(4) names, and says so.',
  },
  {
    title: 'Not every source yet',
    text: 'Other gas releases, combustion, fugitive emissions, production-based intensity and uncertainty are listed as not recorded.',
  },
];

export function NuprcReportingPage() {
  return (
    <ProductPageFrame page={PAGE}>
      <PageIntro
        name={PAGE.name}
        eyebrow="NUPRC reporting"
        title={
          <>
            The figures NUPRC asks for, prepared from{' '}
            <em className="text-oxide-on-dark">approved records.</em>
          </>
        }
        lede="Flame prepares the data for two NUPRC reports: the quarterly greenhouse gas emissions inventory and the monthly flare and vent log. Each is built only from approved figures, issued as a frozen snapshot, and approved by a second person before you submit it."
      />
      <PageSection
        id="quarterly"
        eyebrow="Quarterly"
        heading="The GHG emissions inventory."
        intro="For the quarter’s flaring and venting, laid out as NUPRC’s guidance template sets it out."
      >
        <FactList facts={QUARTERLY} label="The quarterly inventory" />
      </PageSection>
      <PageSection
        id="monthly"
        eyebrow="Monthly"
        heading="The flare and vent log."
        intro="Every flaring and venting event of the month, with totals per flare source in MMscf."
        bordered
      >
        <FactList facts={MONTHLY} label="The monthly log" />
      </PageSection>
      <PageSection
        id="issuing"
        eyebrow="Issue and approve"
        heading="From live figures to a frozen, second-person-approved report."
        intro="Every CSV download is recorded in the audit trail, and an issued report’s files always come from its snapshot."
        bordered
      >
        <FactList facts={ISSUE} label="Issuing a report" />
      </PageSection>
      <Limits
        id="nuprc-limits"
        heading="What these reports are, and what they are not."
        items={LIMITS}
      />
    </ProductPageFrame>
  );
}
