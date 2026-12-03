BEGIN;

ALTER TABLE inquiry_notification_outbox
  ADD COLUMN next_attempt_at TIMESTAMPTZ,
  ADD COLUMN provider_message_id TEXT;

UPDATE inquiry_notification_outbox
SET next_attempt_at = now()
WHERE status = 'failed';

COMMIT;
