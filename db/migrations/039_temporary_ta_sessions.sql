BEGIN;

-- Email-MFA sessions keep their original timestamp. The temporary TA grant has no MFA timestamp.
ALTER TABLE staff_session ALTER COLUMN mfa_completed_at DROP NOT NULL;

COMMIT;
