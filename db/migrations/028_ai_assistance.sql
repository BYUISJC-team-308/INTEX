BEGIN;

ALTER TABLE inquiry
  ADD COLUMN IF NOT EXISTS ai_use_consent BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ai_use_consent_granted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ai_use_consent_withdrawn_at TIMESTAMPTZ;

CREATE TABLE ai_triage_proposal (
  proposal_id SERIAL PRIMARY KEY,
  inquiry_id INTEGER NOT NULL REFERENCES inquiry(inquiry_id) ON DELETE CASCADE,
  input_schema TEXT NOT NULL,
  model_id TEXT NOT NULL,
  suggested_type TEXT NOT NULL,
  suggested_pillars JSONB NOT NULL DEFAULT '[]'::jsonb,
  suggested_value_hint TEXT NOT NULL,
  suggested_spam BOOLEAN NOT NULL,
  suggested_owner_queue TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'accepted', 'overridden', 'dismissed')),
  override_type TEXT,
  override_pillars JSONB,
  override_value_hint TEXT,
  override_spam BOOLEAN,
  override_owner_queue TEXT,
  override_reason TEXT,
  reviewed_by INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp()
);

CREATE INDEX ai_triage_proposal_inquiry_idx ON ai_triage_proposal (inquiry_id, proposal_id DESC);

CREATE TABLE ai_draft (
  draft_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  kind TEXT NOT NULL CHECK (kind IN ('inquiry_reply', 'public_content')),
  source TEXT NOT NULL DEFAULT 'ai' CHECK (source = 'ai'),
  inquiry_id INTEGER REFERENCES inquiry(inquiry_id) ON DELETE CASCADE,
  model_id TEXT NOT NULL,
  draft_text TEXT NOT NULL,
  source_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'approved', 'sent', 'published', 'rejected')),
  created_by INTEGER REFERENCES staff_user(staff_user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp()
);

CREATE INDEX ai_draft_inquiry_idx ON ai_draft (inquiry_id, updated_at DESC);

CREATE TABLE ai_approval (
  approval_id SERIAL PRIMARY KEY,
  draft_id TEXT NOT NULL REFERENCES ai_draft(draft_id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('inquiry_reply', 'public_content')),
  content_hash TEXT NOT NULL,
  approved_by TEXT NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'revoked')),
  sent_or_published_at TIMESTAMPTZ,
  provider_message_id TEXT,
  UNIQUE (draft_id, revision)
);

COMMIT;
