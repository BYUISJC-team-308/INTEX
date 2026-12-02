-- Run after create.sql, reference.sql and populate.sql on the disposable database.
BEGIN;
SET LOCAL search_path TO public, pg_catalog;

DO $$
DECLARE
    missing_tables text;
    visit_id integer;
    story_id integer;
    photo_key integer;
    hours_id integer;
BEGIN
    IF current_database() <> 'intex_r8_rehearsal' THEN
        RAISE EXCEPTION 'R8 verification requires the disposable intex_r8_rehearsal database';
    END IF;

    SELECT string_agg(name, ', ' ORDER BY name) INTO missing_tables
    FROM unnest(ARRAY[
        'pillar', 'support_type', 'country_state', 'organization', 'staff_user', 'supporter',
        'inquiry', 'supporter_note', 'supporter_contact', 'inquiry_pillar', 'inquiry_support_type',
        'inquiry_donor_detail', 'inquiry_university_detail', 'project_or_business', 'field_entry',
        'metric_type', 'entry_type_metric', 'field_entry_metric', 'entry_photo', 'entry_person_consent'
    ]) AS expected(name)
    WHERE NOT EXISTS (
        SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = expected.name
    );
    IF missing_tables IS NOT NULL THEN
        RAISE EXCEPTION 'Missing R8 tables: %', missing_tables;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM supporter s
        JOIN inquiry d ON d.supporter_id = s.supporter_id
        JOIN inquiry_donor_detail dd ON dd.inquiry_id = d.inquiry_id
        JOIN inquiry_support_type ist ON ist.inquiry_id = d.inquiry_id
        JOIN support_type st ON st.support_type_id = ist.support_type_id
        JOIN inquiry u ON u.supporter_id = s.supporter_id AND u.inquiry_id <> d.inquiry_id
        JOIN inquiry_university_detail ud ON ud.inquiry_id = u.inquiry_id
        JOIN organization o ON o.organization_id = ud.university_org_id AND o.organization_id = u.organization_id
        WHERE s.email = 'supporter.rehearsal@example.test'
          AND d.inquiry_type = 'donor' AND u.inquiry_type = 'university' AND st.support_type_name = 'funding'
    ) THEN
        RAISE EXCEPTION 'Expected one supporter with linked donor and university examples';
    END IF;

    SELECT f.field_entry_id, ph.photo_id, m.metric_type_id INTO STRICT visit_id, photo_key, hours_id
    FROM field_entry f
    JOIN project_or_business p ON p.project_id = f.project_id
    JOIN staff_user s ON s.staff_user_id = f.recorded_by_staff_id
    JOIN field_entry_metric fm ON fm.field_entry_id = f.field_entry_id
    JOIN metric_type m ON m.metric_type_id = fm.metric_type_id
    JOIN entry_photo ph ON ph.field_entry_id = f.field_entry_id
    JOIN entry_person_consent c ON c.field_entry_id = f.field_entry_id AND c.photo_id = ph.photo_id
    WHERE f.client_entry_uuid = '00000000-0000-4000-8000-000000000801'
      AND f.review_status = 'pending' AND m.metric_name = 'Hours Logged'
      AND s.staff_email = 'field.rehearsal@example.test' AND p.project_name = 'Fictional Field Training Project'
      AND NOT c.consent_recorded;
    SELECT field_entry_id INTO STRICT story_id FROM field_entry
    WHERE client_entry_uuid = '00000000-0000-4000-8000-000000000802' AND review_status = 'pending';

    BEGIN
        UPDATE field_entry SET client_entry_uuid = '00000000-0000-4000-8000-000000000801'
        WHERE field_entry_id = story_id;
        RAISE EXCEPTION 'Duplicate offline UUID was accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO entry_person_consent (field_entry_id, photo_id, person_name, consent_recorded)
        VALUES (story_id, photo_key, 'Mismatched Rehearsal Subject', false);
        RAISE EXCEPTION 'Consent referencing a photo on another report was accepted';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO entry_person_consent (field_entry_id, photo_id, person_name, is_minor, consent_recorded)
        VALUES (visit_id, photo_key, 'Fictional Minor', true, true);
        RAISE EXCEPTION 'Minor consent without a guardian was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO field_entry_metric (field_entry_id, metric_type_id, metric_value)
        VALUES (story_id, hours_id, 2);
        RAISE EXCEPTION 'An incompatible measure was accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> format('Metric ID %s is not permitted for field entry type "story"', hours_id) THEN
            RAISE;
        END IF;
    END;
END;
$$;

ROLLBACK;

SELECT 'R8: 20 base tables, CRM and field relationships, and four constraint checks passed' AS result;
