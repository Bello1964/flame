import { beforeEach, describe, expect, it } from 'vitest';
import {
  CALCULATION_CHANGED_CODE,
  RECORD_INCOMPLETE_CODE,
  type ActivityRecordDto,
  type CalculationDto,
  type CalculationPreviewDto,
} from '@flame/shared';
import {
  CSRF_HEADER,
  addMember,
  calculationInputsFor,
  createOrganisation,
  createUser,
  login,
  makeApp,
  ownerPrisma,
  prisma,
  resetDatabase,
  type LoggedIn,
} from '../../test/context.js';
import type { Role } from '../../generated/prisma/client.js';

/*
 * Complete records (decision 2026-12-10, ARCHITECTURAL_WORKFLOW.md §7.1 and §8.1): a record
 * can't be submitted or approved while anything its calculation needs is missing, and its
 * approval creates the calculation, approved with it.
 */

const app = makeApp();
const base = (orgId: string) => `/api/v1/organisations/${orgId}`;

function post(user: LoggedIn, path: string, body: object = {}) {
  return user.agent.post(path).set(CSRF_HEADER, user.csrfToken).send(body);
}

interface World {
  org: string;
  owner: LoggedIn;
  entry: LoggedIn;
  reviewer: LoggedIn;
  approver: LoggedIn;
  /** Has a gas analysis, a production service and an approved methodology. */
  ready: string;
  /** Has nothing on file. */
  bare: string;
}
let w: World;

async function member(email: string, orgId: string, roles: Role[]) {
  const user = await createUser(email);
  await addMember(user.id, orgId, roles);
  return login(app, email);
}

async function source(code: string) {
  const f = await post(w.owner, `${base(w.org)}/facilities`, { name: `F ${code}`, code });
  const a = await post(w.owner, `${base(w.org)}/assets`, {
    facilityId: f.body.data.id,
    name: `A ${code}`,
    code,
  });
  const s = await post(w.owner, `${base(w.org)}/flare-sources`, {
    assetId: a.body.data.id,
    name: `S ${code}`,
    code,
  });
  expect(s.status).toBe(201);
  return s.body.data.id as string;
}

