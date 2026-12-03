import { useEffect, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';

export function StaffInvites({ csrfToken }) {
  const [staff, setStaff] = useState([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState(null);

  async function loadTeam(signal) {
    const response = await fetch('/api/admin/staff', { signal, cache: 'no-store' });
    if (response.status === 503) { setAvailable(false); return; }
    if (!response.ok) throw new Error();
    const data = await response.json();
    setStaff(data.staff);
    setAvailable(true);
  }

  useEffect(() => {
    const controller = new AbortController();
    loadTeam(controller.signal).catch(() => {
      if (!controller.signal.aborted) setNotice('Staff accounts could not be loaded.');
    });
    return () => controller.abort();
  }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    const form = event.currentTarget;
    try {
      const response = await fetch('/api/admin/staff', { method: 'POST',
        headers: staffJsonHeaders(csrfToken), body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const result = await response.json();
      if (!response.ok) {
        setNotice(result.error === 'already_exists' ? 'That email already has a staff account.' :
          result.error === 'invalid_invitation' ? 'Enter a valid name, email and role.' :
            'The invitation could not be completed. Ask the administrator to check before retrying.');
        return;
      }
      await loadTeam().catch(() => {
        setStaff(previous => [...previous, { ...result.invitation,
          role: result.invitation.role === 'staff' ? 'editor' : 'admin' }]);
      });
      setNotice(`Invitation sent to ${result.invitation.email}.`);
      form.reset();
    } catch {
      setNotice('The invitation could not be completed. Ask the administrator to check before retrying.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleRole(person) {
    if (!person?.id || person.isYou) return;
    const nextRole = person.role === 'admin' ? 'editor' : 'admin';
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`/api/admin/staff/${person.id}/role`, {
        method: 'PATCH',
        headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify({ role: nextRole }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(result.error === 'cannot_change_own_role' ? 'You cannot change your own active admin role.'
          : result.error === 'last_admin' ? 'At least one active admin must remain.'
            : 'That staff role could not be updated.');
        return;
      }
      setStaff((previous) => previous.map((item) => (
        item.id === person.id ? { ...item, role: result.member.role } : item
      )));
      setNotice(`Updated ${person.email} to ${result.member.role === 'admin' ? 'admin' : 'staff (editor)'}.`);
    } catch {
      setNotice('That staff role could not be updated.');
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(person) {
    if (!person?.id || person.isYou) return;
    if (!window.confirm(`Remove ${person.name} (${person.email})? Their active sessions and access will be revoked immediately.`)) {
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`/api/admin/staff/${person.id}`, {
        method: 'DELETE',
        headers: staffJsonHeaders(csrfToken),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(result.error === 'cannot_remove_self' ? 'You cannot remove your own active admin account.'
          : result.error === 'last_admin' ? 'At least one active admin must remain.'
            : 'That staff account could not be removed.');
        return;
      }
      setStaff((previous) => previous.filter((item) => item.id !== person.id));
      setNotice(`Removed access for ${person.email}.`);
    } catch {
      setNotice('That staff account could not be removed.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="admin-section-heading"><h2>Staff accounts</h2>
      <p>Only an existing admin can invite someone to staff or admin access.</p></div>
    {available === null ? <p role="status">Checking staff invitations…</p>
      : available === false ? <p role="status">Staff invitations are not enabled yet.</p> : <>
      <section className="admin-panel">
        <h3>Invite a team member</h3>
        <form className="admin-form" onSubmit={submit}>
          <label>Name<input name="name" autoComplete="name" maxLength={120} required /></label>
          <label>Email<input name="email" type="email" autoComplete="email" maxLength={255} required /></label>
          <label>Access<select name="role" required>
            <option value="staff">Staff — field app and staff workspace</option>
            <option value="admin">Admin — manage staff and workspace</option>
          </select></label>
          <div className="admin-actions"><button className="admin-primary" disabled={busy}>Send invitation</button></div>
        </form>
      </section>
      {notice && <p role="status" className="admin-feedback">{notice}</p>}
      <section className="admin-panel"><h3>Current team</h3>
        {staff.length === 0 ? <p>No staff accounts were returned.</p> : <ul className="admin-rows">
          {staff.map(person => (
            <li key={person.id ?? person.email} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '0.4rem 0' }}>
              <span>
                <strong>{person.name}</strong> · {person.email} · <span className="admin-pill">{person.role}</span>
                {person.isYou && <small> (You)</small>}
              </span>
              {!person.isYou && person.id && (
                <span className="admin-actions" style={{ marginTop: 0 }}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => toggleRole(person)}
                    aria-label={person.role === 'admin' ? `Set ${person.name} to staff` : `Promote ${person.name} to admin`}
                  >
                    {person.role === 'admin' ? 'Set as staff' : 'Make admin'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removeMember(person)}
                    aria-label={`Remove access for ${person.name}`}
                  >
                    Remove access
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>}
      </section>
    </>}
  </>;
}
