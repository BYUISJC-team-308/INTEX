BEGIN;

ALTER TABLE inquiry
  ADD COLUMN first_staff_response_by INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  ADD COLUMN first_staff_response_channel TEXT
    CHECK (first_staff_response_channel IN ('email', 'phone', 'other'));

CREATE INDEX inquiry_awaiting_response_idx ON inquiry (submitted_at, inquiry_id)
  WHERE first_staff_response_at IS NULL;

COMMIT;
