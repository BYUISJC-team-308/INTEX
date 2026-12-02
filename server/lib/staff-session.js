import { createHash, randomBytes } from 'node:crypto';

const COOKIE_NAME = '__Host-intex_staff';
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/u;
const MAX_AGE_SECONDS = 8 * 60 * 60;

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function validSubject(subject) {
  return typeof subject === 'string' && subject.trim() === subject
    && subject.length > 0 && subject.length <= 128;
}

export function staffSessionCookie(token) {
  if (!TOKEN_PATTERN.test(token)) throw new TypeError('Invalid session token');
  return `${COOKIE_NAME}=${token}; Path=/; Max-Age=${MAX_AGE_SECONDS}; Secure; HttpOnly; SameSite=Strict`;
}

export function clearStaffSessionCookie() {
  return `${COOKIE_NAME}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict`;
}

export function readStaffSessionCookie(header) {
  if (typeof header !== 'string') return null;
  const matches = header.split(';').map((part) => part.trim())
    .filter((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (matches.length !== 1) return null;
  const token = matches[0].slice(COOKIE_NAME.length + 1);
  return TOKEN_PATTERN.test(token) ? token : null;
}

export function createStaffSessionStore(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('A database pool is required');
  return {
    // Call only after a trusted provider has verified the subject and MFA.
    async issue({ subject, sessionActive, mfaComplete }) {
      if (!validSubject(subject) || sessionActive !== true || mfaComplete !== true) {
        throw new TypeError('An active MFA-complete identity is required');
      }
      const token = randomBytes(32).toString('base64url');
      const { rowCount } = await pool.query(`
        INSERT INTO staff_session (token_hash, auth_subject, mfa_completed_at, expires_at)
        SELECT $1, auth_subject, clock_timestamp(), clock_timestamp() + interval '8 hours'
        FROM staff_user WHERE auth_subject = $2 AND access_role IN ('admin', 'editor', 'viewer')
        RETURNING token_hash
      `, [tokenHash(token), subject]);
      return rowCount === 1 ? token : null;
    },
    async verify(token) {
      if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return null;
      const { rows } = await pool.query(`
        SELECT auth_subject FROM staff_session
        WHERE token_hash = $1 AND revoked_at IS NULL
          AND expires_at > clock_timestamp() AND mfa_completed_at IS NOT NULL
      `, [tokenHash(token)]);
      return rows.length === 1 ? {
        subject: rows[0].auth_subject, sessionActive: true, mfaComplete: true,
      } : null;
    },
    async revoke(token) {
      if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return false;
      const { rowCount } = await pool.query(`
        UPDATE staff_session SET revoked_at = clock_timestamp()
        WHERE token_hash = $1 AND revoked_at IS NULL
      `, [tokenHash(token)]);
      return rowCount === 1;
    },
  };
}

// Writes remain denied until the future login flow supplies a CSRF check.
export function createStaffSessionIdentityVerifier(store) {
  if (!store || typeof store.verify !== 'function') throw new TypeError('A session store is required');
  return async (req) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return null;
    return store.verify(readStaffSessionCookie(req.headers.cookie));
  };
}
