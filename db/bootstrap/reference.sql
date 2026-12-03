-- R8 production reference data from the IS 402 schema.
-- Existing reference records are kept when this script is rerun.

BEGIN;
SET LOCAL search_path TO public, pg_catalog;

INSERT INTO pillar (pillar_name, description) VALUES
('Education', 'Tuition fees, school uniforms, classroom access, and university partnerships.'),
('Basic Human Needs', 'Clean water (WASH) stations, sanitation, emergency food support, and shelter.'),
('Job Creation', 'Microloans, cooperative processing, small business mentoring, and local employment.')
ON CONFLICT (pillar_name) DO NOTHING;

INSERT INTO support_type (support_type_name) VALUES
('funding'),
('student projects'),
('mentoring'),
('expertise'),
('in-kind')
ON CONFLICT (support_type_name) DO NOTHING;

INSERT INTO country_state (country, state_province) VALUES
('United States', 'Utah'),
('Australia', 'Queensland'),
('Solomon Islands', 'Guadalcanal')
ON CONFLICT (country, state_province) DO NOTHING;

INSERT INTO metric_type (metric_name, metric_unit) VALUES
('People Served', 'people'),
('Hours Logged', 'hours'),
('Employees', 'people'),
('Monthly Revenue', 'SBD')
ON CONFLICT (metric_name) DO NOTHING;

INSERT INTO entry_type_metric (entry_type, metric_type_id)
SELECT association.entry_type, metric.metric_type_id
FROM (VALUES
    ('visit', 'People Served'),
    ('visit', 'Hours Logged'),
    ('people served', 'People Served'),
    ('people served', 'Hours Logged'),
    ('people served', 'Employees'),
    ('business metrics', 'Employees'),
    ('business metrics', 'Hours Logged'),
    ('business metrics', 'Monthly Revenue'),
    ('story', 'People Served')
) AS association(entry_type, metric_name)
JOIN metric_type AS metric USING (metric_name)
ON CONFLICT (entry_type, metric_type_id) DO NOTHING;

COMMIT;
