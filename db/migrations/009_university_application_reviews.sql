BEGIN;

CREATE TABLE university_application_review (
  application_id integer PRIMARY KEY REFERENCES university_application(application_id),
  rubric_version text NOT NULL DEFAULT 'demo-v1' CHECK (rubric_version = 'demo-v1'),
  project_fit smallint NOT NULL CHECK (project_fit BETWEEN 1 AND 5),
  feasibility smallint NOT NULL CHECK (feasibility BETWEEN 1 AND 5),
  team_readiness smallint NOT NULL CHECK (team_readiness BETWEEN 1 AND 5),
  community_benefit smallint NOT NULL CHECK (community_benefit BETWEEN 1 AND 5),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  scored_by_staff_id integer NOT NULL REFERENCES staff_user(staff_user_id),
  scored_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  approved_by_staff_id integer REFERENCES staff_user(staff_user_id),
  approved_at timestamptz,
  CHECK ((approved_by_staff_id IS NULL) = (approved_at IS NULL))
);

COMMIT;
