import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { EnquiryDto, EnquirySummaryDto, ListResponse } from '@flame/shared';
import { PRIVACY_NOTICE_VERSION } from '@flame/shared';
import {
  CSRF_HEADER,
  WEB_ORIGIN,
  addMember,
  appPrisma,
  createOrganisation,
  createUser,
  logger,
  login,
  makeApp,
  ownerPrisma,
  prisma,
  resetDatabase,
  testConfig,
  type LoggedIn,
} from '../../test/context.js';
import { withOrganisationScope, withSystemScope } from '../../lib/db-scope.js';
import { EmailWorker } from '../email/email-worker.js';
import { InMemorySender } from '../email/senders.js';
import { EnquiriesService, retentionDeadline } from './enquiries.service.js';
import { EnquiryRetentionJob } from './retention-job.js';

const app = makeApp();
const API = '/api/v1';

const VALID = {
  name: 'Ada Okafor',
  email: 'Ada@Example.com',
  organisation: 'Delta Energy',
  jobTitle: 'HSE lead',
  phone: '+234 801 234 5678',
  message: 'We flare at three sites and want to try Flame.',
  privacyAccepted: true,
};

const send = (body: object, target = app) =>
  request(target).post(`${API}/enquiries`).set('Origin', WEB_ORIGIN).send(body);

beforeEach(async () => {
  await resetDatabase();
});

describe('the contact form (POST /enquiries)', () => {
  it('stores the enquiry for 24 months and queues the notification and the receipt', async () => {
    const res = await send(VALID);
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ data: { received: true } });

    const [enquiry] = await prisma.enquiry.findMany();
    expect(enquiry).toMatchObject({
      name: 'Ada Okafor',
      email: 'ada@example.com',
      organisation: 'Delta Energy',
      jobTitle: 'HSE lead',
      phone: '+234 801 234 5678',
      privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
      readAt: null,
    });
    expect(enquiry!.deleteAfter).toEqual(retentionDeadline(enquiry!.createdAt));

    const emails = await prisma.emailOutbox.findMany({ orderBy: { template: 'asc' } });
    expect(emails.map((e) => [e.template, e.recipient, e.enquiryId])).toEqual([
      ['ENQUIRY_NOTIFICATION', 'owner@flame.test', enquiry!.id],
      ['ENQUIRY_RECEIVED', 'ada@example.com', enquiry!.id],
    ]);
    expect(emails[0]!.payload).toMatchObject({
      message: VALID.message,
      link: `${WEB_ORIGIN}/admin/enquiries/${enquiry!.id}`,
    });
    // The receipt holds nothing the sender typed.
    expect(Object.keys(emails[1]!.payload as object)).toEqual(['receivedAt']);

    // Audited by id only: no personal data or IP address in the append-only log.
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'enquiry.received' } });
    expect(audit).toMatchObject({ entityId: enquiry!.id, ipAddress: null, actorUserId: null });
    expect(JSON.stringify(audit.metadata)).not.toContain('ada');
  });

  it('stores empty optional fields as null', async () => {
    expect((await send({ ...VALID, jobTitle: '  ', phone: '' })).status).toBe(202);
    expect(await prisma.enquiry.findFirstOrThrow()).toMatchObject({ jobTitle: null, phone: null });
  });

  it('queues no notification when no address is configured', async () => {
    const quiet = makeApp({
      config: { ...testConfig, enquiries: { ...testConfig.enquiries, notifyEmail: null } },
    });
    expect((await send(VALID, quiet)).status).toBe(202);
    const emails = await prisma.emailOutbox.findMany();
    expect(emails.map((e) => e.template)).toEqual(['ENQUIRY_RECEIVED']);
  });

  it.each([
    ['without agreeing to the privacy notice', { privacyAccepted: false }],
    ['without a name', { name: ' ' }],
    ['without an organisation', { organisation: '' }],
    ['with an invalid email', { email: 'not-an-email' }],
    ['with a message under 10 characters', { message: 'Hi there' }],
    ['with a message over 5000 characters', { message: 'x'.repeat(5001) }],
    ['with letters in the phone number', { phone: 'call me maybe' }],
    ['with an unknown field', { budget: 'big' }],
  ])('refuses an enquiry %s', async (_label, change) => {
    const res = await send({ ...VALID, ...change });
    expect(res.status).toBe(400);
    expect(await prisma.enquiry.count()).toBe(0);
  });

  it('answers a filled honeypot like a person, and keeps nothing', async () => {
    const res = await send({ ...VALID, website: 'https://spam.example' });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ data: { received: true } });
    expect(await prisma.enquiry.count()).toBe(0);
    expect(await prisma.emailOutbox.count()).toBe(0);
  });

  it('refuses a request from another site', async () => {
    const res = await request(app)
      .post(`${API}/enquiries`)
      .set('Origin', 'https://evil.example')
      .send(VALID);
    expect(res.status).toBe(403);
    expect(await prisma.enquiry.count()).toBe(0);
  });

  it('limits messages per client IP and per sender address', async () => {
    const limited = makeApp({
      config: {
        ...testConfig,
        enquiries: {
          ...testConfig.enquiries,
          rateLimit: { windowMs: 60_000, maxPerIp: 3, maxPerEmail: 2 },
        },
      },
    });
    expect((await send(VALID, limited)).status).toBe(202);
    expect((await send({ ...VALID, email: ' ADA@example.com ' }, limited)).status).toBe(202);
    // The same address a third time, however it is written.
    const byEmail = await send({ ...VALID, email: 'ada@EXAMPLE.com' }, limited);
    expect(byEmail.status).toBe(429);
    expect(byEmail.body.error.code).toBe('RATE_LIMITED');
    // The IP's fourth request, from a different address.
    expect((await send({ ...VALID, email: 'b@example.com' }, limited)).status).toBe(429);
    expect(await prisma.enquiry.count()).toBe(2);
  });
});

