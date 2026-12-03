BEGIN;

ALTER TABLE staff_user
  ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN NOT NULL DEFAULT false;

-- Promote the earliest active admin account as initial Super Admin if none exists yet.
UPDATE staff_user
SET is_super_admin = true
WHERE staff_user_id = (
  SELECT staff_user_id
  FROM staff_user
  WHERE access_role = 'admin' AND auth_subject IS NOT NULL
  ORDER BY staff_user_id
  LIMIT 1
)
AND NOT EXISTS (
  SELECT 1 FROM staff_user WHERE is_super_admin = true AND auth_subject IS NOT NULL
);

COMMIT;
