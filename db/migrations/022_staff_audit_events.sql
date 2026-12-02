-- Run after 006_crm_followup.sql. Preserve existing JSON audit records and
-- add indexed, validated projections without copying or discarding events.
BEGIN;

ALTER TABLE staff_audit_event
  ALTER COLUMN request_id TYPE TEXT USING request_id::text;

ALTER TABLE staff_audit_event
  ADD COLUMN IF NOT EXISTS audit_event_id BIGSERIAL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'staff_audit_event'::regclass
      AND contype = 'p' AND conname = 'staff_audit_event_pkey'
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute
        WHERE attrelid = 'staff_audit_event'::regclass AND attname = 'request_id')]::smallint[]
  ) THEN
    ALTER TABLE staff_audit_event DROP CONSTRAINT staff_audit_event_pkey;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'staff_audit_event'::regclass AND contype = 'p'
  ) THEN
    ALTER TABLE staff_audit_event ADD CONSTRAINT staff_audit_event_pkey PRIMARY KEY (audit_event_id);
  END IF;
END;
$$;

ALTER TABLE staff_audit_event
  ADD COLUMN IF NOT EXISTS actor_id TEXT GENERATED ALWAYS AS (event->>'actorId') STORED,
  ADD COLUMN IF NOT EXISTS surface TEXT GENERATED ALWAYS AS (event->>'surface') STORED,
  ADD COLUMN IF NOT EXISTS action TEXT GENERATED ALWAYS AS (event->>'action') STORED,
  ADD COLUMN IF NOT EXISTS target_type TEXT GENERATED ALWAYS AS (event->>'targetType') STORED,
  ADD COLUMN IF NOT EXISTS target_id TEXT GENERATED ALWAYS AS (event->>'targetId') STORED,
  ADD COLUMN IF NOT EXISTS outcome TEXT GENERATED ALWAYS AS (event->>'outcome') STORED;

ALTER TABLE staff_audit_event
  ADD CONSTRAINT staff_audit_event_surface_check CHECK (surface IN ('admin', 'field')),
  ADD CONSTRAINT staff_audit_event_outcome_check CHECK (outcome IN ('allowed', 'denied')),
  ADD CONSTRAINT staff_audit_event_actor_check CHECK (outcome <> 'allowed' OR actor_id IS NOT NULL),
  ADD CONSTRAINT staff_audit_event_action_check CHECK (action IS NOT NULL AND target_type IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_staff_audit_event_occurred_at
  ON staff_audit_event (occurred_at DESC, audit_event_id DESC);
CREATE INDEX IF NOT EXISTS idx_staff_audit_event_surface_action
  ON staff_audit_event (surface, action, occurred_at DESC);

COMMIT;
