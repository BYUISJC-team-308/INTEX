BEGIN;

CREATE TABLE website_content_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0)
);
INSERT INTO website_content_state DEFAULT VALUES;

CREATE TABLE website_page_draft (
  field_id text PRIMARY KEY CHECK (char_length(field_id) BETWEEN 1 AND 120),
  field_value text NOT NULL CHECK (char_length(field_value) <= 4000),
  edited_by_staff_id integer NOT NULL REFERENCES staff_user(staff_user_id),
  edited_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE TABLE website_page_publication (
  field_id text PRIMARY KEY CHECK (char_length(field_id) BETWEEN 1 AND 120),
  field_value text NOT NULL CHECK (char_length(field_value) <= 4000),
  published_by_staff_id integer NOT NULL REFERENCES staff_user(staff_user_id),
  published_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

COMMIT;
