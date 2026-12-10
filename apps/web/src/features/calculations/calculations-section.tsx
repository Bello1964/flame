import { Link } from 'react-router';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type {
  ActivityRecordDto,
  ActivityRecordStatus,
  CalculationPreviewDto,
  EfficiencySource,
} from '@flame/shared';
import { EmptyState, ErrorState } from '@/components/page-state';
import { TableSkeleton } from '@/components/skeletons';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime, formatDecimal } from '@/lib/format';
import { SectionHeader } from '@/features/hierarchy/record-detail';
import { useOrganisation } from '@/features/organisations/organisation-context';
import { useCalculationPreview, useRecordCalculations } from './api';
import { CalculationStatusBadge, DataQualityBadge } from './badges';
import { ROUTE_LABELS } from './labels';

/** Statuses in which the record can still reach approval, so its calculation is previewed. */
const BEFORE_APPROVAL: ActivityRecordStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'NEEDS_CORRECTION',
  'AWAITING_APPROVAL',
];

const EFFICIENCY_LABELS: Record<EfficiencySource, string> = {
  FLARE_RECORD: 'The flare’s tested or vendor value',
  METHODOLOGY_DEFAULT: 'Methodology default',
};

function Figure({ label, value, unit }: { label: string; value: string | null; unit: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-mono text-sm tabular-nums" title={value ? `Exact: ${value}` : undefined}>
        {value === null ? 'Not applicable' : `${formatDecimal(value, 3)} ${unit}`}
      </dd>
    </div>
  );
}

function PreviewBody({
  preview,
  record,
}: {
  preview: CalculationPreviewDto;
  record: ActivityRecordDto;
}) {
  const { organisationId } = useOrganisation();
  if (!preview.ready) {
    return (
      <div
        role="status"
        className="space-y-2 rounded-md border border-warning/50 bg-warning/10 p-4 text-sm"
      >
        <p className="flex items-start gap-2 font-medium">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          This record can’t be submitted or approved until its calculation has everything it needs:
        </p>
        <ul className="list-disc space-y-1 pl-10">
          {preview.missing.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <p className="pl-6 text-muted-foreground">
          Gas analyses, flare efficiency and flare service are kept on the{' '}
          <Link
            to={`/o/${organisationId}/flare-sources/${record.flareSource.id}`}
            className="text-primary underline-offset-4 hover:underline"
          >
            flare source {record.flareSource.name}
          </Link>
          .
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-4 rounded-md border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="size-4 text-success" aria-hidden />
          Ready: calculated and approved with this record when it is approved
        </p>
        <DataQualityBadge quality={preview.dataQuality} />
      </div>
      <p
        className="font-mono text-2xl tabular-nums"
        title={`Exact: ${preview.results.co2eTonnes} tCO₂e`}
      >
        {formatDecimal(preview.results.co2eTonnes, 3)}{' '}
        <span className="text-base text-muted-foreground">tCO₂e</span>
      </p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Figure label="CO₂" value={preview.results.co2Tonnes} unit="t" />
        <Figure label="CH₄" value={preview.results.ch4Tonnes} unit="t" />
        <Figure label="N₂O" value={preview.results.n2oTonnes} unit="t" />
      </dl>
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">Method</dt>
          <dd>{ROUTE_LABELS[preview.route]}</dd>
        </div>
        {preview.efficiencySource && (
          <div>
            <dt className="text-xs text-muted-foreground">Flare efficiency</dt>
            <dd>{EFFICIENCY_LABELS[preview.efficiencySource]}</dd>
          </div>
        )}
        <div>
          <dt className="text-xs text-muted-foreground">Methodology</dt>
          <dd>
            <Link
              to={`/o/${organisationId}/methodology/editions/${preview.edition.id}`}
              className="text-primary underline-offset-4 hover:underline"
            >
              Edition {preview.edition.edition}
            </Link>
          </dd>
        </div>
      </dl>
      {preview.qualityReasons.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {preview.qualityReasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        A preview from the data on file now; if an input changes before approval, the figures change
        with it. This is an emissions figure, not a carbon credit.
      </p>
    </div>
  );
}

function CalculationPreview({ record }: { record: ActivityRecordDto }) {
  const { organisationId } = useOrganisation();
  const preview = useCalculationPreview(organisationId, record.id);
  return (
    <section className="space-y-3">
      <SectionHeader
        title="Emissions calculation"
        description="Every record carries what its calculation needs. The calculation is created and approved in the same step as the record, with the methodology edition and every number it used."
      />
      {preview.isPending ? (
        <TableSkeleton columns={3} rows={1} label="Loading the calculation preview" />
      ) : preview.isError ? (
        <ErrorState
          title="Could not load the calculation preview"
          error={preview.error}
          onRetry={() => void preview.refetch()}
        />
      ) : (
        <PreviewBody preview={preview.data} record={record} />
      )}
    </section>
  );
}

/** Emissions calculations of one activity record, newest version first. */
export function CalculationsSection({ record }: { record: ActivityRecordDto }) {
  const { organisationId: orgId } = useOrganisation();
  const relevant = record.status === 'APPROVED' || record.status === 'SUPERSEDED';
  const calcs = useRecordCalculations(orgId, record.id, relevant);
  if (BEFORE_APPROVAL.includes(record.status)) return <CalculationPreview record={record} />;
  if (!relevant) return null;

  return (
    <section className="space-y-3">
      <SectionHeader
        title="Emissions calculations"
        description="Each version records the methodology edition and every number it used. Only approved calculations count."
      />
      {calcs.isPending ? (
        <TableSkeleton columns={5} rows={1} label="Loading calculations" />
      ) : calcs.isError ? (
        <ErrorState
          title="Could not load calculations"
          error={calcs.error}
          onRetry={() => void calcs.refetch()}
        />
      ) : calcs.data.length === 0 ? (
        <EmptyState
          title="No calculation"
          description="This record was approved before calculations were created with approval (December 2026). Revise it to have it calculated: the approved revision gets its calculation."
        />
      ) : (
        <div className="rounded-md border bg-card">
          <Table>
            <caption className="sr-only">Calculation versions, newest first.</caption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Version</TableHead>
                <TableHead className="text-right">tCO₂e</TableHead>
                <TableHead className="hidden md:table-cell">Method</TableHead>
                <TableHead className="hidden sm:table-cell">Basis</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Methodology</TableHead>
                <TableHead className="hidden lg:table-cell">Calculated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {calcs.data.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link to={`/o/${orgId}/calculations/${c.id}`} className="row-link">
                      Version {c.version}
                    </Link>
                  </TableCell>
                  <TableCell
                    className="text-right tabular-nums"
                    title={`Exact: ${c.results.co2eTonnes} tCO₂e`}
                  >
                    {formatDecimal(c.results.co2eTonnes, 3)}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{ROUTE_LABELS[c.route]}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <DataQualityBadge quality={c.dataQuality} />
                  </TableCell>
                  <TableCell>
                    <CalculationStatusBadge status={c.status} />
                    {c.approvedWithRecord && (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        With the record
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <Link
                      to={`/o/${orgId}/methodology/editions/${c.edition.id}`}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      Edition {c.edition.edition}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">
                    {formatDateTime(c.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
