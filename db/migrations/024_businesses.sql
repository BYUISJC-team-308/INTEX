-- Migration 024: Our Businesses (3NF)
-- Public business profiles linked to SRCA pillars, optional field projects,
-- consented photos, and approved dated updates.

BEGIN;

CREATE TABLE business_status (
  status_code TEXT PRIMARY KEY
    CHECK (status_code IN ('exploring', 'planning', 'pilot_active', 'operating', 'paused')),
  label TEXT NOT NULL UNIQUE CHECK (char_length(trim(label)) BETWEEN 1 AND 60),
  stage_order SMALLINT CHECK (stage_order IS NULL OR stage_order BETWEEN 1 AND 4),
  stage_description TEXT NOT NULL CHECK (char_length(trim(stage_description)) BETWEEN 1 AND 240)
);

INSERT INTO business_status (status_code, label, stage_order, stage_description) VALUES
  ('exploring', 'In exploration', 1, 'Feasibility and partner discussions underway.'),
  ('planning', 'Planning', 2, 'Location, budget, and launch preparations underway.'),
  ('pilot_active', 'Pilot running', 3, 'Six-month SR&C-owned pilot in operation.'),
  ('operating', 'Covering its own costs', 4, 'Operating sustainably on earned revenue.'),
  ('paused', 'Paused', NULL, 'Work paused while the local team reviews next steps.');

CREATE TABLE business (
  business_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE
    CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 2 AND 80),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 150),
  project_id INTEGER REFERENCES project_or_business(project_id) ON DELETE SET NULL,
  pillar_id INTEGER NOT NULL REFERENCES pillar(pillar_id) ON DELETE RESTRICT,
  status_code TEXT NOT NULL REFERENCES business_status(status_code) ON DELETE RESTRICT,
  summary TEXT NOT NULL CHECK (char_length(trim(summary)) BETWEEN 1 AND 600),
  location_description TEXT NOT NULL CHECK (char_length(trim(location_description)) BETWEEN 1 AND 240),
  start_date DATE,
  employees_count INTEGER CHECK (employees_count IS NULL OR employees_count >= 0),
  employees_as_of DATE,
  how_it_works TEXT NOT NULL CHECK (char_length(trim(how_it_works)) BETWEEN 1 AND 2000),
  monthly_revenue_sbd NUMERIC(12, 2) CHECK (monthly_revenue_sbd IS NULL OR monthly_revenue_sbd >= 0),
  monthly_costs_sbd NUMERIC(12, 2) CHECK (monthly_costs_sbd IS NULL OR monthly_costs_sbd >= 0),
  financials_as_of DATE,
  financials_source TEXT CHECK (financials_source IS NULL OR char_length(trim(financials_source)) BETWEEN 1 AND 200),
  pending_client_confirmation BOOLEAN NOT NULL DEFAULT TRUE,
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_by_staff_id INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  approved_by_staff_id INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((employees_count IS NULL) = (employees_as_of IS NULL)),
  CHECK (
    (monthly_revenue_sbd IS NULL AND monthly_costs_sbd IS NULL AND financials_as_of IS NULL)
    OR (monthly_revenue_sbd IS NOT NULL AND monthly_costs_sbd IS NOT NULL AND financials_as_of IS NOT NULL AND financials_source IS NOT NULL)
  ),
  CHECK ((approved = FALSE AND published_at IS NULL) OR (approved = TRUE AND published_at IS NOT NULL))
);

CREATE INDEX idx_business_public ON business (approved, published_at DESC, business_id)
  WHERE approved = TRUE AND published_at IS NOT NULL;
CREATE INDEX idx_business_pillar ON business (pillar_id);
CREATE INDEX idx_business_status ON business (status_code);

CREATE TABLE business_photo (
  business_photo_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES business(business_id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL CHECK (char_length(trim(photo_url)) BETWEEN 1 AND 500),
  alt_text TEXT NOT NULL CHECK (char_length(trim(alt_text)) BETWEEN 1 AND 300),
  caption TEXT CHECK (caption IS NULL OR char_length(trim(caption)) BETWEEN 1 AND 300),
  consent_id TEXT NOT NULL CHECK (char_length(trim(consent_id)) BETWEEN 1 AND 120),
  is_minor BOOLEAN NOT NULL DEFAULT FALSE,
  guardian_consent_recorded BOOLEAN NOT NULL DEFAULT FALSE,
  display_order SMALLINT NOT NULL DEFAULT 1 CHECK (display_order > 0),
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  withdrawn_at TIMESTAMPTZ,
  CHECK (NOT is_minor OR guardian_consent_recorded = TRUE)
);

CREATE INDEX idx_business_photo_business ON business_photo (business_id, display_order);

CREATE TABLE business_update (
  business_update_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES business(business_id) ON DELETE CASCADE,
  update_date DATE NOT NULL,
  summary TEXT NOT NULL CHECK (char_length(trim(summary)) BETWEEN 1 AND 1000),
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  recorded_by_staff_id INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  CHECK ((approved = FALSE AND published_at IS NULL) OR (approved = TRUE AND published_at IS NOT NULL))
);

CREATE INDEX idx_business_update_business ON business_update (business_id, update_date DESC, business_update_id DESC);

COMMIT;
