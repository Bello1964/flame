-- Complete records (decision 2026-12-10, ARCHITECTURAL_WORKFLOW.md §7.1 and §8.1): every
-- activity record carries what its calculation needs, and approving the record creates its
-- calculation, approved in the same step by the same person. The record's own three-person
-- review covers both. Calculations run by hand before this stay as they are, with their
-- own review. Wrapped so it applies completely or not at all.
BEGIN;

ALTER TABLE "calculations" ADD COLUMN "approvedWithRecord" BOOLEAN NOT NULL DEFAULT false;

-- Whoever ran a calculation by hand never approves it; a calculation created with its
-- record's approval is created and approved by that approver, and never submitted.
ALTER TABLE "calculations"
  DROP CONSTRAINT "calculations_two_person_check",
  ADD CONSTRAINT "calculations_two_person_check"
    CHECK ("approvedWithRecord" OR "approvedById" IS DISTINCT FROM "createdById"),
  ADD CONSTRAINT "calculations_with_record_check"
    CHECK (NOT "approvedWithRecord" OR ("approvedById" = "createdById" AND "submittedAt" IS NULL AND "claimedById" IS NULL));

CREATE OR REPLACE FUNCTION "calculations_guard"() RETURNS trigger AS $$
DECLARE
  workflow_columns text[] := ARRAY['status', 'updatedById', 'updatedAt', 'submittedAt', 'claimedById', 'claimedAt',
                                   'approvedAt', 'approvedById', 'supersededAt', 'discardedAt'];
  transition text;
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'calculations are never deleted'; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW."approvedWithRecord" THEN
      -- Only in the step that approves its record: the record is approved, by the same
      -- person, at the same moment.
      IF NEW."status"::text <> 'APPROVED' OR NOT EXISTS (
        SELECT 1 FROM "activity_records" r
         WHERE r."id" = NEW."activityRecordId" AND r."organisationId" = NEW."organisationId"
           AND r."status"::text = 'APPROVED'
           AND r."approvedById" = NEW."approvedById" AND r."approvedAt" = NEW."approvedAt"
      ) THEN
        RAISE EXCEPTION 'calculation: one approved with its activity record is created only by that approval';
      END IF;
      RETURN NEW;
    END IF;
    IF NEW."status"::text <> 'CALCULATED' THEN RAISE EXCEPTION 'calculations start as CALCULATED'; END IF;
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - workflow_columns) IS DISTINCT FROM (to_jsonb(OLD) - workflow_columns) THEN
    RAISE EXCEPTION 'calculation %: inputs and results never change; recalculate as a new version', OLD."id";
  END IF;
  IF OLD."status"::text = 'APPROVED'
     AND (NEW."approvedAt" IS DISTINCT FROM OLD."approvedAt" OR NEW."approvedById" IS DISTINCT FROM OLD."approvedById") THEN
    RAISE EXCEPTION 'calculation %: who approved it, and when, cannot change', OLD."id";
  END IF;
  IF NEW."status" IS DISTINCT FROM OLD."status" THEN
    transition := OLD."status"::text || '>' || NEW."status"::text;
    IF transition NOT IN (
      'CALCULATED>SUBMITTED', 'CALCULATED>DISCARDED',
      'SUBMITTED>CALCULATED', 'SUBMITTED>UNDER_REVIEW',
      'UNDER_REVIEW>SUBMITTED', 'UNDER_REVIEW>AWAITING_APPROVAL', 'UNDER_REVIEW>REJECTED',
      'AWAITING_APPROVAL>APPROVED', 'AWAITING_APPROVAL>REJECTED',
      'APPROVED>SUPERSEDED'
    ) THEN
      RAISE EXCEPTION 'calculation % cannot move from % to %', OLD."id", OLD."status", NEW."status";
    END IF;
    IF NEW."submittedAt" IS DISTINCT FROM OLD."submittedAt" AND transition <> 'CALCULATED>SUBMITTED' THEN
      RAISE EXCEPTION 'calculation %: the submission time changes only on submission', OLD."id";
    END IF;
    IF (NEW."claimedById" IS DISTINCT FROM OLD."claimedById" OR NEW."claimedAt" IS DISTINCT FROM OLD."claimedAt")
       AND OLD."status"::text <> 'UNDER_REVIEW' AND NEW."status"::text <> 'UNDER_REVIEW' THEN
      RAISE EXCEPTION 'calculation %: the review claim changes only when a review starts or ends', OLD."id";
    END IF;
  ELSE
    IF NEW."claimedById" IS DISTINCT FROM OLD."claimedById" OR NEW."claimedAt" IS DISTINCT FROM OLD."claimedAt"
       OR NEW."submittedAt" IS DISTINCT FROM OLD."submittedAt" THEN
      RAISE EXCEPTION 'calculation %: claim and submission change only with a status change', OLD."id";
    END IF;
    IF OLD."status"::text IN ('APPROVED', 'REJECTED', 'SUPERSEDED', 'DISCARDED') AND to_jsonb(NEW) IS DISTINCT FROM to_jsonb(OLD) THEN
      RAISE EXCEPTION 'calculation % is %, so it cannot change', OLD."id", OLD."status";
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- No activity record becomes approved without its calculation: checked when the
-- transaction commits, so the approval and the calculation land together or not at all.
-- Records approved before this migration are untouched (it fires only on approval).
CREATE FUNCTION "activity_records_approved_with_calculation"() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "calculations" c
     WHERE c."activityRecordId" = NEW."id" AND c."organisationId" = NEW."organisationId"
       AND c."approvedWithRecord" AND c."approvedAt" = NEW."approvedAt"
  ) THEN
    RAISE EXCEPTION 'activity record % cannot be approved without its calculation', NEW."id";
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
CREATE CONSTRAINT TRIGGER "activity_records_approved_with_calculation"
  AFTER UPDATE OF "status" ON "activity_records"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  WHEN (NEW."status"::text = 'APPROVED' AND OLD."status" IS DISTINCT FROM NEW."status")
  EXECUTE FUNCTION "activity_records_approved_with_calculation"();

COMMIT;
