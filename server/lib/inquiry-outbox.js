import { planAssignedStaffAlert, planInquiryAcknowledgment, planInquiryNotifications } from './inquiry-notifications.js';
import { randomUUID } from 'node:crypto';

/**
 * Creates a PostgreSQL-backed durable outbox for inquiry acknowledgments and
 * assigned-staff alerts. Real sending requires a configured transport and
 * authenticated SRCA sender domain (C10).
 */
export function createInquiryNotificationOutbox(pool, { transport, maxAttempts = 5 } = {}) {
  if (typeof pool?.query !== 'function') {
    throw new TypeError('A PostgreSQL pool is required for the notification outbox');
  }
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 20) {
    throw new TypeError('maxAttempts must be an integer between 1 and 20');
  }

  async function enqueueMessages(input, messages, db = pool) {
    const inquiryId = input.inquiryId.trim();
    const inserted = [];
    for (const message of messages) {
      const { rows } = await db.query(
        `INSERT INTO inquiry_notification_outbox (
          notification_key, inquiry_id, kind, recipient_email, subject, body_text
        ) VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (notification_key) DO NOTHING
        RETURNING outbox_id AS "outboxId", notification_key AS key, kind, status`,
        [message.key, inquiryId, message.kind, message.to, message.subject, message.text],
      );
      if (rows[0]) inserted.push(rows[0]);
    }
    return inserted;
  }

  return {
    async enqueue(input, db) {
      return enqueueMessages(input, planInquiryNotifications(input), db);
    },
    async enqueueAcknowledgment(input, db) {
      return enqueueMessages(input, [planInquiryAcknowledgment(input)], db);
    },
    async enqueueStaffAlert(input, db) {
      return enqueueMessages(input, [planAssignedStaffAlert(input)], db);
    },

    async deliverPending({ limit = 25 } = {}) {
      if (typeof transport?.send !== 'function') {
        throw new TypeError('A mail transport with send() is required for delivery');
      }
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new TypeError('limit must be an integer between 1 and 100');
      }

      const claimToken = randomUUID();
      const { rows } = await pool.query(
        `WITH due AS (
          SELECT outbox_id FROM inquiry_notification_outbox
          WHERE (status = 'pending'
            OR (status = 'failed' AND next_attempt_at <= now())
            OR (status = 'sending' AND claimed_at < now() - interval '15 minutes'))
            AND attempts < $1
          ORDER BY created_at ASC, outbox_id ASC
          LIMIT $2 FOR UPDATE SKIP LOCKED
        )
        UPDATE inquiry_notification_outbox AS outbox
        SET status = 'sending', attempts = outbox.attempts + 1,
          claim_token = $3, claimed_at = now(), next_attempt_at = NULL
        FROM due WHERE outbox.outbox_id = due.outbox_id
        RETURNING outbox.outbox_id AS "outboxId", outbox.notification_key AS key,
          outbox.kind, outbox.recipient_email AS "to", outbox.subject,
          outbox.body_text AS text`,
        [maxAttempts, limit, claimToken],
      );

      let sent = 0;
      let failed = 0;
      for (const row of rows) {
        let delivery;
        try {
          delivery = await transport.send({
            key: row.key,
            kind: row.kind,
            to: row.to,
            subject: row.subject,
            text: row.text,
          });
        } catch (error) {
          const message = /^[A-Za-z0-9_]{1,80}$/u.test(error?.message)
            ? error.message : 'delivery_failed';
          const result = await pool.query(
            `UPDATE inquiry_notification_outbox
            SET status = 'failed', last_error = $3,
              claim_token = NULL, claimed_at = NULL,
              next_attempt_at = now() + make_interval(secs =>
                LEAST(3600, 60 * power(2, attempts - 1)::integer))
            WHERE outbox_id = $1 AND claim_token = $2 AND status = 'sending'`,
            [row.outboxId, claimToken, message],
          );
          if (result.rowCount !== 1) throw new Error('Outbox claim expired during delivery');
          failed += 1;
          continue;
        }
        const result = await pool.query(
          `UPDATE inquiry_notification_outbox
          SET status = 'sent', last_error = NULL, sent_at = now(),
            provider_message_id = $3, claim_token = NULL, claimed_at = NULL
          WHERE outbox_id = $1 AND claim_token = $2 AND status = 'sending'`,
          [row.outboxId, claimToken, delivery?.messageId ?? null],
        );
        if (result.rowCount !== 1) throw new Error('Outbox claim expired during delivery');
        sent += 1;
      }

      return { attempted: rows.length, sent, failed };
    },
  };
}
