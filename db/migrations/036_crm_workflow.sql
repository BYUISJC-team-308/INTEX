BEGIN;

ALTER TABLE supporter DROP CONSTRAINT chk_supporter_crm_status;
ALTER TABLE supporter ADD CONSTRAINT chk_supporter_crm_status
  CHECK (crm_status IN ('New', 'Contacted', 'In conversation', 'Partner', 'Donor', 'Closed', 'Partner/Donor'));

COMMIT;
