import { setVerifiedStaff } from './staff-access.js';

// verifyIdentity must be a trusted server-side session/MFA verifier. This
// adapter never interprets client-supplied roles or unverified JWT claims.
export function createStaffIdentityAdapter(pool, verifyIdentity, { allowTemporaryTa = false } = {}) {
  if (!pool || typeof pool.query !== 'function' || typeof verifyIdentity !== 'function') {
    throw new TypeError('A database pool and trusted identity verifier are required');
  }
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    let identity;
    try {
      identity = await verifyIdentity(req);
    } catch {
      console.error('Staff identity verification failed');
      return res.status(503).json({ error: 'staff_auth_unavailable' });
    }
    if (!identity || typeof identity.subject !== 'string' || !identity.subject.trim()
      || identity.sessionActive !== true
      || (identity.mfaComplete !== true && !(allowTemporaryTa && identity.temporaryTa === true))) {
      return res.status(401).json({ error: 'authentication_required' });
    }
    try {
      let rows;
      try {
        ({ rows } = await pool.query(
          'SELECT access_role, is_super_admin, staff_name, staff_email FROM staff_user WHERE auth_subject = $1',
          [identity.subject],
        ));
      } catch (error) {
        if (error?.code !== '42703') throw error;
        ({ rows } = await pool.query(
          'SELECT access_role FROM staff_user WHERE auth_subject = $1', [identity.subject],
        ));
      }
      if (rows.length !== 1 || !['admin', 'editor', 'viewer'].includes(rows[0].access_role)) {
        return res.status(403).json({ error: 'forbidden' });
      }
      if (identity.temporaryTa === true
        && (rows[0].access_role !== 'admin' || rows[0].is_super_admin === true)) {
        return res.status(403).json({ error: 'forbidden' });
      }
      setVerifiedStaff(res, {
        staffId: identity.subject,
        role: rows[0].access_role,
        isSuperAdmin: rows[0].is_super_admin === true,
        name: rows[0].staff_name,
        email: rows[0].staff_email,
        sessionActive: true,
        mfaComplete: identity.mfaComplete === true,
        temporaryTa: identity.temporaryTa === true,
      });
      return next();
    } catch {
      console.error('Staff role lookup failed');
      return res.status(503).json({ error: 'staff_auth_unavailable' });
    }
  };
}
