BEGIN;

ALTER TABLE entry_person_consent
  ADD COLUMN recorded_by_subject VARCHAR(128),
  ADD COLUMN withdrawn_by_subject VARCHAR(128);

COMMIT;