async function create(flareSourceId: string, overrides: Record<string, unknown> = {}) {
  const res = await post(w.entry, `${base(w.org)}/activity-records`, {
    flareSourceId,
    kind: 'DAILY',
    periodStart: '2026-03-02',
    activityType: 'ROUTINE_FLARING',
    totalVolume: { value: '2', unit: 'MMSCF' },
    referenceTemperature: { value: '15', unit: 'CELSIUS' },
    referencePressure: { value: '101.325', unit: 'KPA_ABS' },
    measurementBasis: 'MEASURED',
    measurementMethod: 'METERED',
    ...overrides,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.data as ActivityRecordDto;
}

const act = (user: LoggedIn, id: string, action: string, body: object = {}) =>
  post(user, `${base(w.org)}/activity-records/${id}/${action}`, body);

async function ok(user: LoggedIn, id: string, action: string) {
  const res = await act(user, id, action);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
}

async function toAwaitingApproval(id: string) {
  await ok(w.entry, id, 'submit');
  await ok(w.reviewer, id, 'start-review');
  await ok(w.reviewer, id, 'forward');
}

async function preview(id: string) {
  const res = await w.entry.agent.get(`${base(w.org)}/activity-records/${id}/calculation-preview`);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data as CalculationPreviewDto;
}

async function calculations(id: string) {
  const res = await w.entry.agent.get(`${base(w.org)}/activity-records/${id}/calculations`);
  expect(res.status).toBe(200);
  return res.body.data as CalculationDto[];
}

beforeEach(async () => {
  await resetDatabase();
  const org = await createOrganisation('org-a');
  const owner = await member('owner@example.com', org.id, ['ORGANISATION_OWNER']);
  w = {
    org: org.id,
    owner,
    entry: await member('entry@example.com', org.id, ['DATA_ENTRY_OFFICER']),
    reviewer: await member('reviewer@example.com', org.id, ['REVIEWER']),
    approver: await member('approver@example.com', org.id, ['APPROVER']),
    ready: '',
    bare: '',
  };
  w.ready = await source('READY');
  await calculationInputsFor(w.org, w.ready, owner.session.user.id);
  w.bare = await source('BARE');
});

describe('submitting an incomplete record', () => {
  it('is refused with the list of what its calculation still needs', async () => {
    const r = await create(w.bare);
    const res = await act(w.entry, r.id, 'submit');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe(RECORD_INCOMPLETE_CODE);
    expect(res.body.error.details.missing).toEqual([
      'A gas analysis for this flare source valid from 2026-03-02 or earlier',
      'The flare source marked as production or refinery service, so the right default efficiency applies',
    ]);
    // The draft is kept as it was, and the preview shows the same list.
    expect((await prisma.activityRecord.findUniqueOrThrow({ where: { id: r.id } })).status).toBe(
      'DRAFT',
    );
    expect(await preview(r.id)).toEqual({ ready: false, missing: res.body.error.details.missing });
  });

  it('needs a volume: a rate without operating hours cannot be calculated', async () => {
    const r = await create(w.ready, {
      totalVolume: null,
      averageRate: { value: '0.25', unit: 'MMSCF_PER_DAY' },
    });
    const res = await act(w.entry, r.id, 'submit');
    expect(res.status).toBe(409);
    expect(res.body.error.details.missing).toEqual([
      'A volume on the activity record (a total volume, or a rate with actual operating hours)',
    ]);
  });

  it('cannot be an other gas release, which no approved methodology covers', async () => {
    const r = await create(w.ready, {
      activityType: 'OTHER_RELEASE',
      otherTypeDescription: 'Relief valve lift',
    });
    const res = await act(w.entry, r.id, 'submit');
    expect(res.status).toBe(409);
    expect(res.body.error.details.missing[0]).toMatch(/other gas releases/);
  });

  it('refuses a gas analysis that changes part-way through the period', async () => {
    const r = await create(w.ready, { kind: 'PERIOD', periodEnd: '2026-03-31' });
    const analysis = await post(
      w.entry,
      `${base(w.org)}/flare-sources/${w.ready}/gas-compositions`,
      {
        validFrom: '2026-03-15',
        sampleDate: '2026-03-14',
        sampleReference: 'LAB-2',
        components: {
          methane: '80',
          ethane: '10',
          propane: '4',
          isoButane: '1',
          normalButane: '1',
          isoPentane: '0',
          normalPentane: '0',
          hexanesPlus: '0',
          carbonDioxide: '2',
          nitrogen: '2',
          hydrogenSulphide: '0',
          otherInerts: '0',
        },
      },
    );
    expect(analysis.status, JSON.stringify(analysis.body)).toBe(201);
    const res = await act(w.entry, r.id, 'submit');
    expect(res.status).toBe(409);
    expect(res.body.error.details.missing[0]).toMatch(/single gas analysis for the whole period/);
  });
});

describe('approving a complete record', () => {
  it('creates its calculation, approved with it, exactly as previewed', async () => {
    const r = await create(w.ready);
    const before = await preview(r.id);
    expect(before.ready).toBe(true);
    if (!before.ready) return;
    expect(before).toMatchObject({
      route: 'COMPOSITION_FLARING',
      efficiencySource: 'METHODOLOGY_DEFAULT',
      dataQuality: 'ESTIMATED',
    });
    expect(Number(before.results.co2eTonnes)).toBeGreaterThan(0);

    await toAwaitingApproval(r.id);
    await ok(w.approver, r.id, 'approve');

    const [calc, ...others] = await calculations(r.id);
    expect(others).toEqual([]);
    expect(calc).toMatchObject({
      version: 1,
      status: 'APPROVED',
      approvedWithRecord: true,
      route: before.route,
      efficiencySource: before.efficiencySource,
      dataQuality: before.dataQuality,
      qualityReasons: before.qualityReasons,
      results: before.results,
      approval: { byName: 'approver' },
      createdBy: { name: 'approver' },
      availableActions: [],
    });
    const record = await prisma.activityRecord.findUniqueOrThrow({ where: { id: r.id } });
    const stored = await prisma.calculation.findUniqueOrThrow({ where: { id: calc!.id } });
    expect(stored.approvedAt).toEqual(record.approvedAt);
    expect(stored.approvedById).toBe(record.approvedById);

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'calculation.approved_with_record', entityId: calc!.id },
    });
    expect(audit.metadata).toMatchObject({ activityRecordId: r.id, version: 1 });
  });

  it('uses the flare’s own tested efficiency when one covers the period', async () => {
    const e = await post(w.entry, `${base(w.org)}/flare-sources/${w.ready}/flare-efficiencies`, {
      validFrom: '2026-01-01',
      basis: 'MEASURED_TEST',
      testDate: '2025-12-15',
      combustionEfficiencyPercent: '99',
      uncombustedMethanePercent: '1',
      sourceReference: 'TEST-2025-12',
    });
    expect(e.status, JSON.stringify(e.body)).toBe(201);
    const r = await create(w.ready);
    const p = await preview(r.id);
    expect(p).toMatchObject({
      ready: true,
      efficiencySource: 'FLARE_RECORD',
      dataQuality: 'MEASURED_BASIS',
    });
  });

  it('is refused, and nothing is approved, when an input was withdrawn after submission', async () => {
    const r = await create(w.ready);
    await toAwaitingApproval(r.id);
    const analysis = await prisma.gasComposition.findFirstOrThrow({
      where: { flareSourceId: w.ready },
    });
    const withdrawn = await post(
      w.entry,
      `${base(w.org)}/gas-compositions/${analysis.id}/withdraw`,
      {
        reason: 'Wrong sample',
      },
    );
    expect(withdrawn.status, JSON.stringify(withdrawn.body)).toBe(200);

    const res = await act(w.approver, r.id, 'approve');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe(RECORD_INCOMPLETE_CODE);
    expect((await prisma.activityRecord.findUniqueOrThrow({ where: { id: r.id } })).status).toBe(
      'AWAITING_APPROVAL',
    );
    expect(await calculations(r.id)).toEqual([]);
  });

  it('gives an approved revision its own calculation; the original keeps its own', async () => {
    const r = await create(w.ready);
    await toAwaitingApproval(r.id);
    await ok(w.approver, r.id, 'approve');
    const revised = await act(w.entry, r.id, 'revise');
    expect(revised.status, JSON.stringify(revised.body)).toBe(201);
    const revision = revised.body.data as ActivityRecordDto;
    await toAwaitingApproval(revision.id);
    await ok(w.approver, revision.id, 'approve');

    expect((await calculations(revision.id)).map((c) => c.status)).toEqual(['APPROVED']);
    const [original] = await calculations(r.id);
    expect(original).toMatchObject({ status: 'APPROVED', activityRevised: true });
  });
});

