BEGIN;

ALTER TABLE field_entry
  ADD COLUMN mobile_report_id text UNIQUE REFERENCES mobile_field_reports(id);

CREATE FUNCTION sync_mobile_field_report_status() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE mobile_field_reports SET review_status = NEW.review_status, updated_at = clock_timestamp()
    WHERE id = NEW.mobile_report_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER sync_mobile_field_report_status
  AFTER UPDATE OF review_status ON field_entry
  FOR EACH ROW
  WHEN (NEW.mobile_report_id IS NOT NULL AND OLD.review_status IS DISTINCT FROM NEW.review_status)
  EXECUTE FUNCTION sync_mobile_field_report_status();

COMMIT;
