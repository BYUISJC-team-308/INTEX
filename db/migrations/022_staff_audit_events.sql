CREATE TABLE IF NOT EXISTS staff_audit_event (
  audit_event_id BIGSERIAL PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  request_id TEXT NOT NULL,
  actor_id TEXT,
  surface TEXT NOT NULL CHECK (surface IN ('admin', 'field')),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('allowed', 'denied')),
  CHECK (outcome <> 'allowed' OR actor_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_staff_audit_event_occurred_at
  ON staff_audit_event (occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_staff_audit_event_surface_action
  ON staff_audit_event (surface, action, occurred_at DESC);
