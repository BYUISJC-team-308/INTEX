BEGIN;

CREATE TABLE IF NOT EXISTS mobile_field_report_conflict (
  conflict_id bigserial PRIMARY KEY,
  report_id text NOT NULL REFERENCES mobile_field_reports(id) ON DELETE CASCADE,
  incoming_recorder_sub text NOT NULL,
  incoming_client_created_at timestamptz NOT NULL,
  incoming_project text NOT NULL,
  incoming_community text NOT NULL,
  incoming_visit_date date NOT NULL,
  incoming_pillar text NOT NULL,
  incoming_entry_type text NOT NULL,
  incoming_payload jsonb NOT NULL,
  incoming_photo_count smallint NOT NULL DEFAULT 0 CHECK (incoming_photo_count BETWEEN 0 AND 4),
  received_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved_existing', 'resolved_incoming')),
  resolved_by_staff_id integer REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS mobile_field_report_conflict_report_status_idx
  ON mobile_field_report_conflict (report_id, status, received_at DESC);

ALTER TABLE mobile_field_report_audit
  DROP CONSTRAINT IF EXISTS mobile_field_report_audit_action_check;

ALTER TABLE mobile_field_report_audit
  ADD CONSTRAINT mobile_field_report_audit_action_check
  CHECK (action IN ('report_created', 'report_sync_replayed', 'report_conflict_recorded'));

COMMIT;