describe('approving what was forwarded', () => {
  it('keeps the calculation basis with the forward, and refuses approval once it changed', async () => {
    const r = await create(w.ready);
    await toAwaitingApproval(r.id);
    const analysis = await prisma.gasComposition.findFirstOrThrow({
      where: { flareSourceId: w.ready },
    });
    const forwarded = await prisma.activityRecordEvent.findFirstOrThrow({
      where: { activityRecordId: r.id, type: 'FORWARDED' },
    });
    expect(forwarded.details).toMatchObject({
      calculation: {
        route: 'COMPOSITION_FLARING',
        gasCompositionId: analysis.id,
        flareEfficiencyId: null,
        efficiencySource: 'METHODOLOGY_DEFAULT',
      },
    });

    // A tested efficiency recorded after the forward changes the figures.
    const e = await post(w.entry, `${base(w.org)}/flare-sources/${w.ready}/flare-efficiencies`, {
      validFrom: '2026-01-01',
      basis: 'MEASURED_TEST',
      testDate: '2025-12-15',
      combustionEfficiencyPercent: '99',
      uncombustedMethanePercent: '1',
      sourceReference: 'TEST-2025-12',
    });
    expect(e.status, JSON.stringify(e.body)).toBe(201);
    const res = await act(w.approver, r.id, 'approve');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe(CALCULATION_CHANGED_CODE);
    expect(res.body.error.details).toMatchObject({
      forwarded: { efficiencySource: 'METHODOLOGY_DEFAULT' },
      now: { efficiencySource: 'FLARE_RECORD', flareEfficiencyId: e.body.data.id },
    });
    expect(await calculations(r.id)).toEqual([]);

    // Returned and reviewed again, it is approved on the new basis.
    expect((await act(w.approver, r.id, 'return', { comment: 'New flare test' })).status).toBe(200);
    await ok(w.entry, r.id, 'submit');
    await ok(w.reviewer, r.id, 'start-review');
    await ok(w.reviewer, r.id, 'forward');
    await ok(w.approver, r.id, 'approve');
    expect((await calculations(r.id))[0]).toMatchObject({ efficiencySource: 'FLARE_RECORD' });
  });

  it('refuses to forward a record whose input was withdrawn during review', async () => {
    const r = await create(w.ready);
    await ok(w.entry, r.id, 'submit');
    await ok(w.reviewer, r.id, 'start-review');
    const analysis = await prisma.gasComposition.findFirstOrThrow({
      where: { flareSourceId: w.ready },
    });
    await post(w.entry, `${base(w.org)}/gas-compositions/${analysis.id}/withdraw`, {
      reason: 'Wrong sample',
    });
    const res = await act(w.reviewer, r.id, 'forward');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe(RECORD_INCOMPLETE_CODE);
  });

  it('lists what is missing for each record a bulk approval refuses', async () => {
    const r = await create(w.ready);
    await toAwaitingApproval(r.id);
    const analysis = await prisma.gasComposition.findFirstOrThrow({
      where: { flareSourceId: w.ready },
    });
    await post(w.entry, `${base(w.org)}/gas-compositions/${analysis.id}/withdraw`, {
      reason: 'Wrong sample',
    });
    const res = await post(w.approver, `${base(w.org)}/activity-records/bulk`, {
      action: 'approve',
      ids: [r.id],
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data).toEqual([
      {
        id: r.id,
        ok: false,
        error: {
          code: RECORD_INCOMPLETE_CODE,
          message: expect.any(String),
          missing: [expect.stringMatching(/gas analysis/)],
        },
      },
    ]);
  });
});

describe('database safeguards', () => {
  it('never lets a record become approved without its calculation, even for the schema owner', async () => {
    const r = await create(w.ready);
    await toAwaitingApproval(r.id);
    const approver = await prisma.user.findUniqueOrThrow({
      where: { email: 'approver@example.com' },
    });
    await expect(
      ownerPrisma.activityRecord.update({
        where: { id: r.id },
        data: { status: 'APPROVED', approvedAt: new Date(), approvedById: approver.id },
      }),
    ).rejects.toThrow(/cannot be approved without its calculation/);
    expect((await prisma.activityRecord.findUniqueOrThrow({ where: { id: r.id } })).status).toBe(
      'AWAITING_APPROVAL',
    );
  });

  it('only lets a calculation be inserted approved by the approval of its record', async () => {
    const r = await create(w.ready);
    await toAwaitingApproval(r.id);
    await ok(w.approver, r.id, 'approve');
    const existing = await prisma.calculation.findFirstOrThrow({
      where: { activityRecordId: r.id },
    });
    const { id: _id, createdAt: _c, updatedAt: _u, ...copy } = existing;
    const entry = await prisma.user.findUniqueOrThrow({ where: { email: 'entry@example.com' } });
    // A second one later, by someone else: the record's approval isn't happening now.
    await expect(
      ownerPrisma.calculation.create({
        data: {
          ...copy,
          version: 2,
          inputs: copy.inputs as object,
          steps: copy.steps as object,
          qualityReasons: copy.qualityReasons as object,
          approvedAt: new Date(),
          approvedById: entry.id,
          createdById: entry.id,
        },
      }),
    ).rejects.toThrow(/created only by that approval/);
  });

  it('allows one calculation approved with each record, resting on active inputs only', async () => {
    const r = await create(w.ready);
    await toAwaitingApproval(r.id);
    await ok(w.approver, r.id, 'approve');
    const existing = await prisma.calculation.findFirstOrThrow({
      where: { activityRecordId: r.id },
    });
    const { id: _id, createdAt: _c, updatedAt: _u, ...copy } = existing;
    // The same approver at the same moment, as if the approval had run twice.
    const second = () =>
      ownerPrisma.calculation.create({
        data: {
          ...copy,
          version: 2,
          inputs: copy.inputs as object,
          steps: copy.steps as object,
          qualityReasons: copy.qualityReasons as object,
        },
      });
    await expect(second()).rejects.toThrow(/calculations_one_with_record|Unique constraint/);
    await post(w.entry, `${base(w.org)}/gas-compositions/${existing.gasCompositionId}/withdraw`, {
      reason: 'Wrong sample',
    });
    await expect(second()).rejects.toThrow(/gas analysis has been withdrawn/);
  });
});
