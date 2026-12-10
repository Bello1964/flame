import { z } from 'zod';
import { ENQUIRY_LIMITS as L } from '@flame/shared';
import { emailSchema } from '../organisations/members.schemas.js';

/** Text with surrounding spaces removed; an empty optional field is stored as null. */
const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

/** POST /enquiries (the public contact form). */
export const enquiryCreateSchema = z.strictObject({
  name: text(L.name).min(1),
  email: emailSchema,
  organisation: text(L.organisation).min(1),
  jobTitle: optionalText(L.jobTitle),
  phone: optionalText(L.phone).refine((v) => v === null || /^[0-9+()\-.\s]{5,}$/.test(v), {
    message: 'Use digits, spaces and + ( ) - . only',
  }),
  message: text(L.messageMax).min(L.messageMin),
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
