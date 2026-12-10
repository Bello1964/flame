import { z } from 'zod';
import { ENQUIRY_LIMITS as L } from '@flame/shared';
import { emailSchema } from '../organisations/members.schemas.js';

/**
 * Control characters, and the bidirectional overrides that can make text display as
 * something else. Single-line fields allow none; the message allows line breaks and tabs.
 */
// eslint-disable-next-line no-control-regex -- matching control characters is the point
const SINGLE_LINE_FORBIDDEN = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/;
const MULTI_LINE_FORBIDDEN =
  // eslint-disable-next-line no-control-regex -- as above
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/;
const PLAIN = { message: 'Remove control or formatting characters' };

/** Text with surrounding spaces removed. */
const text = (max: number, min: number, forbidden = SINGLE_LINE_FORBIDDEN) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((v) => !forbidden.test(v), PLAIN);
/** Optional text: an empty field is stored as null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((v) => !SINGLE_LINE_FORBIDDEN.test(v), PLAIN)
    .nullish()
    .transform((v) => (v ? v : null));

/** POST /enquiries (the public contact form). */
export const enquiryCreateSchema = z.strictObject({
  name: text(L.name, 1),
  email: emailSchema,
  organisation: text(L.organisation, 1),
  jobTitle: optionalText(L.jobTitle),
  phone: optionalText(L.phone).refine((v) => v === null || /^[0-9+()\-.\s]{5,}$/.test(v), {
    message: 'Use digits, spaces and + ( ) - . only',
  }),
  message: text(L.messageMax, L.messageMin, MULTI_LINE_FORBIDDEN),
  privacyAccepted: z.literal(true, 'You must agree to the privacy notice'),
  /** Honeypot: hidden from people, so anything in it marks a bot. */
  website: z.string().max(500).optional(),
});
export type EnquiryCreate = z.output<typeof enquiryCreateSchema>;

export const enquiryListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type EnquiryListQuery = z.output<typeof enquiryListQuerySchema>;

export const enquiryParamSchema = z.object({ enquiryId: z.uuid() });
