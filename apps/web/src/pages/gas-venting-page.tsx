import { productPage } from '@flame/shared';
import {
  FactList,
  Limits,
  PageIntro,
  PageSection,
  ProductPageFrame,
  TextLink,
} from '@/features/landing/product-page';

const PAGE = productPage('/gas-venting-emissions');

/*
 * /gas-venting-emissions. Facts from docs/architecture/ARCHITECTURAL_WORKFLOW.md §4.1,
 * §8.1 (the composition venting route), §8.2 (reports) and §8.3 (NUPRC reports).
 */

const DIFFERENCES = [
  {
    title: 'Its own record type',
    text: 'Venting is an activity type of its own, next to routine, non-routine and emergency flaring. Its volumes are never added to flared gas.',
  },
  {
    title: 'An unlit flare is venting',
    text: 'Gas that passes through a flare that is not burning is recorded as venting, because none of it is combusted.',
  },
  {
    title: 'Its own calculation route',
    text: 'All the methane and CO₂ in the vented gas, from its composition. There is no combustion efficiency, and no flaring factor is ever applied to it.',
  },
  {
    title: 'No N₂O',
    text: 'Nothing burns, so no nitrous oxide forms. Reports show N₂O for venting as “not applicable”, never as 0.',
  },
  {
    title: 'Methane in CO2e',
    text: 'Methane is converted with the 100-year value in the methodology edition used. In edition 1, the current one, each tonne counts as 28 tCO2e (IPCC Fifth Assessment Report).',
  },
];

const SAME = [
  {
    title: 'The same record',
    text: 'Rate and/or volume as entered, operating hours, reference conditions with the real-gas correction, and measured or estimated, exactly as for flaring.',
  },
  {
    title: 'The same review',
    text: 'Submission, review and approval by three different people, with every step in an append-only history.',
  },
  {
    title: 'A measured composition',
    text: 'The route needs the gas analysis of the source. There is no default composition: without an analysis, the calculation does not run.',
  },
  {
    title: 'Reported separately',
    text: 'Reports total venting on its own line. In the NUPRC monthly log, each venting entry also carries its methane in tCO2e from the approved calculation.',
  },
];

const LIMITS = [
  {
    title: 'Other gas releases are not calculated',
    text: 'Releases recorded as “other” keep their volumes and appear in coverage, but no emissions are calculated for them.',
  },
  {
    title: 'No fugitive or combustion emissions',
    text: 'Leaks, equipment combustion and other sources are not recorded. Reports list them as not recorded rather than as zero.',
  },
  {
    title: 'No uncertainty figure yet',
    text: 'Uncertainty is not quantified, and supporting evidence cannot be attached to records yet.',
  },
];

export function GasVentingPage() {
  return (
    <ProductPageFrame page={PAGE}>
      <PageIntro
        name={PAGE.name}
        eyebrow="Gas-venting emissions"
        title={
          <>
            Venting is not flaring. Flame never{' '}
            <em className="text-oxide-on-dark">treats it as one.</em>
          </>
        }
        lede="Vented gas is released without burning, so its methane reaches the atmosphere as methane. Flame records venting as its own activity, calculates it with its own route, and reports it apart from flaring."
      />
      <PageSection
        id="difference"
        eyebrow="Why it is separate"
        heading="Different physics, different arithmetic."
        intro={
          <>
            The venting route is written down in the same public methodology as the flaring routes:{' '}
            <TextLink to="/methodology">read the methodology</TextLink>.
          </>
        }
      >
        <FactList facts={DIFFERENCES} label="How venting differs from flaring" />
      </PageSection>
      <PageSection
        id="same"
        eyebrow="What stays the same"
        heading="The same discipline as every other record."
        bordered
      >
        <FactList facts={SAME} label="What venting shares with flaring" />
      </PageSection>
      <Limits id="venting-limits" heading="Where venting accounting stops today." items={LIMITS} />
    </ProductPageFrame>
  );
}
