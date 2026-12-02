BEGIN;

CREATE TABLE IF NOT EXISTS mobile_field_reports (
  id text PRIMARY KEY,
  recorder_sub text NOT NULL,
  client_created_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  project text NOT NULL,
  community text NOT NULL,
  visit_date date NOT NULL,
  pillar text NOT NULL,
  entry_type text NOT NULL,
  payload jsonb NOT NULL,
  photo_count smallint NOT NULL DEFAULT 0 CHECK (photo_count BETWEEN 0 AND 4),
  review_status text NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'rejected')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mobile_field_reports_recorder_created_idx
  ON mobile_field_reports (recorder_sub, received_at DESC);

CREATE TABLE IF NOT EXISTS mobile_field_report_audit (
  event_id bigserial PRIMARY KEY,
  report_id text NOT NULL REFERENCES mobile_field_reports(id),
  actor_sub text NOT NULL,
  action text NOT NULL CHECK (action IN ('report_created', 'report_sync_replayed')),
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mobile_field_report_audit_report_time_idx
  ON mobile_field_report_audit (report_id, occurred_at DESC);

COMMIT;
