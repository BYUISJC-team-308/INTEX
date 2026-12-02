import { Router } from 'express';
import { requireStaffRoles } from '../lib/staff-access.js';
import { parseInquiry, saveInquiry } from '../lib/crm-intake.js';
import { normalizeInquiryEmail, normalizeInquiryRetryKey } from '../lib/inquiry-protection.js';

export function createInquiryRouter(pool, rateLimiter) {
  if (typeof rateLimiter?.consume !== 'function') {
    throw new TypeError('Public inquiry intake requires a shared rate limiter');
  }
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.get('/status', (_req, res) => res.json({ available: true }));
  router.post('/', async (req, res) => {
    try {
      // Count malformed submissions too. No raw email or request body enters the limiter store.
      const result = await rateLimiter.consume(normalizeInquiryEmail(req.body?.email));
      if (typeof result?.allowed !== 'boolean') throw new TypeError('Invalid rate decision');
      if (!result.allowed) {
        const seconds = Math.max(1, Math.ceil(result.retryAfterMs / 1_000));
        if (!Number.isFinite(seconds)) throw new TypeError('Invalid retry interval');
        return res.set('Retry-After', String(seconds)).status(429).json({ error: 'rate_limited' });
      }
    } catch {
      return res.status(503).json({ error: 'inquiry_unavailable' });
    }
    const key = normalizeInquiryRetryKey(req.get('Idempotency-Key'));
    let inquiry;
    try {
      if (!key) throw new TypeError();
      inquiry = parseInquiry(req.body);
    } catch {
      return res.status(400).json({ error: 'invalid_inquiry' });
    }
    try {
      const saved = await saveInquiry(pool, inquiry, key);
      if (!saved) return res.status(409).json({ error: 'inquiry_retry_conflict' });
      return res.status(saved.replay ? 200 : 201).json({ received: true });
    } catch {
      // Database diagnostics can include submitted values. Keep them out of public responses and app logs.
      return res.status(503).json({ error: 'inquiry_unavailable' });
    }
  });
  return router;
}

export function createCrmRouter(pool, verifyStaff) {
  const router = Router();
  router.get('/contacts', verifyStaff, requireStaffRoles('admin', 'editor', 'viewer'), async (_req, res) => {
    const { rows } = await pool.query(`
      SELECT s.supporter_id AS id, s.full_name AS name, s.email, s.crm_status AS status,
             i.submitted_at AS "latestInquiryAt",
             i.message AS "latestMessage", i.inquiry_count AS "inquiryCount"
      FROM supporter s
      JOIN LATERAL (
        SELECT submitted_at, message, count(*) OVER ()::integer AS inquiry_count
        FROM inquiry WHERE supporter_id = s.supporter_id
        ORDER BY submitted_at DESC, inquiry_id DESC LIMIT 1
      ) i ON true
      ORDER BY i.submitted_at DESC, s.supporter_id DESC LIMIT 50
    `);
    res.json({ contacts: rows });
  });
  return router;
}
