BEGIN;

ALTER TABLE supporter ADD COLUMN crm_revision INTEGER NOT NULL DEFAULT 1;

CREATE TABLE staff_audit_event (
  request_id UUID PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL,
  event JSONB NOT NULL
);

-- The rehearsal calendar uses weekdays in Solomon Islands time. Confirm holidays with SRCA.
CREATE FUNCTION inquiry_due_at(submitted TIMESTAMPTZ) RETURNS TIMESTAMPTZ
LANGUAGE sql STABLE STRICT AS $$
  SELECT ((local_time::date + day_offset) + local_time::time) AT TIME ZONE 'Pacific/Guadalcanal'
  FROM (SELECT submitted AT TIME ZONE 'Pacific/Guadalcanal' AS local_time) t
  CROSS JOIN generate_series(1, 7) AS days(day_offset)
  WHERE extract(isodow FROM local_time::date + day_offset) < 6
  ORDER BY day_offset OFFSET 4 LIMIT 1
$$;

COMMIT;
