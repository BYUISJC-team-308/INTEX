import { createHmac } from 'node:crypto';
import { rateWindowDecision } from './inquiry-protection.js';

// The global bucket bounds bursts even when a sender changes email each time.
// A database transaction and one advisory lock serialize decisions across app instances.
export function createPostgresInquiryRateLimiter(pool, {
  secret, windowMs = 60_000, maxGlobal = 60, maxContact = 5,
} = {}) {
  const key = Buffer.isBuffer(secret) ? secret : typeof secret === 'string' ? Buffer.from(secret) : null;
  if (typeof pool?.connect !== 'function' || !key || key.length < 32
    || !Number.isInteger(windowMs) || windowMs < 1_000 || windowMs > 86_400_000
    || !Number.isInteger(maxGlobal) || maxGlobal < 1
    || !Number.isInteger(maxContact) || maxContact < 1) {
    throw new TypeError('Invalid inquiry rate limiter configuration');
  }
  const digest = (bucket) => createHmac('sha256', key).update(bucket).digest('hex');
  const globalHash = digest('global');

  return {
    async consume(email) {
      const contactHash = typeof email === 'string' && email ? digest(`contact:${email}`) : null;
      const hashes = contactHash ? [globalHash, contactHash] : [globalHash];
      const db = await pool.connect();
      try {
        await db.query('BEGIN');
        await db.query("SET LOCAL lock_timeout = '2s'");
        await db.query('SELECT pg_advisory_xact_lock(40714, 1)');
        const { rows: [{ now: databaseNow }] } = await db.query('SELECT clock_timestamp() AS now');
        const now = new Date(databaseNow).getTime();
        if (!Number.isFinite(now)) throw new Error('Database clock unavailable');
        const cutoff = new Date(now - windowMs);
        // Purge all expired rows so changing identities cannot grow the table forever.
        await db.query('DELETE FROM inquiry_rate_attempt WHERE attempted_at <= $1', [cutoff]);
        const { rows } = await db.query(`
          SELECT key_hash, attempted_at FROM inquiry_rate_attempt
          WHERE key_hash = ANY($1::text[]) AND attempted_at > $2
          ORDER BY attempted_at
        `, [hashes, cutoff]);
        const times = (hash) => rows.filter((row) => row.key_hash === hash)
          .map((row) => new Date(row.attempted_at).getTime());
        const global = rateWindowDecision(times(globalHash), now, { windowMs, maxAttempts: maxGlobal });
        const contact = contactHash
          ? rateWindowDecision(times(contactHash), now, { windowMs, maxAttempts: maxContact })
          : { allowed: true, retryAfterMs: 0 };
        if (!global.allowed || !contact.allowed) {
          await db.query('COMMIT');
          return { allowed: false, retryAfterMs: Math.max(global.retryAfterMs, contact.retryAfterMs) };
        }
        await db.query(`
          INSERT INTO inquiry_rate_attempt (key_hash, attempted_at)
          SELECT unnest($1::text[]), $2::timestamptz
        `, [hashes, new Date(now)]);
        await db.query('COMMIT');
        return { allowed: true, retryAfterMs: 0 };
      } catch (error) {
        try { await db.query('ROLLBACK'); } catch { /* Keep the original failure. */ }
        throw error;
      } finally {
        db.release();
      }
    },
  };
}
