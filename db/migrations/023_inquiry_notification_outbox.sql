CREATE TABLE IF NOT EXISTS inquiry_notification_outbox (
  outbox_id BIGSERIAL PRIMARY KEY,
  notification_key TEXT NOT NULL UNIQUE,
  inquiry_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('acknowledgment', 'assigned_staff_alert')),
  recipient_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  claim_token UUID,
  claimed_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_inquiry_notification_outbox_pending
  ON inquiry_notification_outbox (status, created_at)
  WHERE status IN ('pending', 'failed', 'sending');
