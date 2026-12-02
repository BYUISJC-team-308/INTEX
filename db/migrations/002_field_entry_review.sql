BEGIN;

CREATE TABLE field_entry_review (
    field_entry_id INTEGER PRIMARY KEY REFERENCES field_entry(field_entry_id) ON DELETE RESTRICT,
    reviewer_subject VARCHAR(128) NOT NULL,
    decision VARCHAR(20) NOT NULL CHECK (decision IN ('approved', 'rejected')),
    reviewed_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp()
);

COMMIT;
