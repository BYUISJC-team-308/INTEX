BEGIN;

ALTER TABLE mobile_field_reports ADD COLUMN content_revision integer NOT NULL DEFAULT 1;

CREATE FUNCTION bump_mobile_report_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF ROW(NEW.project, NEW.community, NEW.visit_date, NEW.pillar, NEW.entry_type,
         NEW.payload - 'staffReview' - 'photoUploadStatus', NEW.photo_count)
     IS DISTINCT FROM ROW(OLD.project, OLD.community, OLD.visit_date, OLD.pillar, OLD.entry_type,
         OLD.payload - 'staffReview' - 'photoUploadStatus', OLD.photo_count) THEN
    NEW.content_revision := OLD.content_revision + 1;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER mobile_field_report_revision BEFORE UPDATE ON mobile_field_reports
  FOR EACH ROW EXECUTE FUNCTION bump_mobile_report_revision();

CREATE TABLE mobile_field_report_edit_receipt (
  report_id text NOT NULL REFERENCES mobile_field_reports(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  request_hash text NOT NULL,
  revision integer NOT NULL,
  conflict_id bigint REFERENCES mobile_field_report_conflict(conflict_id),
  PRIMARY KEY (report_id, operation_id)
);

ALTER TABLE mobile_field_report_audit DROP CONSTRAINT mobile_field_report_audit_action_check;
ALTER TABLE mobile_field_report_audit ADD CONSTRAINT mobile_field_report_audit_action_check
  CHECK (action IN ('report_created', 'report_sync_replayed', 'report_conflict_recorded', 'report_edited'));

COMMIT;
