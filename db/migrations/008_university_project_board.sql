BEGIN;

CREATE TABLE university_problem (
  problem_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 150),
  description text NOT NULL CHECK (char_length(trim(description)) BETWEEN 1 AND 4000),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')),
  created_by_staff_id integer NOT NULL REFERENCES staff_user(staff_user_id),
  published_by_staff_id integer REFERENCES staff_user(staff_user_id),
  published_at timestamptz,
  CHECK ((status = 'draft' AND published_by_staff_id IS NULL AND published_at IS NULL)
    OR (status <> 'draft' AND published_by_staff_id IS NOT NULL AND published_at IS NOT NULL))
);

CREATE TABLE university_application (
  application_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  problem_id integer NOT NULL REFERENCES university_problem(problem_id),
  team_name text NOT NULL CHECK (char_length(trim(team_name)) BETWEEN 1 AND 150),
  contact_name text NOT NULL CHECK (char_length(trim(contact_name)) BETWEEN 1 AND 150),
  contact_email text NOT NULL CHECK (char_length(contact_email) BETWEEN 3 AND 254 AND contact_email = lower(trim(contact_email))),
  proposal text NOT NULL CHECK (char_length(trim(proposal)) BETWEEN 1 AND 4000),
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (problem_id, contact_email)
);

CREATE INDEX university_application_problem_queue ON university_application (problem_id, application_id DESC);

COMMIT;
