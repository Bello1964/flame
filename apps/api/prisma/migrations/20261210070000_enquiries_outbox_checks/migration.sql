-- SEO PR C2: the email outbox learns about enquiries. See
-- docs/architecture/ARCHITECTURAL_WORKFLOW.md §7.4.
-- Wrapped so it applies completely or not at all.
BEGIN;

-- An email belongs to at most one of an invitation, a reset link and an enquiry.
-- A cancelled email belongs to one of them and never left the outbox, except that an
-- enquiry's emails lose their link when the enquiry is deleted after its retention
-- period; by then their content has been erased.
ALTER TABLE "email_outbox"
  DROP CONSTRAINT "email_outbox_single_subject_check",
  ADD CONSTRAINT "email_outbox_single_subject_check" CHECK (
    num_nonnulls("invitationId", "passwordResetId", "enquiryId") <= 1
  ),
  DROP CONSTRAINT "email_outbox_cancelled_check",
  ADD CONSTRAINT "email_outbox_cancelled_check" CHECK (
    "status" <> 'CANCELLED'
    OR ("sentAt" IS NULL AND "providerMessageId" IS NULL
        AND ("invitationId" IS NOT NULL OR "passwordResetId" IS NOT NULL
             OR "enquiryId" IS NOT NULL OR "payload" = '{"erased": true}'::jsonb))
  );

COMMIT;
