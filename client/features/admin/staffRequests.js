export function staffJsonHeaders(csrfToken) {
  return { 'Content-Type': 'application/json', ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}) };
}

export async function readStaffSession(signal) {
  const options = { signal, cache: 'no-store' };
  const response = await fetch('/api/staff/session', options);
  if (response.status === 404) {
    if (globalThis.location?.hostname !== '127.0.0.1') return { available: false };
    const rehearsal = await fetch('/api/staff-auth/session', options);
    if (!rehearsal.ok) throw new Error('Staff sign-in unavailable');
    const local = await rehearsal.json();
    return local.available === true ? local : { available: false };
  }
  if (response.status === 401 || response.status === 403) return { hosted: true };
  if (!response.ok) throw new Error('Staff sign-in unavailable');
  const { role, staffId, csrfToken } = await response.json();
  if (!['admin', 'editor', 'viewer'].includes(role) || !staffId || !csrfToken) throw new Error('Staff sign-in unavailable');
  return { hosted: true, account: { role, staffId, csrfToken } };
}
