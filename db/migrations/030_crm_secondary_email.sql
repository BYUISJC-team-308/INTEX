BEGIN;

ALTER TABLE supporter ADD COLUMN secondary_email varchar(254)
  CHECK (secondary_email IS NULL OR secondary_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$');

COMMIT;
