import { createHash } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { DataResponse, EnquiryDto, EnquirySummaryDto, ListResponse } from '@flame/shared';
import type { AppConfig } from '../../config/env.js';
import { withSystemScope } from '../../lib/db-scope.js';
import { AppError } from '../../lib/errors.js';
import { authOf, parse } from '../../lib/request.js';
import { requireAuth } from '../../middleware/authenticate.js';
import { one } from '../activity/activity.routes.js';
import { requirePlatformAdmin } from '../platform-admin/platform-admin.routes.js';
import type { EnquiriesService } from './enquiries.service.js';
import {
  enquiryCreateSchema,
  enquiryListQuerySchema,
  enquiryParamSchema,
} from './enquiries.schemas.js';

const tooMany: RequestHandler = (_req, _res, next) => {
  next(new AppError(429, 'RATE_LIMITED', 'Too many messages. Try again later.'));
};

/** Providers that ignore dots in the local part of an address. */
const DOTLESS_DOMAINS = new Set(['gmail.com', 'googlemail.com']);

/**
 * The mailbox an address reaches, as far as can be told: lower case, without a +tag, and
 * without dots where the provider ignores them. Used only as a rate-limit key.
 */
export function mailboxKey(email: string): string {
  const address = email.trim().toLowerCase();
  const at = address.lastIndexOf('@');
  if (at < 1) return address;
  let [local = ''] = address.slice(0, at).split('+');
  const domain = address.slice(at + 1);
  if (DOTLESS_DOMAINS.has(domain)) local = local.replaceAll('.', '');
  return `${local}@${domain}`;
}

/** The sender address as the limiter sees it: hashed, so no address is held in memory. */
function senderKey(body: unknown): string {
  const email =
    typeof body === 'object' && body !== null && 'email' in body && typeof body.email === 'string'
      ? mailboxKey(body.email)
      : '';
  return `enquiry-email:${createHash('sha256').update(email).digest('hex')}`;
}

/**
 * POST /enquiries: the public contact form (ARCHITECTURAL_WORKFLOW.md §7.4). CSRF as for
 * the other public forms: a foreign Origin is rejected, and a request carrying a session
 * must send its X-CSRF-Token. Limited per client IP, and per sender address so the receipt
 * cannot be used to flood someone's inbox.
 */
export function publicEnquiriesRouter(enquiries: EnquiriesService, config: AppConfig): Router {
  const router = Router();
  const { windowMs, maxPerIp, maxPerEmail } = config.enquiries.rateLimit;
  const defaults = {
    windowMs,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: tooMany,
  } as const;

  router.post(
    '/',
    rateLimit({ ...defaults, limit: maxPerIp }),
    // Only accepted messages count against an address, so nobody can use up someone
    // else's allowance with requests that fail validation.
    rateLimit({
      ...defaults,
      limit: maxPerEmail,
      keyGenerator: (req) => senderKey(req.body),
      skipFailedRequests: true,
    }),
    async (req, res) => {
      const input = parse(enquiryCreateSchema, req.body);
      // A filled honeypot is a bot: answer exactly as for a person, and keep nothing.
      if (input.website) {
        req.log.info('Contact form honeypot filled; enquiry discarded');
      } else {
        await withSystemScope('enquiry-form', () => enquiries.create(input));
      }
      const body: DataResponse<{ received: true }> = one({ received: true });
      res.status(202).json(body);
    },
  );

  return router;
}

/** Mounted at /admin/enquiries: the Platform Administrator inbox. */
export function adminEnquiriesRouter(enquiries: EnquiriesService): Router {
  const router = Router();
  router.use(requireAuth, requirePlatformAdmin);
  // Enquiries belong to no organisation: system scope, only after the administrator check.
  router.use((_req, _res, next) => {
    void withSystemScope('platform-admin', next);
  });

  router.get('/', async (req, res) => {
    const query = parse(enquiryListQuerySchema, req.query);
    const { items, total } = await enquiries.list(query);
    const body: ListResponse<EnquirySummaryDto> = {
      data: items,
      meta: { page: query.page, pageSize: query.pageSize, total },
    };
    res.json(body);
  });

  router.get('/:enquiryId', async (req, res) => {
    const { enquiryId } = parse(enquiryParamSchema, req.params);
    const body: DataResponse<EnquiryDto> = one(
      await enquiries.get(enquiryId, authOf(req).userId, req.ip ?? null),
    );
    res.json(body);
  });

  // An erasure request from the sender: deleted now rather than at the end of retention.
  router.delete('/:enquiryId', async (req, res) => {
    const { enquiryId } = parse(enquiryParamSchema, req.params);
    await enquiries.deleteOnRequest(enquiryId, authOf(req).userId, req.ip ?? null);
    res.status(204).end();
  });

  return router;
}
