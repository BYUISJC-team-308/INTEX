BEGIN;

CREATE TABLE staff_login_rate_attempt (
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX staff_login_rate_attempt_time_idx ON staff_login_rate_attempt (attempted_at);

COMMIT;
