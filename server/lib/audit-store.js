import { createAuditEvent } from './audit-event.js';

const SURFACES = new Set(['admin', 'field']);
const OUTCOMES = new Set(['allowed', 'denied']);

/**
 * Creates a PostgreSQL-backed store for sanitized M25 staff/field audit events.
 */
export function createStaffAuditStore(pool) {
  if (typeof pool?.query !== 'function') {
    throw new TypeError('A PostgreSQL pool is required for staff audit storage');
  }

  return {
    async record(input) {
      const event = createAuditEvent(input);
      const { rows: [row] } = await pool.query(
        `INSERT INTO staff_audit_event (
          occurred_at, request_id, actor_id, surface, action, target_type, target_id, outcome
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING audit_event_id AS "auditEventId", occurred_at AS "occurredAt",
          request_id AS "requestId", actor_id AS "actorId", surface, action,
          target_type AS "targetType", target_id AS "targetId", outcome`,
        [
          event.occurredAt,
          event.requestId,
          event.actorId,
          event.surface,
          event.action,
          event.targetType,
          event.targetId,
          event.outcome,
        ],
      );
      return row;
    },

    async listRecent({ limit = 50, surface, outcome } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
        throw new TypeError('limit must be an integer between 1 and 200');
      }
      const clauses = [];
      const values = [];
      if (surface !== undefined) {
        if (!SURFACES.has(surface)) throw new TypeError('surface must be admin or field');
        values.push(surface);
        clauses.push(`surface = $${values.length}`);
      }
      if (outcome !== undefined) {
        if (!OUTCOMES.has(outcome)) throw new TypeError('outcome must be allowed or denied');
        values.push(outcome);
        clauses.push(`outcome = $${values.length}`);
      }
      values.push(limit);
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const { rows } = await pool.query(
        `SELECT audit_event_id AS "auditEventId", occurred_at AS "occurredAt",
          request_id AS "requestId", actor_id AS "actorId", surface, action,
          target_type AS "targetType", target_id AS "targetId", outcome
        FROM staff_audit_event
        ${where}
        ORDER BY occurred_at DESC, audit_event_id DESC
        LIMIT $${values.length}`,
        values,
      );
      return rows;
    },
  };
}
