const STAFF_ROLES = new Set(['admin', 'editor', 'viewer']);
const verifiedStaff = new WeakMap();

export function getVerifiedStaff(res) {
  return verifiedStaff.get(res);
}

// An authentication adapter may set this only after it verifies a server-side
// session and its authentication policy. Request headers and decoded client claims do
// not become a principal merely because they contain a role.
export function setVerifiedStaff(res, principal) {
  verifiedStaff.delete(res);
  if (!principal || typeof principal !== 'object'
    || typeof principal.staffId !== 'string' || principal.staffId.trim() === ''
    || !STAFF_ROLES.has(principal.role)
    || principal.sessionActive !== true
    || (principal.mfaComplete !== true
      && !(principal.temporaryTa === true && principal.role === 'admin' && principal.isSuperAdmin !== true))) {
    throw new TypeError('A verified staff session is required');
  }
  const isSuperAdmin = principal.isSuperAdmin === true;
  verifiedStaff.set(res, Object.freeze({
    staffId: principal.staffId,
    role: isSuperAdmin ? 'admin' : principal.role,
    isSuperAdmin,
    temporaryTa: principal.temporaryTa === true,
    ...(typeof principal.name === 'string' && principal.name.trim() ? { name: principal.name.trim() } : {}),
    ...(typeof principal.email === 'string' && principal.email.trim() ? { email: principal.email.trim() } : {}),
  }));
}

// Deny by default on every request. This helper is ready for protected routes,
// but the existing admin and field routers remain closed until a real adapter
// validates sessions and MFA and the team's role matrix is agreed.
export function requireStaffRoles(...allowedRoles) {
  if (allowedRoles.length === 0 || allowedRoles.some((role) => !STAFF_ROLES.has(role))) {
    throw new TypeError('At least one known staff role is required');
  }
  const allowed = new Set(allowedRoles);
  return (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const principal = verifiedStaff.get(res);
    if (!principal || typeof principal.staffId !== 'string'
      || principal.staffId.trim() === '' || !STAFF_ROLES.has(principal.role)) {
      return res.status(401).json({ error: 'authentication_required' });
    }
    if (!allowed.has(principal.role)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    return next();
  };
}
