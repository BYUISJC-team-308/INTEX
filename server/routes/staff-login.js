import { Router } from 'express';
import { clearOauthStateCookie, matchingOauthState, oauthStateCookie,
  readOauthStateCookie } from '../lib/staff-oauth.js';
import { staffSessionCookie } from '../lib/staff-session.js';

// The default app does not mount this router. Keep it closed until origin HTTPS,
// Cognito enrollment, role grants and end-to-end verification are complete.
export function createStaffLoginRouter({ oauthStore, provider, sessionStore, loginLimiter }) {
  if (!oauthStore || typeof oauthStore.start !== 'function' || typeof oauthStore.consume !== 'function'
    || !provider || typeof provider.authorizeUrl !== 'function'
    || typeof provider.logoutUrl !== 'function'
    || typeof provider.exchangeAndVerify !== 'function'
    || !sessionStore || typeof sessionStore.issue !== 'function'
    || !loginLimiter || typeof loginLimiter.consume !== 'function') {
    throw new TypeError('OAuth, Cognito, session and shared rate-limit services are required');
  }
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  router.get('/login', async (_req, res) => {
    let limit;
    try {
      limit = await loginLimiter.consume();
    } catch {
      console.error('Staff login rate limit unavailable');
      return res.status(503).json({ error: 'staff_auth_unavailable' });
    }
    if (!limit.allowed) {
      res.set('Retry-After', String(Math.max(1, Math.ceil(limit.retryAfterMs / 1_000))));
      return res.status(429).json({ error: 'too_many_requests' });
    }
    try {
      const attempt = await oauthStore.start();
      res.set('Set-Cookie', oauthStateCookie(attempt.state));
      return res.redirect(302, provider.authorizeUrl(attempt));
    } catch {
      console.error('Staff login start failed');
      return res.status(503).json({ error: 'staff_auth_unavailable' });
    }
  });

  router.get('/logout', (_req, res) => res.redirect(302, provider.logoutUrl()));

  router.get('/callback', async (req, res) => {
    res.set('Set-Cookie', clearOauthStateCookie());
    const state = req.query.state;
    const code = req.query.code;
    const cookieState = readOauthStateCookie(req.headers.cookie);
    if (!matchingOauthState(state, cookieState)
      || typeof code !== 'string' || code.length < 1 || code.length > 2048) {
      return res.status(401).json({ error: 'authentication_required' });
    }
    let attempt;
    try {
      attempt = await oauthStore.consume(state);
    } catch {
      console.error('Staff OAuth attempt lookup failed');
      return res.status(503).json({ error: 'staff_auth_unavailable' });
    }
    if (!attempt) return res.status(401).json({ error: 'authentication_required' });
    let identity;
    try {
      identity = await provider.exchangeAndVerify(code, attempt.verifier, attempt.nonce);
    } catch {
      return res.status(401).json({ error: 'authentication_required' });
    }
    try {
      const token = await sessionStore.issue(identity);
      if (!token) return res.status(403).json({ error: 'forbidden' });
      res.set('Set-Cookie', [clearOauthStateCookie(), staffSessionCookie(token)]);
      return res.redirect(303, '/admin');
    } catch {
      console.error('Staff session issuance failed');
      return res.status(503).json({ error: 'staff_auth_unavailable' });
    }
  });
  return router;
}
