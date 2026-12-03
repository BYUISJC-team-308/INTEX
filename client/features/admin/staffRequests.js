export function staffJsonHeaders(csrfToken) {
  return { 'Content-Type': 'application/json', ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}) };
}

export async function readStaffSession(signal) {
  const options = { signal, cache: 'no-store' };
  const rehearsal = await fetch('/api/staff-auth/session', options);
  if (!rehearsal.ok) throw new Error('Staff sign-in unavailable');
  const local = await rehearsal.json();
  if (local.available) return local;
  const response = await fetch('/api/staff/session', options);
  if (response.status === 404) return { available: false };
  if (response.status === 401 || response.status === 403) return { hosted: true };
  if (!response.ok) throw new Error('Staff sign-in unavailable');
  const { role, staffId, isSuperAdmin, name, email, csrfToken } = await response.json();
  if (!['admin', 'editor', 'viewer'].includes(role) || !staffId || !csrfToken) throw new Error('Staff sign-in unavailable');
  return { hosted: true, account: { role, staffId, isSuperAdmin: Boolean(isSuperAdmin), name, email, csrfToken } };
}
