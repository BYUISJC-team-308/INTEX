BEGIN;

LOCK TABLE website_content_state IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE website_page_version (
  revision integer PRIMARY KEY CHECK (revision > 0),
  changes jsonb NOT NULL CHECK (jsonb_typeof(changes) = 'object'),
  recorded_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  recorded_by_staff_id integer REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  restored_from integer REFERENCES website_page_version(revision)
);

INSERT INTO website_page_version (revision, changes)
SELECT revision, coalesce((SELECT jsonb_object_agg(field_id, field_value) FROM website_page_publication), '{}'::jsonb)
FROM website_content_state WHERE singleton;

COMMIT;