describe('the Platform Administrator inbox', () => {
  let admin: LoggedIn;
  let adminId: string;

  beforeEach(async () => {
    adminId = (await createUser('admin@example.com', { isPlatformAdmin: true })).id;
    admin = await login(app, 'admin@example.com');
    await send(VALID);
    await send({ ...VALID, name: 'Second', email: 'second@example.com', message: 'x'.repeat(300) });
  });

  it('lists enquiries newest first, with an excerpt', async () => {
    const res = await admin.agent.get(`${API}/admin/enquiries`);
    expect(res.status).toBe(200);
    const body = res.body as ListResponse<EnquirySummaryDto>;
    expect(body.meta).toEqual({ page: 1, pageSize: 25, total: 2 });
    expect(body.data.map((e) => e.name)).toEqual(['Second', 'Ada Okafor']);
    expect(body.data[0]!.excerpt).toHaveLength(160);
    expect(body.data[0]!.readAt).toBeNull();
  });

  it('records and audits the first read only', async () => {
    const id = (await prisma.enquiry.findFirstOrThrow({ where: { name: 'Ada Okafor' } })).id;
    const first = await admin.agent.get(`${API}/admin/enquiries/${id}`);
    expect(first.status).toBe(200);
    const dto = (first.body as { data: EnquiryDto }).data;
    expect(dto).toMatchObject({ message: VALID.message, readBy: { id: adminId } });
    expect(dto.readAt).not.toBeNull();
    const again = await admin.agent.get(`${API}/admin/enquiries/${id}`);
    expect((again.body as { data: EnquiryDto }).data.readAt).toBe(dto.readAt);
    expect(await prisma.auditLog.count({ where: { action: 'enquiry.read', entityId: id } })).toBe(
      1,
    );
  });

  it('answers 404 for an unknown enquiry and 400 for a malformed id', async () => {
    const unknown = '019a8f00-0000-7000-8000-000000000001';
    expect((await admin.agent.get(`${API}/admin/enquiries/${unknown}`)).status).toBe(404);
    expect((await admin.agent.get(`${API}/admin/enquiries/nope`)).status).toBe(400);
  });

  it('is closed to everyone else, including organisation Owners', async () => {
    expect((await request(app).get(`${API}/admin/enquiries`)).status).toBe(401);
    const org = await createOrganisation('acme');
    const owner = await createUser('owner@example.com');
    await addMember(owner.id, org.id, ['ORGANISATION_OWNER']);
    const signedIn = await login(app, 'owner@example.com');
    expect((await signedIn.agent.get(`${API}/admin/enquiries`)).status).toBe(403);
  });

  it('cannot be written to through the inbox', async () => {
    const res = await admin.agent
      .post(`${API}/admin/enquiries`)
      .set(CSRF_HEADER, admin.csrfToken)
      .send(VALID);
    expect(res.status).toBe(404);
  });
});

