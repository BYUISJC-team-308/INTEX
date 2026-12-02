BEGIN;

CREATE TABLE university_milestone (
  milestone_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id integer NOT NULL REFERENCES university_application_review(application_id),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 150),
  target_date date NOT NULL,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'complete')),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_by_staff_id integer NOT NULL REFERENCES staff_user(staff_user_id),
  status_changed_by_staff_id integer REFERENCES staff_user(staff_user_id),
  status_changed_at timestamptz,
  CHECK ((status_changed_by_staff_id IS NULL) = (status_changed_at IS NULL))
);

CREATE INDEX university_milestone_team ON university_milestone (application_id, target_date, milestone_id);

CREATE TABLE university_milestone_report (
  report_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  milestone_id integer NOT NULL REFERENCES university_milestone(milestone_id),
  reported_on date NOT NULL,
  summary text NOT NULL CHECK (char_length(trim(summary)) BETWEEN 1 AND 4000),
  recorded_by_staff_id integer NOT NULL REFERENCES staff_user(staff_user_id),
  recorded_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE INDEX university_milestone_report_history ON university_milestone_report (milestone_id, reported_on DESC, report_id DESC);

CREATE TABLE university_funding_release (
  release_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  milestone_id integer NOT NULL REFERENCES university_milestone(milestone_id),
  released_on date NOT NULL,
  amount_sbd numeric(12, 2) NOT NULL CHECK (amount_sbd > 0),
  reference text NOT NULL CHECK (char_length(trim(reference)) BETWEEN 1 AND 120),
  recorded_by_staff_id integer NOT NULL REFERENCES staff_user(staff_user_id),
  recorded_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE UNIQUE INDEX university_funding_release_reference ON university_funding_release (milestone_id, lower(reference));

COMMIT;
