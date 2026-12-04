BEGIN;

ALTER TABLE supporter DROP CONSTRAINT chk_supporter_crm_status;
ALTER TABLE supporter ADD CONSTRAINT chk_supporter_crm_status
  CHECK (crm_status IN ('New', 'Contacted', 'In conversation', 'Partner', 'Donor', 'Closed', 'Partner/Donor'));

ALTER TABLE ai_draft DROP CONSTRAINT ai_draft_source_check;
ALTER TABLE ai_draft ADD CONSTRAINT ai_draft_source_check
  CHECK (source = 'ai' OR (kind = 'public_content' AND source = 'template'));

COMMIT;
