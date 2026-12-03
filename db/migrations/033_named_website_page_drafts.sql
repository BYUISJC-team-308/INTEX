BEGIN;

CREATE TABLE website_page_submission (
  submission_id uuid PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  page text NOT NULL,
  section text NOT NULL,
  changes jsonb NOT NULL CHECK (jsonb_typeof(changes) = 'object'),
  created_by_staff_id integer REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE TABLE website_page_image_permission (
  image_sha256 text PRIMARY KEY,
  permission jsonb NOT NULL CHECK (jsonb_typeof(permission) = 'object'),
  recorded_by_staff_id integer REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  recorded_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  revoked_at timestamptz
);

-- Uploads are re-encoded as bounded JPEG data URLs before saving.
ALTER TABLE website_page_publication
  DROP CONSTRAINT website_page_publication_field_value_check,
  ADD CHECK (char_length(field_value) <= 180023);

COMMIT;
