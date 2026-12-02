-- Fictional R8 examples for a fresh disposable database. Run reference.sql first.
BEGIN;
SET LOCAL search_path TO public, pg_catalog;

DO $$
DECLARE
    education_id integer;
    needs_id integer;
    funding_id integer;
    hours_id integer;
    staff_id integer;
    org_id integer;
    contact_id integer;
    donor_id integer;
    university_id integer;
    project_key integer;
    visit_id integer;
    photo_key integer;
BEGIN
    IF current_database() <> 'intex_r8_rehearsal' THEN
        RAISE EXCEPTION 'R8 samples are for the disposable intex_r8_rehearsal database';
    END IF;

    SELECT pillar_id INTO STRICT education_id FROM pillar WHERE pillar_name = 'Education';
    SELECT pillar_id INTO STRICT needs_id FROM pillar WHERE pillar_name = 'Basic Human Needs';
    SELECT support_type_id INTO STRICT funding_id FROM support_type WHERE support_type_name = 'funding';
    SELECT metric_type_id INTO STRICT hours_id FROM metric_type WHERE metric_name = 'Hours Logged';

    INSERT INTO staff_user (staff_email, staff_name, staff_role)
    VALUES ('field.rehearsal@example.test', 'Rehearsal Staff', 'Field Officer')
    RETURNING staff_user_id INTO staff_id;

    INSERT INTO organization (organization_name, org_category)
    VALUES ('Fictional Training University', 'University')
    RETURNING organization_id INTO org_id;

    INSERT INTO supporter (email, full_name, location_id, owner_staff_id)
    VALUES ('supporter.rehearsal@example.test', 'Rehearsal Supporter',
        (SELECT location_id FROM country_state WHERE country = 'United States' AND state_province = 'Utah'),
        staff_id)
    RETURNING supporter_id INTO contact_id;

    INSERT INTO inquiry (supporter_id, submitted_at, inquiry_type, message, contact_consent, source_page)
    VALUES (contact_id, '2026-12-01 09:00:00+00', 'donor', 'Fictional request about supporting a project.', true, '/contact')
    RETURNING inquiry_id INTO donor_id;

    INSERT INTO inquiry (supporter_id, organization_id, role_title, submitted_at, inquiry_type, message, contact_consent, source_page)
    VALUES (contact_id, org_id, 'Program Coordinator', '2026-12-01 10:00:00+00', 'university',
        'Fictional follow-up about a student project.', true, '/contact')
    RETURNING inquiry_id INTO university_id;

    INSERT INTO supporter_note (supporter_id, author_staff_id, note_text)
    VALUES (contact_id, staff_id, 'Fictional follow-up for this rehearsal.');
    INSERT INTO supporter_contact (supporter_id, contact_name, contact_email, contact_role)
    VALUES (contact_id, 'Rehearsal Coordinator', 'coordinator.rehearsal@example.test', 'Program Coordinator');
    INSERT INTO inquiry_pillar (inquiry_id, pillar_id)
    VALUES (donor_id, needs_id), (university_id, education_id);
    INSERT INTO inquiry_support_type (inquiry_id, support_type_id)
    VALUES (donor_id, funding_id);
    INSERT INTO inquiry_donor_detail (inquiry_id, giving_range)
    VALUES (donor_id, 'Undecided');
    INSERT INTO inquiry_university_detail (inquiry_id, university_org_id, program_name)
    VALUES (university_id, org_id, 'Fictional Student Programs');

    INSERT INTO project_or_business (project_name, entity_kind, pillar_id)
    VALUES ('Fictional Field Training Project', 'Project', needs_id)
    RETURNING project_id INTO project_key;

    INSERT INTO field_entry (client_entry_uuid, project_id, recorded_by_staff_id, recorded_at,
        entry_date, entry_type, latitude, longitude, note)
    VALUES ('00000000-0000-4000-8000-000000000801', project_key, staff_id, '2026-12-01 12:00:00+00',
        '2026-12-01', 'visit', 0, 0, 'Synthetic rehearsal coordinates and activity.')
    RETURNING field_entry_id INTO visit_id;

    INSERT INTO field_entry (client_entry_uuid, project_id, recorded_by_staff_id, recorded_at,
        entry_date, entry_type, latitude, longitude, note)
    VALUES ('00000000-0000-4000-8000-000000000802', project_key, staff_id, '2026-12-01 13:00:00+00',
        '2026-12-01', 'story', 0, 0, 'Synthetic follow-up.');

    INSERT INTO field_entry_metric (field_entry_id, metric_type_id, metric_value)
    VALUES (visit_id, hours_id, 2);
    INSERT INTO entry_photo (field_entry_id, photo_url)
    VALUES (visit_id, 'https://example.invalid/r8-placeholder.jpg')
    RETURNING photo_id INTO photo_key;
    INSERT INTO entry_person_consent (field_entry_id, photo_id, person_name, consent_recorded)
    VALUES (visit_id, photo_key, 'Fictional Subject', false);
END;
$$;

COMMIT;
