import { planInquiryNotifications } from './inquiry-notifications.js';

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

  return {
    async enqueue(input) {
      const messages = planInquiryNotifications(input);
      const inquiryId = input.inquiryId.trim();
      const inserted = [];
      for (const message of messages) {
        const { rows } = await pool.query(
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
    },

    async deliverPending({ limit = 25 } = {}) {
      if (typeof transport?.send !== 'function') {
        throw new TypeError('A mail transport with send() is required for delivery');
      }
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new TypeError('limit must be an integer between 1 and 100');
      }

      const { rows } = await pool.query(
        `SELECT outbox_id AS "outboxId", notification_key AS key, kind,
          recipient_email AS "to", subject, body_text AS text, attempts
        FROM inquiry_notification_outbox
        WHERE status IN ('pending', 'failed') AND attempts < $1
        ORDER BY created_at ASC, outbox_id ASC
        LIMIT $2`,
        [maxAttempts, limit],
      );

      let sent = 0;
      let failed = 0;
      for (const row of rows) {
        try {
          await transport.send({
            key: row.key,
            kind: row.kind,
            to: row.to,
            subject: row.subject,
            text: row.text,
          });
          await pool.query(
            `UPDATE inquiry_notification_outbox
            SET status = 'sent', attempts = attempts + 1, last_error = NULL, sent_at = now()
            WHERE outbox_id = $1`,
            [row.outboxId],
          );
          sent += 1;
        } catch (error) {
          const message = String(error?.message || 'delivery_failed').slice(0, 300);
          await pool.query(
            `UPDATE inquiry_notification_outbox
            SET status = 'failed', attempts = attempts + 1, last_error = $2
            WHERE outbox_id = $1`,
            [row.outboxId, message],
          );
          failed += 1;
        }
      }

      return { attempted: rows.length, sent, failed };
    },
  };
}
