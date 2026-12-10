import { productPage } from '@flame/shared';
import {
  FactList,
  Limits,
  PageIntro,
  PageSection,
  ProductPageFrame,
  TextLink,
} from '@/features/landing/product-page';

const PAGE = productPage('/gas-flaring-emissions');

/*
 * /gas-flaring-emissions. Facts from docs/architecture/ARCHITECTURAL_WORKFLOW.md §4.1
 * (activity data) and §8.1 (calculations, methodology edition 1).
 */

const RECORDED = [
  {
    title: 'The flare source',
    text: 'Each flare belongs to an asset at a facility, is marked as a production or refinery flare, and is read in its facility’s own time zone.',
  },
  {
    title: 'The kind of flaring',
    text: 'Routine, non-routine or emergency. Emissions reports total each type on its own line; the NUPRC reports combine them as “Flaring”, as NUPRC’s layout does. Flaring is never combined with venting.',
  },
  {
    title: 'How much, as entered',
    text: 'An average rate (MMscf/d, Sm³/d or MMSm³/d) and/or a total volume (MMscf, Bcf, Sm³ or MMSm³), for one day or a reporting period, kept exactly as typed.',
  },
  {
    title: 'For how long',
    text: 'The actual operating hours. A volume is derived from a rate only when the hours are recorded: a 24-hour day is never assumed.',
  },
  {
    title: 'At what conditions',
    text: 'The source temperature and absolute pressure. Off ISO 13443 (15 °C, 101.325 kPa), both compressibility factors are required for the real-gas correction.',
  },
  {
    title: 'Measured or estimated',
    text: 'Every record says which, and how (metered, calculated, engineering estimate or other). An estimate needs an explanation.',
  },
];

const ROUTES = [
  {
    title: 'Composition flaring',
    text: 'The primary route. CO₂ from the hydrocarbon carbon converted at the flare’s efficiency, plus the CO₂ already in the gas (API Compendium Eq. 4-15); the methane that escapes combustion (Eq. 4-16); N₂O from the IPCC factor per volume flared.',
  },
  {
    title: 'IPCC reference case',
    text: 'The IPCC’s default factors for CO₂, CH₄ and N₂O per volume flared. It runs only with a recorded reason for using it, and the result is labelled Estimated.',
  },
  {
    title: 'The gas analysis',
    text: 'Mole % of twelve components from a dated laboratory report. The total must be 100% ± 0.5% as entered: it is never rescaled to fit.',
  },
  {
    title: 'The flare’s efficiency',
    text: 'A measured test or a vendor specification, or the methodology’s default (98% carbon conversion; 2% uncombusted methane for production flares, 0.5% for refinery flares). A design requirement such as a 98% destruction efficiency is recorded, never used as performance.',
  },
  {
    title: 'Global warming potentials',
    text: 'Each edition names its 100-year values and their source. The current one, edition 1, uses the IPCC’s Fifth Assessment Report: CO₂ 1, CH₄ 28, N₂O 265.',
  },
];

const LIMITS = [
  {
    title: 'No rule of thumb',
    text: 'A single figure of tCO2e per MMscf is not used for anything. The result depends on the gas and the flare, so it is calculated from them.',
  },
  {
    title: 'No missing input filled in',
    text: 'When the selected route needs something that is not recorded, the calculation does not run, and you are shown what is missing.',
  },
  {
    title: 'No production-based estimate',
    text: 'The IPCC route that estimates flaring from oil or gas production is not offered.',
  },
  {
    title: 'No uncertainty figure yet',
    text: 'Uncertainty is not quantified, and supporting evidence (meter certificates, laboratory reports) cannot be attached yet.',
  },
  {
    title: 'Not carbon credits',
    text: 'A tonne of CO2e calculated here is an emissions figure. It does not create, verify or issue a carbon credit.',
  },
];

export function GasFlaringPage() {
  return (
    <ProductPageFrame page={PAGE}>
      <PageIntro
        name={PAGE.name}
        eyebrow="Gas-flaring emissions"
        title={
          <>
            Flaring emissions, calculated from the gas that was{' '}
            <em className="text-oxide-on-dark">actually burned.</em>
          </>
        }
        lede="Flame records each flaring event against its flare source, keeps routine, non-routine and emergency flaring apart, and calculates CO₂, CH₄ and N₂O from the gas composition and the flare’s efficiency, showing every step."
      />
      <PageSection
        id="recorded"
        eyebrow="The record"
        heading="What is recorded for each event."
        intro="The original measurement stays beside the standardised one, so any figure can be traced back to what was typed in."
      >
        <FactList facts={RECORDED} label="What a flaring record holds" />
        <p className="mt-8 max-w-2xl text-[0.9375rem] leading-relaxed text-muted-foreground">
          Volumes are standardised to ISO 13443 with exact unit definitions and 40-significant-digit
          arithmetic. Each record is checked for overlaps with other records of the same flare
          source and activity type, and for a rate and hours that disagree with the entered volume
          by more than 1%; the warnings are shown, never hidden.
        </p>
      </PageSection>
      <PageSection
        id="calculation"
        eyebrow="The calculation"
        heading="Two flaring routes, each one written down."
        intro={
          <>
            Every formula and number comes from an approved, numbered edition of the methodology,
            each with its source. The editions are public:{' '}
            <TextLink to="/methodology">read the methodology</TextLink>.
          </>
        }
        bordered
      >
        <FactList facts={ROUTES} label="How flaring is calculated" />
        <p className="mt-8 max-w-2xl text-[0.9375rem] leading-relaxed text-muted-foreground">
          A calculation runs only on an approved activity record, and keeps its inputs, every
          formula with the numbers used, and the edition it followed. Its result is labelled{' '}
          <em>Measured basis</em> only when the activity, the composition and the efficiency were
          all measured or specified; otherwise it is labelled <em>Estimated</em>, with the reasons.
          Recalculating creates a new version; the old one stays.
        </p>
      </PageSection>
      <Limits
        id="flaring-limits"
        heading="What Flame will not do with flaring data."
        items={LIMITS}
      />
    </ProductPageFrame>
  );
}
