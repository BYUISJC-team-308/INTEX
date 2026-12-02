BEGIN;

-- Job titles in staff_role are not application permissions. A NULL access role
-- denies access until an administrator explicitly grants one.
ALTER TABLE staff_user
  ADD COLUMN access_role VARCHAR(10);

ALTER TABLE staff_user
  ADD CONSTRAINT chk_staff_user_access_role
  CHECK (access_role IS NULL OR access_role IN ('admin', 'editor', 'viewer'));

COMMIT;
