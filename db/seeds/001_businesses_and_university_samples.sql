-- Seed data for Our Businesses (truthful client-pending pilot profiles)
-- and Sample University Projects (flagged is_sample = TRUE; excluded from production publish).
--
-- IMPORTANT — REPLACE BEFORE LAUNCH:
-- 1. Confirm business start dates, headcounts, locations, and photos with the Honiara SR&C team.
-- 2. Replace all is_sample = TRUE university projects with real SR&C-approved problems before launch.
--    Sample records are excluded from production public API responses.

BEGIN;

-- 1. Seed the three SR&C pilot / exploratory businesses (all unknown numbers remain NULL)
INSERT INTO business (
  slug, name, pillar_id, status_code, summary, location_description,
  start_date, employees_count, employees_as_of, how_it_works,
  monthly_revenue_sbd, monthly_costs_sbd, financials_as_of, financials_source,
  pending_client_confirmation, approved, published_at
)
SELECT
  v.slug,
  v.name,
  p.pillar_id,
  v.status_code,
  v.summary,
  v.location_description,
  NULL::date,
  NULL::integer,
  NULL::date,
  v.how_it_works,
  NULL::numeric,
  NULL::numeric,
  NULL::date,
  NULL::text,
  TRUE,
  TRUE,
  now()
FROM (
  VALUES
    (
      'cafe-shave-ice',
      'Café and shave ice shop',
      'planning',
      'A small shop in Honiara led by the SR&C women''s team. Location search outside the hotels (such as Pematina Plaza or the port) is underway, with rent quotes and a financial forecast in progress.',
      'Honiara (location being finalized)',
      'SR&C owns and runs this six-month pilot so local women can hold a steady first job, learn daily shop operations, and build work experience before running a business of their own.'
    ),
    (
      'farming-and-gardens',
      'Farming and gardens',
      'planning',
      'Raising chickens, pigs, and crops to sell in local markets around Honiara, where poultry demand is high and one supplier imports all day-old chicks.',
      'Honiara and nearby Guadalcanal communities (site being finalized)',
      'This six-month pilot gives local workers regular hours and a dependable paycheck while testing what it takes to supply Honiara markets steadily.'
    ),
    (
      'her-project',
      'HER Project (with World Vision)',
      'exploring',
      'A possible pilot, not yet confirmed: women make and sell reusable sanitary pads alongside menstrual health education for girls in Makira Province.',
      'Makira Province (in exploration)',
      'In early conversation with World Vision to see whether local production and health education can create steady work for women while meeting a practical need for schoolgirls.'
    )
) AS v(slug, name, status_code, summary, location_description, how_it_works)
JOIN pillar p ON lower(p.pillar_name) LIKE '%job%'
ON CONFLICT (slug) DO NOTHING;

-- 2. Seed three clearly flagged SAMPLE university projects (is_sample = TRUE)
-- Requires at least one staff_user row (created by bootstrap populate.sql or staff-rehearsal.sql).
-- Sample projects are NEVER returned by production public endpoints.
INSERT INTO university_problem (
  slug, title, pillar_id, summary, description, desired_outcome, constraints_text,
  sr_c_support, milestones_outline, deadline, status, is_sample, approved,
  created_by_staff_id, published_by_staff_id, published_at
)
SELECT
  v.slug,
  v.title,
  p.pillar_id,
  v.summary,
  v.description,
  v.desired_outcome,
  v.constraints_text,
  NULL::text,
  v.milestones_outline,
  NULL::date,
  'open',
  TRUE,
  TRUE,
  s.staff_user_id,
  s.staff_user_id,
  now()
FROM (
  VALUES
    (
      'sample-offline-field-checklist',
      'Offline-first WASH maintenance checklist for low-cost Android phones',
      'water',
      'Sample project: design a lightweight mobile checklist that works offline on budget Android phones when crews inspect home WASH stations.',
      'Local crews visit home water tanks and WASH stations in areas around Honiara where mobile data is slow or expensive. Paper notes take time to copy into spreadsheets later, and heavy web apps fail on low-cost phones.',
      'A simple, fast checklist workflow that stores drafts on the phone without internet and syncs cleanly in small payloads once the worker reaches town.',
      'Must run smoothly on low-cost Android phones, keep page and asset sizes small, work with spotty power and offline stretches, and avoid video or large downloads.',
      'Milestone 1: Paper-to-mobile workflow and offline test plan. Milestone 2: Working prototype tested on a low-end phone in airplane mode. Milestone 3: Handoff guide for Honiara staff.'
    ),
    (
      'sample-cafe-forecast-model',
      'Simple daily cost and break-even workbook for a small café pilot',
      'job',
      'Sample project: build a plain, easy-to-update daily sales and ingredient cost workbook for the women''s team planning a small café in Honiara.',
      'Before signing a lease, a small café team needs a clear way to compare rent, ingredient prices, power costs, and daily sales targets without complex accounting software.',
      'An offline-usable spreadsheet or lightweight calculator with clear local SBD inputs so staff can update prices and see when daily sales cover daily costs.',
      'Must work offline without paid subscriptions, use clear everyday language, and stay easy to edit on a basic laptop or phone.',
      'Milestone 1: Cost categories and sample SBD template. Milestone 2: Break-even scenarios tested with local price inputs. Milestone 3: Short training guide for the café team.'
    ),
    (
      'sample-poultry-feed-costing',
      'Sourcing and batch costing sheet for small-scale local poultry',
      'job',
      'Sample project: map feed, chick sourcing, and per-batch costs for a small local poultry pilot supplying Honiara markets.',
      'Poultry demand in Honiara is high, and one supplier imports all day-old chicks. Small farms need a clear way to track chick costs, feed supply, losses, and market pricing across each growing cycle.',
      'A practical batch-costing guide and simple tracking template that helps local growers plan feed orders and price birds fairly.',
      'Must avoid assumptions about steady electricity or cold storage, keep files small to download, and rely only on verifiable local inputs.',
      'Milestone 1: Cost drivers and supply-risk checklist. Milestone 2: Batch tracking sheet for one growing cycle. Milestone 3: Review and handoff notes.'
    )
) AS v(slug, title, pillar_hint, summary, description, desired_outcome, constraints_text, milestones_outline)
JOIN LATERAL (
  SELECT pillar_id FROM pillar WHERE lower(pillar_name) LIKE '%' || v.pillar_hint || '%' ORDER BY pillar_id LIMIT 1
) p ON TRUE
CROSS JOIN LATERAL (
  SELECT staff_user_id FROM staff_user ORDER BY staff_user_id LIMIT 1
) s
ON CONFLICT (slug) DO NOTHING;

INSERT INTO university_problem_skill (problem_id, skill_name)
SELECT p.problem_id, v.skill_name
FROM (
  VALUES
    ('sample-offline-field-checklist', 'Mobile web / Android'),
    ('sample-offline-field-checklist', 'Offline-first UX'),
    ('sample-cafe-forecast-model', 'Small-business finance'),
    ('sample-cafe-forecast-model', 'Spreadsheet modeling'),
    ('sample-poultry-feed-costing', 'Supply chain & costing'),
    ('sample-poultry-feed-costing', 'Agribusiness operations')
) AS v(slug, skill_name)
JOIN university_problem p ON p.slug = v.slug
ON CONFLICT DO NOTHING;

COMMIT;
