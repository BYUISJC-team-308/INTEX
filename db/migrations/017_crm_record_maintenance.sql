BEGIN;
ALTER TABLE supporter ADD COLUMN archived_at timestamptz;
ALTER TABLE supporter_note ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision > 0);
ALTER TABLE supporter_contact ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision > 0);
COMMIT;
