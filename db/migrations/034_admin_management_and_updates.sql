-- Migration 031: Admin management for Businesses, University Rubrics, and Updates (3NF)
-- Additive only: preserves all existing tables, columns, and constraints (001-030).

BEGIN;

-- 1. Businesses management (B1): ordering, soft-archive, honest progress stage note, version history
ALTER TABLE business
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS self_sustaining_progress TEXT
    CHECK (self_sustaining_progress IS NULL OR char_length(trim(self_sustaining_progress)) BETWEEN 1 AND 600),
  ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0);

CREATE INDEX IF NOT EXISTS idx_business_admin_order
  ON business (archived_at NULLS FIRST, display_order ASC, business_id ASC);

CREATE TABLE IF NOT EXISTS business_version (
  version_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES business(business_id) ON DELETE CASCADE,
  revision INTEGER NOT NULL CHECK (revision > 0),
  snapshot JSONB NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  action_label TEXT NOT NULL CHECK (char_length(trim(action_label)) BETWEEN 1 AND 120),
  actor_staff_id INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_business_version_lookup
  ON business_version (business_id, created_at DESC, version_id DESC);

-- 2. University Review Rubrics (U1): normalized 3NF rubric + criteria attached to university_problem
CREATE TABLE IF NOT EXISTS review_rubric (
  rubric_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  description TEXT CHECK (description IS NULL OR char_length(trim(description)) BETWEEN 1 AND 600),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  archived_at TIMESTAMPTZ,
  created_by_staff_id INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp()
);

CREATE TABLE IF NOT EXISTS review_rubric_item (
  item_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rubric_id INTEGER NOT NULL REFERENCES review_rubric(rubric_id) ON DELETE CASCADE,
  criterion_key TEXT NOT NULL
    CHECK (criterion_key ~ '^[a-z0-9_]+$' AND char_length(criterion_key) BETWEEN 2 AND 50),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  description TEXT NOT NULL CHECK (char_length(trim(description)) BETWEEN 1 AND 500),
  max_points SMALLINT NOT NULL DEFAULT 5 CHECK (max_points BETWEEN 1 AND 100),
  weight NUMERIC(5, 2) NOT NULL DEFAULT 1.00 CHECK (weight > 0 AND weight <= 100),
  display_order SMALLINT NOT NULL CHECK (display_order > 0),
  UNIQUE (rubric_id, criterion_key)
);

CREATE INDEX IF NOT EXISTS idx_review_rubric_item_order
  ON review_rubric_item (rubric_id, display_order, item_id);

-- Seed the default rubric matching the existing 4 scoring criteria so existing scores stay aligned
INSERT INTO review_rubric (name, description, is_default)
VALUES (
  'Standard Project Review Rubric',
  'Default four-part review rubric for university student team applications.',
  TRUE
)
ON CONFLICT (name) DO NOTHING;

INSERT INTO review_rubric_item (rubric_id, criterion_key, name, description, max_points, weight, display_order)
SELECT r.rubric_id, v.criterion_key, v.name, v.description, v.max_points, v.weight, v.display_order
FROM review_rubric r
CROSS JOIN (VALUES
  ('project_fit', 'Fit with the project', 'Addresses the stated local problem and respects low-cost phone and data limits.', 5, 1.00, 1),
  ('feasibility', 'Feasibility', 'Realistic scope, budget request, and milestone schedule for the student team.', 5, 1.00, 2),
  ('team_readiness', 'Team readiness', 'Clear roles, relevant skills, and a workable plan for handoff to Honiara staff.', 5, 1.00, 3),
  ('community_benefit', 'Community benefit', 'Practical day-to-day usefulness for families or local work crews.', 5, 1.00, 4)
) AS v(criterion_key, name, description, max_points, weight, display_order)
WHERE r.name = 'Standard Project Review Rubric'
ON CONFLICT (rubric_id, criterion_key) DO NOTHING;

ALTER TABLE university_problem
  ADD COLUMN IF NOT EXISTS rubric_id INTEGER REFERENCES review_rubric(rubric_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS show_rubric_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_university_problem_order
  ON university_problem (archived_at NULLS FIRST, display_order ASC, problem_id DESC);

-- 3. Updates / Blog posts (A7) with consent guard, sample flag, and version history
CREATE TABLE IF NOT EXISTS website_update (
  update_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE
    CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 2 AND 100),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  excerpt TEXT NOT NULL DEFAULT '' CHECK (char_length(excerpt) <= 400),
  body TEXT NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 12000),
  pillar TEXT CHECK (pillar IS NULL OR pillar IN ('Clean water & shelter', 'Education', 'Job creation')),
  cover_image_url TEXT CHECK (cover_image_url IS NULL OR char_length(trim(cover_image_url)) BETWEEN 1 AND 500),
  cover_image_alt TEXT CHECK (cover_image_alt IS NULL OR char_length(trim(cover_image_alt)) BETWEEN 1 AND 300),
  cover_image_caption TEXT CHECK (cover_image_caption IS NULL OR char_length(trim(cover_image_caption)) BETWEEN 1 AND 300),
  cover_image_focal TEXT NOT NULL DEFAULT 'center 50%',
  cover_image_consent_status TEXT NOT NULL DEFAULT 'not_required'
    CHECK (cover_image_consent_status IN ('confirmed', 'pending', 'not_required', 'withdrawn')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'withdrawn')),
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_by_staff_id INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp(),
  CHECK ((status = 'published' AND published_at IS NOT NULL) OR status <> 'published')
);

CREATE INDEX IF NOT EXISTS idx_website_update_public
  ON website_update (published_at DESC, update_id DESC)
  WHERE status = 'published';

CREATE TABLE IF NOT EXISTS website_update_version (
  version_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  update_id INTEGER NOT NULL REFERENCES website_update(update_id) ON DELETE CASCADE,
  revision INTEGER NOT NULL CHECK (revision > 0),
  snapshot JSONB NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  action_label TEXT NOT NULL CHECK (char_length(trim(action_label)) BETWEEN 1 AND 120),
  actor_staff_id INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_website_update_version_lookup
  ON website_update_version (update_id, created_at DESC, version_id DESC);

COMMIT;
