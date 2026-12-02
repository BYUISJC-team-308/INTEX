BEGIN;

ALTER TABLE field_entry_review ADD COLUMN public_map_summary VARCHAR(240);

COMMIT;
