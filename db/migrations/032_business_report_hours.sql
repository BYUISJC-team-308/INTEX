BEGIN;

-- Business reports already capture hours. Allow the same approved metric used for visits.
INSERT INTO entry_type_metric (entry_type, metric_type_id)
SELECT 'business metrics', metric_type_id FROM metric_type WHERE metric_name = 'Hours Logged'
ON CONFLICT (entry_type, metric_type_id) DO NOTHING;

COMMIT;
