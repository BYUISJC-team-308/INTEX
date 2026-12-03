BEGIN;

ALTER TABLE mobile_field_reports ADD COLUMN IF NOT EXISTS expects_photo_upload boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS mobile_report_photo (
  report_id text NOT NULL REFERENCES mobile_field_reports(id) ON DELETE CASCADE,
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 4),
  media_type text NOT NULL CHECK (media_type IN ('image/jpeg', 'image/png')),
  image_bytes bytea NOT NULL CHECK (octet_length(image_bytes) BETWEEN 10 AND 921600),
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (report_id, position)
);

COMMIT;
