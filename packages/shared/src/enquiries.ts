/**
 * Enquiries from the public contact form (/contact, SEO PR C2). Stored for
 * ENQUIRY_RETENTION_MONTHS, then deleted by a daily job; readable only by Platform
 * Administrators. Rules: docs/architecture/ARCHITECTURAL_WORKFLOW.md §7.4.
 */

/** How long an enquiry is kept, as the privacy notice states. */
export const ENQUIRY_RETENTION_MONTHS = 24;

/**
 * The version of the privacy notice a sender agrees to. Stored with each enquiry; change
 * it whenever the notice's text changes.
 */
export const PRIVACY_NOTICE_VERSION = '2026-12-10-draft-4';

/** Maximum lengths, the same in the form, the API and the database. */
export const ENQUIRY_LIMITS = {
  name: 200,
  email: 320,
  organisation: 200,
  jobTitle: 200,
  phone: 40,
  messageMin: 10,
  messageMax: 5000,
} as const;

/** POST /enquiries. `website` is a honeypot: people leave it empty, form-filling bots don't. */
export interface EnquiryCreateInput {
  name: string;
  email: string;
  organisation: string;
  jobTitle?: string | null;
  phone?: string | null;
  message: string;
  /** Must be true: the sender has read the privacy notice. */
  privacyAccepted: true;
  website?: string;
}

export interface EnquiryDto {
  id: string;
  name: string;
  email: string;
  organisation: string;
  jobTitle: string | null;
  phone: string | null;
  message: string;
  privacyNoticeVersion: string;
  receivedAt: string;
  /** When a Platform Administrator first opened it, and who; null until then. */
  readAt: string | null;
  readBy: { id: string; name: string } | null;
  /** When the daily job deletes it. */
  deleteAfter: string;
}

/** One row of the inbox: the message is shortened. */
export interface EnquirySummaryDto {
  id: string;
  name: string;
  email: string;
  organisation: string;
  excerpt: string;
  receivedAt: string;
  readAt: string | null;
}
