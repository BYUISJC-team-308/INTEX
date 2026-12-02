BEGIN;

-- Existing inquiries have no retry identity. Keep them readable without a backfill.
ALTER TABLE inquiry
    ADD COLUMN retry_key VARCHAR(128) UNIQUE,
    ADD COLUMN request_fingerprint CHAR(64),
    ADD COLUMN newsletter_requested BOOLEAN NOT NULL DEFAULT false,
    ADD CONSTRAINT chk_inquiry_retry_pair CHECK ((retry_key IS NULL) = (request_fingerprint IS NULL));

COMMIT;
