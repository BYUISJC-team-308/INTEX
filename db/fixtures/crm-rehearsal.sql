BEGIN;

DO $$
BEGIN
  IF current_database() <> 'intex_staff_rehearsal'
    OR NOT EXISTS (SELECT 1 FROM staff_user WHERE auth_subject = 'rehearsal-staff' AND staff_email = 'staff@example.test')
    OR NOT EXISTS (SELECT 1 FROM staff_user WHERE auth_subject = 'rehearsal-admin' AND staff_email = 'admin@example.test') THEN
    RAISE EXCEPTION 'Load staff-rehearsal.sql in the disposable intex_staff_rehearsal database first';
  END IF;
END $$;

SELECT pg_advisory_xact_lock(40713, hashtext('crm-rehearsal-fixture'));

-- This smoke-test contact exists only after a local R11 rehearsal.
UPDATE supporter SET full_name = 'Avery Cole', phone = '+12085550108'
WHERE email = 'r11-check@example.test';

INSERT INTO country_state (country, state_province)
VALUES ('United States', 'Idaho'), ('Solomon Islands', 'Guadalcanal')
ON CONFLICT (country, state_province) DO NOTHING;

INSERT INTO organization (organization_name, org_category) VALUES
  ('Demo Island Learning Fund', 'Foundation'),
  ('Demo Pacific Technical College', 'University'),
  ('Demo Harbour Repair Cooperative', 'Business')
ON CONFLICT (organization_name) DO NOTHING;

WITH samples (email, full_name, phone, country, region, owner_subject, status) AS (
  VALUES
    ('crm-donor@example.test', 'Nora Bennett', '+12085550101', 'United States', 'Idaho', NULL, 'New'),
    ('crm-funder@example.test', 'Elliot Mercer', '+12085550102', 'Solomon Islands', 'Guadalcanal', 'rehearsal-staff', 'Contacted'),
    ('crm-university@example.test', 'Leah Palmer', '+12085550103', 'Solomon Islands', 'Guadalcanal', 'rehearsal-staff', 'In conversation'),
    ('crm-business@example.test', 'Miles Sutton', '+12085550104', 'Solomon Islands', 'Guadalcanal', 'rehearsal-admin', 'Partner/Donor'),
    ('crm-mentor@example.test', 'Clara Hayes', '+12085550105', 'United States', 'Idaho', NULL, 'New'),
    ('crm-other@example.test', 'Owen Foster', '+12085550106', 'United States', 'Idaho', 'rehearsal-admin', 'Closed')
)
INSERT INTO supporter (email, full_name, phone, location_id, owner_staff_id, crm_status)
SELECT s.email, s.full_name, s.phone, l.location_id, u.staff_user_id, s.status
FROM samples s
JOIN country_state l ON (l.country, l.state_province) = (s.country, s.region)
LEFT JOIN staff_user u ON u.auth_subject = s.owner_subject
ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name, phone = EXCLUDED.phone;

