import { Router } from 'express';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { createStaffIdentityAdapter } from '../lib/staff-identity.js';
import {
  clearStaffSessionCookie, createStaffSessionIdentityVerifier,
  readStaffSessionCookie, staffSessionCsrfToken,
} from '../lib/staff-session.js';

// Mount only after a real identity provider, MFA and the HTTPS origin are ready.
export function createStaffSessionRouter({ pool, store, origin, csrfSecret }) {
  if (!store || typeof store.revoke !== 'function') throw new TypeError('A revocable session store is required');
  const verifyIdentity = createStaffSessionIdentityVerifier(store, { origin, csrfSecret });
  if (!origin || !csrfSecret) throw new TypeError('CSRF protection is required');
  const router = Router();
  router.use(createStaffIdentityAdapter(pool, verifyIdentity, { allowTemporaryTa: true }));
  router.use(requireStaffRoles('admin', 'editor', 'viewer'));

  router.get('/session', (req, res) => {
    const token = readStaffSessionCookie(req.headers.cookie);
    const { role, staffId, isSuperAdmin, name, email } = getVerifiedStaff(res);
    res.json({
      role,
      staffId,
      isSuperAdmin: isSuperAdmin === true,
      name: name ?? null,
      email: email ?? null,
      csrfToken: staffSessionCsrfToken(token, csrfSecret),
    });
  });

  router.post('/logout', async (req, res) => {
    try {
      await store.revoke(readStaffSessionCookie(req.headers.cookie));
      res.set('Set-Cookie', clearStaffSessionCookie());
      return res.status(204).end();
    } catch {
      console.error('Staff logout revocation failed');
      return res.status(503).json({ error: 'staff_auth_unavailable' });
    }
  });
  return router;
}
