BEGIN;

CREATE TABLE staff_oauth_attempt (
  state_hash CHAR(64) PRIMARY KEY,
  code_verifier VARCHAR(128) NOT NULL,
  nonce VARCHAR(43) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (clock_timestamp() + interval '10 minutes')
);

CREATE INDEX staff_oauth_attempt_expiry_idx ON staff_oauth_attempt (expires_at);

COMMIT;