WITH samples (key, email, type, org, role, days_ago, replied, message, source, pillar, support, giving_range, program, newsletter) AS (
  VALUES
    ('donor-1', 'crm-donor@example.test', 'donor', NULL, NULL, 12, false,
      'Could I fund a school-supply kit? I would like to see an example of how results are reported.',
      '/get-involved', 'Education', 'funding', 'under_1k', NULL, false),
    ('donor-2', 'crm-donor@example.test', 'donor', NULL, NULL, 1, false,
      'I could also mentor a team that is learning to plan a small business.',
      '/contact', 'Job Creation', 'mentoring', 'exploring', NULL, true),
    ('funder-1', 'crm-funder@example.test', 'funder', 'Demo Island Learning Fund', 'Grants liaison', 10, false,
      'Could you share the reporting requirements for a clean-water grant?',
      '/contact', 'Basic Human Needs', 'funding', '5k_25k', NULL, false),
    ('university-1', 'crm-university@example.test', 'university', 'Demo Pacific Technical College', 'Faculty adviser', 8, false,
      'Our design students can help prototype a water-tank maintenance checklist.',
      '/get-involved', 'Basic Human Needs', 'student projects', NULL, 'Community Engineering', false),
    ('business-1', 'crm-business@example.test', 'business', 'Demo Harbour Repair Cooperative', 'Operations lead', 6, true,
      'We can offer repair tools and an apprenticeship session for local trainees.',
      '/get-involved', 'Job Creation', 'in-kind', NULL, NULL, false),
    ('mentor-1', 'crm-mentor@example.test', 'volunteer/mentor', NULL, NULL, 0, false,
      'I can volunteer to help review introductory lessons for adult learners.',
      '/contact', 'Education', 'expertise', NULL, NULL, false),
    ('other-1', 'crm-other@example.test', 'other', NULL, NULL, 14, true,
      'Where can I find public information about education projects?',
      '/contact', 'Education', 'expertise', NULL, NULL, false)
), inserted AS (
  INSERT INTO inquiry (supporter_id, organization_id, role_title, submitted_at, inquiry_type, message,
    contact_consent, source_page, first_staff_response_at, retry_key, request_fingerprint, newsletter_requested)
  SELECT u.supporter_id, o.organization_id, s.role, now() - make_interval(days => s.days_ago),
    s.type, s.message, true, s.source,
    CASE WHEN s.replied THEN now() - make_interval(days => s.days_ago - 1) END,
    'crm-rehearsal-' || s.key, encode(sha256(convert_to(s.key, 'UTF8')), 'hex'), s.newsletter
  FROM samples s JOIN supporter u ON u.email = s.email
  LEFT JOIN organization o ON o.organization_name = s.org
  ON CONFLICT (retry_key) DO NOTHING
  RETURNING inquiry_id, organization_id, retry_key
), seeded AS (
  SELECT i.inquiry_id, i.organization_id, s.pillar, s.support, s.giving_range, s.program
  FROM inserted i JOIN samples s ON i.retry_key = 'crm-rehearsal-' || s.key
), pillars AS (
  INSERT INTO inquiry_pillar (inquiry_id, pillar_id)
  SELECT i.inquiry_id, p.pillar_id FROM seeded i JOIN pillar p ON p.pillar_name = i.pillar
), support_types AS (
  INSERT INTO inquiry_support_type (inquiry_id, support_type_id)
  SELECT i.inquiry_id, t.support_type_id FROM seeded i JOIN support_type t ON t.support_type_name = i.support
), donor_details AS (
  INSERT INTO inquiry_donor_detail (inquiry_id, giving_range)
  SELECT inquiry_id, giving_range FROM seeded WHERE giving_range IS NOT NULL
)
INSERT INTO inquiry_university_detail (inquiry_id, university_org_id, program_name)
SELECT inquiry_id, organization_id, program FROM seeded WHERE program IS NOT NULL;

INSERT INTO supporter_note (supporter_id, author_staff_id, note_text)
SELECT s.supporter_id, u.staff_user_id, 'Demo note: agreed to send a checklist outline before discussing a pilot.'
FROM supporter s CROSS JOIN staff_user u
WHERE s.email = 'crm-university@example.test' AND u.auth_subject = 'rehearsal-staff'
  AND NOT EXISTS (SELECT 1 FROM supporter_note n WHERE n.supporter_id = s.supporter_id
    AND n.note_text = 'Demo note: agreed to send a checklist outline before discussing a pilot.');

UPDATE supporter_contact c SET contact_name = 'Iris Morgan', contact_phone = '+12085550107'
FROM supporter s
WHERE c.supporter_id = s.supporter_id AND s.email = 'crm-business@example.test'
  AND c.contact_email = 'crm-workshop@example.test';

INSERT INTO supporter_contact (supporter_id, contact_name, contact_email, contact_role, contact_phone)
SELECT s.supporter_id, 'Iris Morgan', 'crm-workshop@example.test', 'Workshop coordinator', '+12085550107'
FROM supporter s WHERE s.email = 'crm-business@example.test'
  AND NOT EXISTS (SELECT 1 FROM supporter_contact c WHERE c.supporter_id = s.supporter_id
    AND c.contact_email = 'crm-workshop@example.test');

COMMIT;
