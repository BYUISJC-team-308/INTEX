BEGIN;

ALTER TABLE staff_user ADD COLUMN auth_subject VARCHAR(128) UNIQUE;

ALTER TABLE field_entry
    ADD COLUMN activity VARCHAR(160),
    ADD COLUMN city_key VARCHAR(40),
    ADD COLUMN revision INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN deleted_at TIMESTAMPTZ,
    ADD COLUMN deleted_by_subject VARCHAR(128);

ALTER TABLE field_entry_review
    ADD COLUMN revision INTEGER NOT NULL DEFAULT 1,
    DROP CONSTRAINT field_entry_review_pkey,
    ADD PRIMARY KEY (field_entry_id, revision);

CREATE TABLE field_entry_pillar (
    field_entry_id INTEGER REFERENCES field_entry(field_entry_id) ON DELETE CASCADE,
    pillar_id INTEGER REFERENCES pillar(pillar_id) ON DELETE RESTRICT,
    PRIMARY KEY (field_entry_id, pillar_id)
);

COMMIT;
