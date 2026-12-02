BEGIN;

-- Only HMAC digests of rate-limit buckets are retained. Never store email or IP here.
CREATE TABLE IF NOT EXISTS inquiry_rate_attempt (
    key_hash VARCHAR(64) NOT NULL CHECK (key_hash ~ '^[0-9a-f]{64}$'),
    attempted_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS inquiry_rate_attempt_key_time_idx
    ON inquiry_rate_attempt (key_hash, attempted_at);
CREATE INDEX IF NOT EXISTS inquiry_rate_attempt_time_idx
    ON inquiry_rate_attempt (attempted_at);

COMMIT;
