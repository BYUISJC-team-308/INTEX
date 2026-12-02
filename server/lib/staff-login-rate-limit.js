// One PostgreSQL advisory lock serializes login-start decisions across app
// instances. A global cap bounds anonymous OAuth-state creation without
// trusting spoofable proxy headers for client identity.
export function createStaffLoginRateLimiter(pool, { windowMs = 60_000, maxStarts = 30 } = {}) {
  if (typeof pool?.connect !== 'function' || !Number.isInteger(windowMs)
    || windowMs < 1_000 || windowMs > 86_400_000
    || !Number.isInteger(maxStarts) || maxStarts < 1) {
    throw new TypeError('Invalid staff login rate limiter configuration');
  }
  return {
    async consume() {
      const db = await pool.connect();
      try {
        await db.query('BEGIN');
        await db.query("SET LOCAL lock_timeout = '2s'");
        await db.query('SELECT pg_advisory_xact_lock(40714, 2)');
        const { rows: [{ now: databaseNow }] } = await db.query('SELECT clock_timestamp() AS now');
        const now = new Date(databaseNow).getTime();
        if (!Number.isFinite(now)) throw new Error('Database clock unavailable');
        const cutoff = new Date(now - windowMs);
        await db.query('DELETE FROM staff_login_rate_attempt WHERE attempted_at <= $1', [cutoff]);
        const { rows } = await db.query(`
          SELECT attempted_at FROM staff_login_rate_attempt
          WHERE attempted_at > $1 ORDER BY attempted_at
        `, [cutoff]);
        if (rows.length >= maxStarts) {
          const retryAfterMs = Math.max(1,
            new Date(rows[0].attempted_at).getTime() + windowMs - now);
          await db.query('COMMIT');
          return { allowed: false, retryAfterMs };
        }
        await db.query('INSERT INTO staff_login_rate_attempt (attempted_at) VALUES ($1)', [new Date(now)]);
        await db.query('COMMIT');
        return { allowed: true, retryAfterMs: 0 };
      } catch (error) {
        try { await db.query('ROLLBACK'); } catch { /* Preserve original failure. */ }
        throw error;
      } finally {
        db.release();
      }
    },
  };
}
