import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const STATE_COOKIE = '__Host-intex_oauth';
const OPAQUE = /^[A-Za-z0-9_-]{43}$/u;
const digest = (value) => createHash('sha256').update(value).digest('hex');

export function oauthStateCookie(state) {
  if (!OPAQUE.test(state)) throw new TypeError('Invalid OAuth state');
  return `${STATE_COOKIE}=${state}; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax`;
}

export function clearOauthStateCookie() {
  return `${STATE_COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`;
}

export function readOauthStateCookie(header) {
  if (typeof header !== 'string') return null;
  const matches = header.split(';').map((part) => part.trim())
    .filter((part) => part.startsWith(`${STATE_COOKIE}=`));
  if (matches.length !== 1) return null;
  const value = matches[0].slice(STATE_COOKIE.length + 1);
  return OPAQUE.test(value) ? value : null;
}

export function matchingOauthState(a, b) {
  return typeof a === 'string' && typeof b === 'string' && OPAQUE.test(a)
    && OPAQUE.test(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export function createStaffOauthStore(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('A database pool is required');
  return {
    async start() {
      const state = randomBytes(32).toString('base64url');
      const verifier = randomBytes(32).toString('base64url');
      const nonce = randomBytes(32).toString('base64url');
      await pool.query('DELETE FROM staff_oauth_attempt WHERE expires_at <= clock_timestamp()');
      await pool.query(`
        INSERT INTO staff_oauth_attempt (state_hash, code_verifier, nonce)
        VALUES ($1, $2, $3)
      `, [digest(state), verifier, nonce]);
      return { state, nonce, challenge: createHash('sha256').update(verifier).digest('base64url') };
    },
    async consume(state) {
      if (typeof state !== 'string' || !OPAQUE.test(state)) return null;
      const { rows } = await pool.query(`
        DELETE FROM staff_oauth_attempt
        WHERE state_hash = $1 AND expires_at > clock_timestamp()
        RETURNING code_verifier AS verifier, nonce
      `, [digest(state)]);
      return rows[0] ?? null;
    },
  };
}
