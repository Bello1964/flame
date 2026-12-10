import {
  ENQUIRY_RETENTION_MONTHS,
  PRIVACY_NOTICE_VERSION,
  type EnquiryDto,
  type EnquirySummaryDto,
} from '@flame/shared';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { notFound } from '../../lib/errors.js';
import { recordAudit } from '../audit/audit.service.js';
import { enqueueEmail } from '../email/outbox.js';
import type { EnquiryCreate, EnquiryListQuery } from './enquiries.schemas.js';

const EXCERPT_LENGTH = 160;
/** Enquiries deleted per transaction by the retention job. */
const PURGE_BATCH = 200;
/** What an erased email's recipient becomes: no address outlives its enquiry. */
export const ERASED_RECIPIENT = 'erased@invalid';
const HOUR_MS = 3_600_000;

/**
 * Erases every trace of the enquiries' emails (content and both addresses), cancels any not
 * yet sent, then deletes the enquiries. The foreign key clears the outbox link.
 */
async function eraseAndDelete(tx: Prisma.TransactionClient, ids: string[]): Promise<number> {
  await tx.emailOutbox.updateMany({
    where: { enquiryId: { in: ids } },
    data: { payload: { erased: true }, recipient: ERASED_RECIPIENT },
  });
  await tx.emailOutbox.updateMany({
    where: { enquiryId: { in: ids }, status: { in: ['PENDING', 'SENDING'] } },
    data: { status: 'CANCELLED', claimedAt: null, lastError: 'Enquiry deleted' },
  });
  const result = await tx.enquiry.deleteMany({ where: { id: { in: ids } } });
  return result.count;
}

/** The moment an enquiry received at `receivedAt` is due for deletion. */
export function retentionDeadline(receivedAt: Date): Date {
  const due = new Date(receivedAt);
  // Month arithmetic in UTC; a day that doesn't exist (31st, 29 February) rolls forward,
  // so an enquiry is never deleted early.
  due.setUTCMonth(due.getUTCMonth() + ENQUIRY_RETENTION_MONTHS);
  return due;
}

const withReader = {
  readBy: { select: { id: true, name: true } },
} satisfies Prisma.EnquiryInclude;

type EnquiryRow = Prisma.EnquiryGetPayload<{ include: typeof withReader }>;

function toDto(row: EnquiryRow): EnquiryDto {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    organisation: row.organisation,
    jobTitle: row.jobTitle,
    phone: row.phone,
    message: row.message,
    privacyNoticeVersion: row.privacyNoticeVersion,
    receivedAt: row.createdAt.toISOString(),
    readAt: row.readAt?.toISOString() ?? null,
    readBy: row.readBy,
    deleteAfter: row.deleteAfter.toISOString(),
  };
}

function excerpt(message: string): string {
  const flat = message.replace(/\s+/g, ' ').trim();
  return flat.length <= EXCERPT_LENGTH ? flat : `${flat.slice(0, EXCERPT_LENGTH - 1)}…`;
}

/**
 * Contact-form enquiries (ARCHITECTURAL_WORKFLOW.md §7.4). Platform-level: they belong to
 * no organisation, and every method runs in system scope (the callers set it).
 */
