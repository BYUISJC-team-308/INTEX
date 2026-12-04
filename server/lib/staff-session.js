import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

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

function validSecret(secret) {
  return (typeof secret === 'string' && Buffer.byteLength(secret) >= 32)
    || (Buffer.isBuffer(secret) && secret.length >= 32);
}

function validOrigin(origin) {
  if (typeof origin !== 'string') return false;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === 'https:' && parsed.origin === origin
      && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function staffSessionCsrfToken(token, secret) {
  if (!TOKEN_PATTERN.test(token) || !validSecret(secret)) {
    throw new TypeError('A session token and strong CSRF secret are required');
  }
  return createHmac('sha256', secret).update('intex-staff-csrf-v1\0').update(token).digest('base64url');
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

export function createStaffSessionStore(pool, temporaryTa) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('A database pool is required');
  return {
    // The TA account is issued only by its separate provider and expires at the grant deadline.
    async issue({ subject, sessionActive, mfaComplete, temporaryTa: isTa }) {
      if (isTa === true && validSubject(subject) && sessionActive === true) {
        if (subject !== temporaryTa?.subject) return null;
        const token = randomBytes(32).toString('base64url');
        const { rowCount } = await pool.query(`
          INSERT INTO staff_session (token_hash, auth_subject, mfa_completed_at, expires_at)
          SELECT $1, auth_subject, NULL,
            LEAST($3::timestamptz, clock_timestamp() + interval '8 hours')
          FROM staff_user
          WHERE auth_subject = $2 AND access_role = 'admin' AND is_super_admin IS NOT TRUE
            AND $3::timestamptz > statement_timestamp() + interval '1 second'
          RETURNING token_hash
        `, [tokenHash(token), subject, temporaryTa.expiresAt]);
        return rowCount === 1 ? token : null;
      }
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
        SELECT auth_subject, mfa_completed_at IS NOT NULL AS mfa_complete FROM staff_session
        WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > clock_timestamp()
          AND (mfa_completed_at IS NOT NULL
            OR (auth_subject = $2 AND $3::timestamptz > clock_timestamp()))
      `, [tokenHash(token), temporaryTa?.subject, temporaryTa?.expiresAt]);
      if (rows.length !== 1) return null;
      const { auth_subject: subject, mfa_complete: mfaComplete } = rows[0];
      return { subject, sessionActive: true, ...(mfaComplete ? { mfaComplete } : { temporaryTa: true }) };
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

// The browser must present both its cookie and a same-origin CSRF token for writes.
// Without a configured origin and strong secret, write requests remain closed.
export function createStaffSessionIdentityVerifier(store, { origin, csrfSecret } = {}) {
  if (!store || typeof store.verify !== 'function') throw new TypeError('A session store is required');
  if ((origin || csrfSecret) && (!validOrigin(origin) || !validSecret(csrfSecret))) {
    throw new TypeError('An HTTPS origin and strong CSRF secret are required together');
  }
  return async (req) => {
    const token = readStaffSessionCookie(req.headers.cookie);
    if (!token) return null;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (!origin || req.headers.origin !== origin) return null;
      const supplied = req.headers['x-csrf-token'];
      if (typeof supplied !== 'string' || !TOKEN_PATTERN.test(supplied)) return null;
      const expected = staffSessionCsrfToken(token, csrfSecret);
      if (!timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) return null;
    }
    return store.verify(token);
  };
}
