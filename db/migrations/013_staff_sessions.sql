BEGIN;

CREATE TABLE staff_session (
  token_hash CHAR(64) PRIMARY KEY,
  auth_subject VARCHAR(128) NOT NULL REFERENCES staff_user(auth_subject) ON DELETE CASCADE,
  mfa_completed_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  CONSTRAINT chk_staff_session_expiry CHECK (expires_at > created_at)
);

CREATE INDEX staff_session_subject_active_idx ON staff_session (auth_subject, expires_at)
  WHERE revoked_at IS NULL;

COMMIT;