describe('enquiry emails', () => {
  it('erases the sender’s details from the outbox once sent', async () => {
    await send(VALID);
    const sender = new InMemorySender();
    expect(await new EmailWorker(appPrisma, sender, logger).runOnce()).toBe(2);
    const notification = sender.sent.find((e) => e.to === 'owner@flame.test')!;
    expect(notification.text).toContain(VALID.message);
    expect(notification.text).toContain('ada@example.com');
    const receipt = sender.sent.find((e) => e.to === 'ada@example.com')!;
    for (const typed of [VALID.name, VALID.organisation, VALID.message, VALID.phone]) {
      expect(receipt.text).not.toContain(typed);
      expect(receipt.html).not.toContain(typed);
    }
    const rows = await prisma.emailOutbox.findMany();
    expect(rows.map((r) => [r.status, r.payload])).toEqual([
      ['SENT', { erased: true }],
      ['SENT', { erased: true }],
    ]);
  });

  it('escapes what the sender typed in the notification', async () => {
    await send({ ...VALID, name: '<b>Ada</b>', message: '<script>alert(1)</script> hello' });
    const sender = new InMemorySender();
    await new EmailWorker(appPrisma, sender, logger).runOnce();
    const html = sender.sent.find((e) => e.to === 'owner@flame.test')!.html;
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>Ada</b>');
    expect(html).toContain('&lt;script&gt;');
  });
});

describe('retention', () => {
  const service = new EnquiriesService(appPrisma, {
    notifyEmail: 'owner@flame.test',
    webOrigin: WEB_ORIGIN,
  });
  const job = new EnquiryRetentionJob(service, logger);
  const input = {
    ...VALID,
    email: 'ada@example.com',
    jobTitle: null,
    phone: null,
    privacyAccepted: true as const,
  };

  it('keeps enquiries for 24 months to the day, never less', () => {
    expect(retentionDeadline(new Date('2026-12-10T08:00:00Z')).toISOString()).toBe(
      '2028-12-10T08:00:00.000Z',
    );
    // 29 February 2028 + 24 months has no 29 February: it rolls forward, not back.
    expect(retentionDeadline(new Date('2028-02-29T00:00:00Z')).toISOString()).toBe(
      '2030-03-01T00:00:00.000Z',
    );
  });

  it('deletes enquiries past their deadline with their emails’ content, and audits the count', async () => {
    const old = await withSystemScope('test-fixtures', () =>
      service.create(input, new Date('2024-01-01T00:00:00Z')),
    );
    const recent = await withSystemScope('test-fixtures', () => service.create(input));

    expect(await job.runOnce(new Date('2026-12-10T00:00:00Z'))).toBe(1);
    expect((await prisma.enquiry.findMany()).map((e) => e.id)).toEqual([recent.id]);
    // The old enquiry's unsent emails are cancelled and emptied, and no longer linked.
    const orphaned = await prisma.emailOutbox.findMany({ where: { enquiryId: null } });
    expect(orphaned).toHaveLength(2);
    for (const row of orphaned) {
      expect(row.status).toBe('CANCELLED');
      expect(row.payload).toEqual({ erased: true });
    }
    expect(await prisma.emailOutbox.count({ where: { enquiryId: recent.id } })).toBe(2);
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'enquiry.deleted_by_retention' },
    });
    expect(audit.metadata).toEqual({ count: 1, retentionMonths: 24 });
    expect(old.id).not.toBe(recent.id);

    // Nothing more is due: a second run deletes nothing and audits nothing.
    expect(await job.runOnce(new Date('2026-12-10T00:00:00Z'))).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: 'enquiry.deleted_by_retention' } })).toBe(
      1,
    );
  });
});

describe('database safeguards', () => {
  it('hides enquiries from everything but system scope (Row-Level Security)', async () => {
    await send(VALID);
    const org = await createOrganisation('acme');
    expect(await appPrisma.enquiry.count()).toBe(0);
    expect(await withOrganisationScope(org.id, () => appPrisma.enquiry.count())).toBe(0);
    expect(await withSystemScope('test-fixtures', () => appPrisma.enquiry.count())).toBe(1);
  });

  it('keeps an enquiry as it was sent, and its first read once', async () => {
    await send(VALID);
    const reader = await createUser('reader@example.com', { isPlatformAdmin: true });
    const other = await createUser('other@example.com', { isPlatformAdmin: true });
    const { id } = await prisma.enquiry.findFirstOrThrow();
    await expect(
      prisma.enquiry.update({ where: { id }, data: { message: 'Something else entirely' } }),
    ).rejects.toThrow(/kept as it was sent/);
    await prisma.enquiry.update({
      where: { id },
      data: { readAt: new Date(), readById: reader.id },
    });
    await expect(
      prisma.enquiry.update({ where: { id }, data: { readById: other.id } }),
    ).rejects.toThrow(/recorded once/);
    await expect(
      ownerPrisma.$executeRaw`UPDATE enquiries SET "readAt" = NULL, "readById" = NULL`,
    ).rejects.toThrow(/recorded once/);
  });
});
