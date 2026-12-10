-- SEO PR C2: enquiries from the public contact form. See
-- docs/architecture/ARCHITECTURAL_WORKFLOW.md §7.4.
-- The new EmailTemplate values are only added here, never used in this transaction.
-- Wrapped so it applies completely or not at all.
BEGIN;

-- AlterEnum
ALTER TYPE "EmailTemplate" ADD VALUE 'ENQUIRY_NOTIFICATION';
ALTER TYPE "EmailTemplate" ADD VALUE 'ENQUIRY_RECEIVED';

-- AlterTable
ALTER TABLE "email_outbox" ADD COLUMN     "enquiryId" UUID;

-- CreateTable
CREATE TABLE "enquiries" (
    "id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "organisation" VARCHAR(200) NOT NULL,
    "jobTitle" VARCHAR(200),
    "phone" VARCHAR(40),
    "message" VARCHAR(5000) NOT NULL,
    "privacyNoticeVersion" VARCHAR(40) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleteAfter" TIMESTAMPTZ(3) NOT NULL,
    "readAt" TIMESTAMPTZ(3),
    "readById" UUID,

    CONSTRAINT "enquiries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "enquiries_createdAt_idx" ON "enquiries"("createdAt");

-- CreateIndex
CREATE INDEX "enquiries_deleteAfter_idx" ON "enquiries"("deleteAfter");

-- CreateIndex
CREATE INDEX "email_outbox_enquiryId_idx" ON "email_outbox"("enquiryId");

-- AddForeignKey
ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "enquiries"("id") ON DELETE SET NULL ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_readById_fkey" FOREIGN KEY ("readById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- What a stored enquiry may hold. The lengths repeat the column types so the rule is
-- visible in one place; the API validates the same limits first.
ALTER TABLE "enquiries"
  ADD CONSTRAINT "enquiries_text_check" CHECK (
    length(btrim("name")) > 0
    AND length(btrim("email")) > 0
    AND length(btrim("organisation")) > 0
    AND length(btrim("message")) >= 10
    AND length(btrim("privacyNoticeVersion")) > 0
  ),
  ADD CONSTRAINT "enquiries_retention_check" CHECK ("deleteAfter" > "createdAt"),
  ADD CONSTRAINT "enquiries_read_check" CHECK (("readAt" IS NULL) = ("readById" IS NULL));

-- An enquiry is kept as sent: only the first read may be recorded, once. Deleting is
-- allowed (the retention job does it when deleteAfter has passed).
CREATE FUNCTION "enquiries_guard"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF ROW(NEW."id", NEW."name", NEW."email", NEW."organisation", NEW."jobTitle", NEW."phone",
           NEW."message", NEW."privacyNoticeVersion", NEW."createdAt", NEW."deleteAfter")
       IS DISTINCT FROM
       ROW(OLD."id", OLD."name", OLD."email", OLD."organisation", OLD."jobTitle", OLD."phone",
           OLD."message", OLD."privacyNoticeVersion", OLD."createdAt", OLD."deleteAfter") THEN
      RAISE EXCEPTION 'An enquiry is kept as it was sent' USING ERRCODE = 'check_violation';
    END IF;
    IF OLD."readAt" IS NOT NULL AND ROW(NEW."readAt", NEW."readById") IS DISTINCT FROM ROW(OLD."readAt", OLD."readById") THEN
      RAISE EXCEPTION 'An enquiry''s first read is recorded once' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "enquiries_guard"
  BEFORE UPDATE ON "enquiries"
  FOR EACH ROW EXECUTE FUNCTION "enquiries_guard"();

-- Row-Level Security: enquiries belong to no organisation, so only system-scope code (the
-- contact form, the Platform Administrator inbox and the retention job) sees them.
ALTER TABLE "enquiries" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "system_only" ON "enquiries"
  USING (current_setting('flame.scope', true) = 'system')
  WITH CHECK (current_setting('flame.scope', true) = 'system');

-- App role: CRUD through default privileges. DELETE stays: retention deletes enquiries.

COMMIT;