export class EnquiriesService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly options: {
      notifyEmail: string | null;
      webOrigin: string;
      /**
       * Receipts sent to senders per rolling hour, across all addresses. Past it the
       * enquiry is still stored and notified, but no receipt is queued, so the form cannot
       * be used to send email in volume.
       */
      maxReceiptsPerHour: number;
    },
  ) {}

  /**
   * Stores an enquiry and queues, in the same transaction, the notification (when an
   * address is configured) and the sender's receipt. The audit entry names the enquiry
   * only: no personal data, and no IP address, goes into the append-only log.
   */
  async create(input: EnquiryCreate, now = new Date()): Promise<{ id: string }> {
    return this.prisma.$transaction(async (tx) => {
      const enquiry = await tx.enquiry.create({
        data: {
          name: input.name,
          email: input.email,
          organisation: input.organisation,
          jobTitle: input.jobTitle,
          phone: input.phone,
          message: input.message,
          privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
          createdAt: now,
          deleteAfter: retentionDeadline(now),
        },
        select: { id: true },
      });
      const receivedAt = now.toISOString();
      if (this.options.notifyEmail) {
        await enqueueEmail(
          tx,
          this.options.notifyEmail,
          {
            template: 'ENQUIRY_NOTIFICATION',
            payload: {
              name: input.name,
              email: input.email,
              organisation: input.organisation,
              jobTitle: input.jobTitle,
              phone: input.phone,
              message: input.message,
              receivedAt,
              link: `${this.options.webOrigin}/admin/enquiries/${enquiry.id}`,
            },
          },
          { enquiryId: enquiry.id },
        );
      }
      const recentReceipts = await tx.emailOutbox.count({
        where: {
          template: 'ENQUIRY_RECEIVED',
          createdAt: { gt: new Date(now.getTime() - HOUR_MS) },
        },
      });
      const receipted = recentReceipts < this.options.maxReceiptsPerHour;
      if (receipted) {
        await enqueueEmail(
          tx,
          input.email,
          { template: 'ENQUIRY_RECEIVED', payload: { receivedAt } },
          { enquiryId: enquiry.id },
        );
      }
      await recordAudit(tx, {
        action: 'enquiry.received',
        entityType: 'enquiry',
        entityId: enquiry.id,
        metadata: { notified: this.options.notifyEmail !== null, receipted },
      });
      return enquiry;
    });
  }

  /** The inbox, newest first. */
  async list(query: EnquiryListQuery): Promise<{ items: EnquirySummaryDto[]; total: number }> {
    const [rows, total] = await Promise.all([
      this.prisma.enquiry.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.enquiry.count(),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        organisation: row.organisation,
        excerpt: excerpt(row.message),
        receivedAt: row.createdAt.toISOString(),
        readAt: row.readAt?.toISOString() ?? null,
      })),
      total,
    };
  }

  /** One enquiry. The first time a Platform Administrator opens it is recorded and audited. */
  async get(id: string, readerId: string, ipAddress: string | null): Promise<EnquiryDto> {
    return this.prisma.$transaction(async (tx) => {
      const marked = await tx.enquiry.updateMany({
        where: { id, readAt: null },
        data: { readAt: new Date(), readById: readerId },
      });
      if (marked.count === 1) {
        await recordAudit(tx, {
          actorUserId: readerId,
          action: 'enquiry.read',
          entityType: 'enquiry',
          entityId: id,
          ipAddress,
        });
      }
      const row = await tx.enquiry.findUnique({ where: { id }, include: withReader });
      if (!row) throw notFound('Enquiry not found');
      return toDto(row);
    });
  }

  /**
   * Deletes one enquiry before its deadline, at the sender's request (an erasure request
   * under the privacy notice), with its emails' content and addresses. Audited with the
   * administrator who did it; the audit entry holds no personal data.
   */
  async deleteOnRequest(id: string, actorUserId: string, ipAddress: string | null): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      if ((await eraseAndDelete(tx, [id])) === 0) throw notFound('Enquiry not found');
      await recordAudit(tx, {
        actorUserId,
        action: 'enquiry.deleted_on_request',
        entityType: 'enquiry',
        entityId: id,
        ipAddress,
      });
    });
  }

  /**
   * Retention: deletes enquiries whose deleteAfter has passed, with their emails' content
   * and addresses (eraseAndDelete). Returns how many were deleted; each batch is audited
   * with its count only.
   */
  async purgeExpired(now = new Date()): Promise<number> {
    let deleted = 0;
    for (;;) {
      const count = await this.prisma.$transaction(async (tx) => {
        const due = await tx.enquiry.findMany({
          where: { deleteAfter: { lte: now } },
          orderBy: { deleteAfter: 'asc' },
          take: PURGE_BATCH,
          select: { id: true },
        });
        if (due.length === 0) return 0;
        // Nothing personal is left behind, and anything not yet sent is never sent now.
        const count = await eraseAndDelete(
          tx,
          due.map((e) => e.id),
        );
        await recordAudit(tx, {
          action: 'enquiry.deleted_by_retention',
          entityType: 'enquiry',
          metadata: { count, retentionMonths: ENQUIRY_RETENTION_MONTHS },
        });
        return count;
      });
      deleted += count;
      if (count < PURGE_BATCH) return deleted;
    }
  }
}
