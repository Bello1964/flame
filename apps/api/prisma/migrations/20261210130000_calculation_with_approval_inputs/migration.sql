-- Complete records, review follow-ups (ARCHITECTURAL_WORKFLOW.md §8.1).
BEGIN;

-- At most one calculation approved with its record, per record. A revision is a new
-- record, with its own.
CREATE UNIQUE INDEX "calculations_one_with_record"
  ON "calculations" ("activityRecordId") WHERE "approvedWithRecord";

-- A calculation approved with its record rests only on inputs that are still active:
-- never on a gas analysis or flare efficiency record withdrawn as mistaken. (Withdrawals
-- lock the flare source, as approval does, so the application never gets here; this
-- holds even if it did.)
CREATE FUNCTION "calculations_with_record_inputs"() RETURNS trigger AS $$
BEGIN
  IF NEW."gasCompositionId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "gas_compositions" g
     WHERE g."id" = NEW."gasCompositionId" AND g."organisationId" = NEW."organisationId"
       AND g."status"::text = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'calculation: its gas analysis has been withdrawn';
  END IF;
  IF NEW."flareEfficiencyId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "flare_efficiencies" e
     WHERE e."id" = NEW."flareEfficiencyId" AND e."organisationId" = NEW."organisationId"
       AND e."status"::text = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'calculation: its flare efficiency record has been withdrawn';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "calculations_with_record_inputs"
  BEFORE INSERT ON "calculations"
  FOR EACH ROW WHEN (NEW."approvedWithRecord")
  EXECUTE FUNCTION "calculations_with_record_inputs"();

COMMIT;
