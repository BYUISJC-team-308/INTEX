BEGIN;

-- A NULL photo is the entry-wide consent record. Treat it as a single scope.
ALTER TABLE entry_person_consent
    DROP CONSTRAINT uq_entry_person_consent,
    ADD CONSTRAINT uq_entry_person_consent
        UNIQUE NULLS NOT DISTINCT (field_entry_id, photo_id, person_name);

COMMIT;
