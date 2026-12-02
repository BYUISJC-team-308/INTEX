BEGIN;

DO $$
BEGIN
  IF current_database() <> 'intex_staff_rehearsal' THEN
    RAISE EXCEPTION 'Use the disposable intex_staff_rehearsal database';
  END IF;
END $$;

INSERT INTO staff_user (staff_email, staff_name, staff_role, auth_subject) VALUES
  ('staff@example.test', 'Demo Staff', 'editor', 'rehearsal-staff'),
  ('admin@example.test', 'Demo Admin', 'admin', 'rehearsal-admin');

INSERT INTO pillar (pillar_name, description) VALUES
  ('Education', 'Fictional education work'),
  ('Basic Human Needs', 'Fictional water and shelter work'),
  ('Job Creation', 'Fictional employment work');

INSERT INTO support_type (support_type_name) VALUES
  ('funding'), ('student projects'), ('mentoring'), ('expertise'), ('in-kind');

INSERT INTO project_or_business (project_name, entity_kind, pillar_id)
SELECT 'Demo community water tanks', 'Project', pillar_id FROM pillar WHERE pillar_name = 'Basic Human Needs';

INSERT INTO metric_type (metric_name, metric_unit) VALUES ('People Served', 'people'), ('Hours Logged', 'hours');
INSERT INTO entry_type_metric (entry_type, metric_type_id)
SELECT 'visit', metric_type_id FROM metric_type
WHERE metric_name IN ('People Served', 'Hours Logged');

WITH admin_account AS (
  SELECT staff_user_id FROM staff_user WHERE auth_subject = 'rehearsal-admin'
), problem AS (
  INSERT INTO university_problem (title, description, status, created_by_staff_id, published_by_staff_id, published_at)
  SELECT 'Demo rainwater maintenance', 'Prototype a maintenance checklist for village water tanks.',
    'open', staff_user_id, staff_user_id, now() FROM admin_account RETURNING problem_id
), application AS (
  INSERT INTO university_application (problem_id, team_name, contact_name, contact_email, proposal)
  SELECT problem_id, 'Demo Pacific University', 'Sample Applicant', 'pacific@example.test',
    'Test a maintenance prototype.' FROM problem RETURNING application_id
), approved AS (
  INSERT INTO university_application_review (application_id, project_fit, feasibility, team_readiness, community_benefit,
    revision, scored_by_staff_id, approved_by_staff_id, approved_at)
  SELECT application_id, 5, 4, 4, 5, 2, staff_user_id, staff_user_id, now()
  FROM application CROSS JOIN admin_account RETURNING application_id
), milestone AS (
  INSERT INTO university_milestone (application_id, title, target_date, status, created_by_staff_id)
  SELECT application_id, 'Pilot tank maintenance checklist', CURRENT_DATE, 'complete', staff_user_id
  FROM approved CROSS JOIN admin_account RETURNING milestone_id
), progress AS (
  INSERT INTO university_milestone_report (milestone_id, reported_on, summary, recorded_by_staff_id)
  SELECT milestone_id, CURRENT_DATE, 'Tested the draft checklist and logged pilot feedback.', staff_user_id
  FROM milestone CROSS JOIN admin_account
)
INSERT INTO university_funding_release (milestone_id, released_on, amount_sbd, reference, recorded_by_staff_id)
SELECT milestone_id, CURRENT_DATE, 1250.50, 'DEMO-SBD-001', staff_user_id FROM milestone CROSS JOIN admin_account;

COMMIT;
