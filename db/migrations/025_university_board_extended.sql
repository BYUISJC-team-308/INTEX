-- Migration 025: Extended University Project Board (3NF)
-- Additively extends migrations 008-010 without breaking existing columns or tests.
-- Adds project detail fields, skills lookup, normalized team members,
-- configurable rubric criteria, per-reviewer criterion scores, and application status history.

BEGIN;

ALTER TABLE university_problem
  ADD COLUMN slug TEXT UNIQUE
    CHECK (slug IS NULL OR (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 2 AND 100)),
  ADD COLUMN pillar_id INTEGER REFERENCES pillar(pillar_id) ON DELETE RESTRICT,
  ADD COLUMN summary TEXT CHECK (summary IS NULL OR char_length(trim(summary)) BETWEEN 1 AND 400),
  ADD COLUMN desired_outcome TEXT CHECK (desired_outcome IS NULL OR char_length(trim(desired_outcome)) BETWEEN 1 AND 2000),
  ADD COLUMN constraints_text TEXT CHECK (constraints_text IS NULL OR char_length(trim(constraints_text)) BETWEEN 1 AND 2000),
  ADD COLUMN sr_c_support TEXT CHECK (sr_c_support IS NULL OR char_length(trim(sr_c_support)) BETWEEN 1 AND 1000),
  ADD COLUMN milestones_outline TEXT CHECK (milestones_outline IS NULL OR char_length(trim(milestones_outline)) BETWEEN 1 AND 2000),
  ADD COLUMN deadline DATE,
  ADD COLUMN is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN approved BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE university_problem DROP CONSTRAINT IF EXISTS university_problem_status_check;
ALTER TABLE university_problem
  ADD CONSTRAINT university_problem_status_check
  CHECK (status IN ('draft', 'open', 'closed', 'awarded'));

CREATE INDEX idx_university_problem_public
  ON university_problem (status, is_sample, published_at DESC)
  WHERE status IN ('open', 'closed', 'awarded');

CREATE TABLE university_problem_skill (
  problem_id INTEGER NOT NULL REFERENCES university_problem(problem_id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL CHECK (char_length(trim(skill_name)) BETWEEN 1 AND 80),
  PRIMARY KEY (problem_id, skill_name)
);

ALTER TABLE university_application
  ADD COLUMN university_program TEXT CHECK (university_program IS NULL OR char_length(trim(university_program)) BETWEEN 1 AND 200),
  ADD COLUMN advisor_course TEXT CHECK (advisor_course IS NULL OR char_length(trim(advisor_course)) BETWEEN 1 AND 200),
  ADD COLUMN experience TEXT CHECK (experience IS NULL OR char_length(trim(experience)) BETWEEN 1 AND 2000),
  ADD COLUMN timeline TEXT CHECK (timeline IS NULL OR char_length(trim(timeline)) BETWEEN 1 AND 2000),
  ADD COLUMN funding_request TEXT CHECK (funding_request IS NULL OR char_length(trim(funding_request)) BETWEEN 1 AND 1500),
  ADD COLUMN local_fit TEXT CHECK (local_fit IS NULL OR char_length(trim(local_fit)) BETWEEN 1 AND 2000),
  ADD COLUMN consent_contact BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN newsletter_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN application_status TEXT NOT NULL DEFAULT 'new'
    CHECK (application_status IN ('new', 'under_review', 'shortlisted', 'approved', 'declined', 'withdrawn')),
  ADD COLUMN retry_key TEXT UNIQUE
    CHECK (retry_key IS NULL OR retry_key ~ '^[A-Za-z0-9_-]{16,128}$');

CREATE TABLE university_application_member (
  member_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES university_application(application_id) ON DELETE CASCADE,
  member_name TEXT NOT NULL CHECK (char_length(trim(member_name)) BETWEEN 1 AND 150),
  member_role TEXT CHECK (member_role IS NULL OR char_length(trim(member_role)) BETWEEN 1 AND 120),
  display_order SMALLINT NOT NULL DEFAULT 1 CHECK (display_order > 0)
);

CREATE INDEX idx_university_application_member_app
  ON university_application_member (application_id, display_order);

CREATE TABLE review_rubric_criterion (
  criterion_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rubric_version TEXT NOT NULL CHECK (char_length(trim(rubric_version)) BETWEEN 1 AND 40),
  criterion_key TEXT NOT NULL CHECK (criterion_key ~ '^[a-z0-9_]+$' AND char_length(criterion_key) BETWEEN 2 AND 50),
  label TEXT NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 120),
  description TEXT NOT NULL CHECK (char_length(trim(description)) BETWEEN 1 AND 400),
  min_score SMALLINT NOT NULL DEFAULT 1 CHECK (min_score >= 0),
  max_score SMALLINT NOT NULL DEFAULT 5 CHECK (max_score > min_score),
  display_order SMALLINT NOT NULL CHECK (display_order > 0),
  UNIQUE (rubric_version, criterion_key)
);

INSERT INTO review_rubric_criterion (rubric_version, criterion_key, label, description, min_score, max_score, display_order) VALUES
  ('demo-v1', 'project_fit', 'Fit with the project', 'Addresses the stated community problem and respects local phone/data constraints.', 1, 5, 1),
  ('demo-v1', 'feasibility', 'Feasibility', 'Realistic scope, budget request, and milestone schedule for the team.', 1, 5, 2),
  ('demo-v1', 'team_readiness', 'Team readiness', 'Clear roles, relevant skills, and a workable plan for handoff to Honiara staff.', 1, 5, 3),
  ('demo-v1', 'community_benefit', 'Community benefit', 'Practical day-to-day usefulness for families or local SR&C teams.', 1, 5, 4);

CREATE TABLE university_application_score (
  score_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES university_application(application_id) ON DELETE CASCADE,
  criterion_id INTEGER NOT NULL REFERENCES review_rubric_criterion(criterion_id) ON DELETE RESTRICT,
  reviewer_staff_id INTEGER NOT NULL REFERENCES staff_user(staff_user_id) ON DELETE RESTRICT,
  score SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),
  comment TEXT CHECK (comment IS NULL OR char_length(trim(comment)) BETWEEN 1 AND 1000),
  scored_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp(),
  UNIQUE (application_id, criterion_id, reviewer_staff_id)
);

CREATE INDEX idx_university_application_score_app
  ON university_application_score (application_id, reviewer_staff_id);

CREATE TABLE university_application_status_history (
  history_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES university_application(application_id) ON DELETE CASCADE,
  previous_status TEXT CHECK (previous_status IS NULL OR previous_status IN ('new', 'under_review', 'shortlisted', 'approved', 'declined', 'withdrawn')),
  new_status TEXT NOT NULL CHECK (new_status IN ('new', 'under_review', 'shortlisted', 'approved', 'declined', 'withdrawn')),
  changed_by_staff_id INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  reason TEXT CHECK (reason IS NULL OR char_length(trim(reason)) BETWEEN 1 AND 500),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp()
);

CREATE INDEX idx_university_app_status_history_app
  ON university_application_status_history (application_id, changed_at DESC, history_id DESC);

COMMIT;
