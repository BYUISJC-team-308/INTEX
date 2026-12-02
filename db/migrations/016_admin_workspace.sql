BEGIN;

ALTER TABLE entry_photo ADD COLUMN inline_jpeg bytea
  CHECK (inline_jpeg IS NULL OR octet_length(inline_jpeg) BETWEEN 10 AND 400000);

CREATE TABLE admin_key_result (
  result_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  objective text NOT NULL CHECK (char_length(trim(objective)) BETWEEN 1 AND 150),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 150),
  target numeric(12,2) NOT NULL CHECK (target > 0),
  manual_value numeric(12,2) CHECK (manual_value >= 0),
  metric_type_id integer REFERENCES metric_type(metric_type_id),
  project_id integer REFERENCES project_or_business(project_id),
  starts_on date,
  ends_on date,
  revision integer NOT NULL DEFAULT 1,
  CHECK ((manual_value IS NOT NULL AND metric_type_id IS NULL AND project_id IS NULL AND starts_on IS NULL AND ends_on IS NULL)
    OR (manual_value IS NULL AND starts_on IS NOT NULL AND ends_on IS NOT NULL AND starts_on <= ends_on))
);

CREATE TABLE crm_note_draft (
  draft_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  supporter_id integer NOT NULL REFERENCES supporter(supporter_id) ON DELETE CASCADE,
  author_staff_id integer NOT NULL REFERENCES staff_user(staff_user_id),
  note_text text NOT NULL CHECK (char_length(trim(note_text)) BETWEEN 1 AND 4000),
  applied_by_staff_id integer REFERENCES staff_user(staff_user_id),
  applied_at timestamptz,
  CHECK ((applied_at IS NULL) = (applied_by_staff_id IS NULL))
);

INSERT INTO metric_type (metric_name, metric_unit) VALUES ('Water tanks installed', 'tanks')
ON CONFLICT (metric_name) DO NOTHING;
INSERT INTO entry_type_metric (entry_type, metric_type_id)
SELECT 'visit', metric_type_id FROM metric_type WHERE metric_name = 'Water tanks installed'
ON CONFLICT DO NOTHING;

COMMIT;
