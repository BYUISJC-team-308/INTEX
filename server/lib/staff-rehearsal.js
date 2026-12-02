import { createHmac, randomBytes, scrypt as deriveKey, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import { setVerifiedStaff } from './staff-access.js';

const scrypt = promisify(deriveKey);
const cookieName = 'intex_rehearsal_session';
const cookieOptions = { httpOnly: true, sameSite: 'strict', path: '/' };
const challengeLifetime = 3 * 60_000;
const sessionLifetime = 30 * 60_000;
const passwordWindow = 60_000;
const maxPasswordAttempts = 12;
const maxSessions = 64;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function authenticatorSecret(secret) {
  return (secret.toString('hex').match(/.{1,2}/g) ?? [])
    .map((byte) => Number.parseInt(byte, 16).toString(2).padStart(8, '0')).join('')
    .match(/.{1,5}/g)?.map((bits) => alphabet[Number.parseInt(bits.padEnd(5, '0'), 2)]).join('') ?? '';
}

// RFC 6238, SHA-1 with a 30-second step and a six-digit authenticator code.
export function authenticatorCode(secret, step = Math.floor(Date.now() / 30_000)) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', secret).update(counter).digest();
  const offset = digest.at(-1) & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

export async function createStaffRehearsal({ origin, accounts, now = Date.now, fixedCode }) {
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin)) {
    throw new Error('Staff rehearsal requires an explicit IPv4 loopback origin');
  }
  if (fixedCode !== undefined && !/^\d{6}$/.test(fixedCode)) {
    throw new Error('The fixed rehearsal code must contain six digits');
  }
  const host = new URL(origin).host;
  const accountList = await Promise.all(accounts.map(async ({ password, ...account }) => {
    const salt = randomBytes(32);
    return { ...account, salt, passwordHash: await scrypt(password, salt, 64), lastStep: -1 };
  }));
  const users = new Map(accountList.map((account) => [account.email, account]));
  const dummySalt = randomBytes(32);
  const sessions = new Map();
  let attempts = [];
  const router = Router();
  const publicAccount = ({ email, role }) => ({ email, role });

  function requestGuard(req, res, next) {
    res.set('Cache-Control', 'no-store');
    if (req.get('Host') !== host) return res.status(403).json({ error: 'wrong_origin' });
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)
      && (req.get('Origin') !== origin || !req.is('application/json'))) {
      return res.status(403).json({ error: 'wrong_origin' });
    }
    return next();
  }

  function sessionId(req) {
    return /(?:^|;\s*)intex_rehearsal_session=([a-f0-9]{64})(?:;|$)/.exec(req.get('Cookie') ?? '')?.[1];
  }

  function readSession(req) {
    const id = sessionId(req);
    const session = sessions.get(id);
    if (session && session.expiresAt > now()) return session;
    sessions.delete(id);
    return null;
  }

  function rotateSession(req, res, account, mfaComplete) {
    sessions.delete(sessionId(req));
    const time = now();
    for (const [id, session] of sessions) if (session.expiresAt <= time) sessions.delete(id);
    if (sessions.size >= maxSessions) return false;
    const id = randomBytes(32).toString('hex');
    const maxAge = mfaComplete ? sessionLifetime : challengeLifetime;
    sessions.set(id, { account, mfaComplete, remaining: 5, expiresAt: time + maxAge });
    res.cookie(cookieName, id, { ...cookieOptions, maxAge });
    return true;
  }

  router.use(requestGuard);
  router.get('/session', (req, res) => {
    const session = readSession(req);
    return res.json({
      available: true,
      accounts: accountList.map(publicAccount),
      account: session?.mfaComplete ? publicAccount(session.account) : null,
      mfaRequired: Boolean(session && !session.mfaComplete),
      fixedCode: fixedCode !== undefined,
    });
  });

  router.post('/sign-in', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    if (!email || email.length > 254 || typeof password !== 'string' || !password || password.length > 256) {
      return res.status(400).json({ error: 'invalid_credentials' });
    }
    const time = now();
    attempts = attempts.filter((attempt) => attempt > time - passwordWindow);
    if (attempts.length >= maxPasswordAttempts) return res.status(429).json({ error: 'try_later' });
    attempts.push(time);
    const account = users.get(email);
    const result = await scrypt(password, account?.salt ?? dummySalt, 64);
    if (!account || !timingSafeEqual(result, account.passwordHash)) {
      return res.status(401).json({ error: 'invalid_credentials' });
    }
    if (!rotateSession(req, res, account, false)) return res.status(503).json({ error: 'sign_in_unavailable' });
    return res.json({ mfaRequired: true });
  });

  router.post('/verify-code', (req, res) => {
    const session = readSession(req);
    if (!session || session.mfaComplete) return res.status(401).json({ error: 'challenge_expired' });
    const code = req.body?.code;
    const step = Math.floor(now() / 30_000);
    const { account } = session;
    const isCode = typeof code === 'string' && /^\d{6}$/.test(code);
    const matchedStep = isCode && fixedCode === undefined
      ? [step, step - 1].find((candidate) => candidate > account.lastStep
        && timingSafeEqual(Buffer.from(code), Buffer.from(authenticatorCode(account.secret, candidate))))
      : undefined;
    const matchesFixedCode = fixedCode !== undefined && isCode && timingSafeEqual(Buffer.from(code), Buffer.from(fixedCode));
    if (matchedStep === undefined && !matchesFixedCode) {
      session.remaining -= 1;
      if (!session.remaining) {
        sessions.delete(sessionId(req));
        res.clearCookie(cookieName, cookieOptions);
        return res.status(401).json({ error: 'challenge_expired' });
      }
      return res.status(401).json({ error: 'invalid_code' });
    }
    if (!rotateSession(req, res, account, true)) return res.status(503).json({ error: 'sign_in_unavailable' });
    if (matchedStep !== undefined) account.lastStep = matchedStep;
    return res.json({ account: publicAccount(account) });
  });

  router.post('/sign-out', (req, res) => {
    sessions.delete(sessionId(req));
    res.clearCookie(cookieName, cookieOptions);
    return res.status(204).end();
  });

  function verifyStaff(req, res, next) {
    return requestGuard(req, res, () => {
      const session = readSession(req);
      if (session?.mfaComplete) {
        setVerifiedStaff(res, {
          staffId: session.account.staffId, role: session.account.role, sessionActive: true, mfaComplete: true,
        });
      }
      return next();
    });
  }

  return { router, verifyStaff };
}
