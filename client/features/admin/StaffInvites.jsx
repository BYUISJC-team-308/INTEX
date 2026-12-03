import { useEffect, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';

const ROLE_PRIVILEGES = [
  {
    key: 'super_admin',
    label: 'Super Admin',
    dotClass: 'staff-role-dot--super',
    pillClass: 'staff-role-pill--super',
    summary: 'Full organization governance. Can promote, demote, or remove any Admin or Staff account (protected from regular Admin demotion/removal).',
  },
  {
    key: 'admin',
    label: 'Admin',
    dotClass: 'staff-role-dot--admin',
    pillClass: 'staff-role-pill--admin',
    summary: 'All Staff privileges plus publishing website content & stories, exporting CRM CSV, drafting donor updates, and inviting/updating/removing other Admins & Staff.',
  },
  {
    key: 'editor',
    label: 'Staff',
    dotClass: 'staff-role-dot--staff',
    pillClass: 'staff-role-pill--staff',
    summary: 'Field report submission/review, CRM follow-ups, notes, AI inquiry triage & reply drafting (requires approval before send), and saving website drafts.',
  },
];

function RoleBadge({ person }) {
  if (person.isSuperAdmin) {
    return (
      <span className="staff-role-pill staff-role-pill--super">
        <span className="staff-role-dot staff-role-dot--super" aria-hidden="true" />
        Super Admin
      </span>
    );
  }
  if (person.role === 'admin') {
    return (
      <span className="staff-role-pill staff-role-pill--admin">
        <span className="staff-role-dot staff-role-dot--admin" aria-hidden="true" />
        Admin
      </span>
    );
  }
  return (
    <span className="staff-role-pill staff-role-pill--staff">
      <span className="staff-role-dot staff-role-dot--staff" aria-hidden="true" />
      Staff
    </span>
  );
}

export function StaffInvites({ csrfToken }) {
  const [staff, setStaff] = useState([]);
  const [actorIsSuperAdmin, setActorIsSuperAdmin] = useState(false);
  const [roleFilter, setRoleFilter] = useState('all');
  const [showPrivileges, setShowPrivileges] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState(null);

  async function loadTeam(signal) {
    const response = await fetch('/api/admin/staff', { signal, cache: 'no-store' });
    if (response.status === 503) { setAvailable(false); return; }
    if (!response.ok) throw new Error();
    const data = await response.json();
    setStaff(data.staff);
    setActorIsSuperAdmin(Boolean(data.actorIsSuperAdmin));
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
          : result.error === 'super_admin_protected' ? 'Only a Super Admin can modify another Super Admin account.'
            : result.error === 'last_admin' ? 'At least one active admin must remain.'
              : 'That staff role could not be updated.');
        return;
      }
      setStaff((previous) => previous.map((item) => (
        item.id === person.id ? { ...item, role: result.member.role } : item
      )));
      setNotice(`Updated ${person.email} to ${result.member.role === 'admin' ? 'Admin' : 'Staff'}.`);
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
          : result.error === 'super_admin_protected' ? 'Only a Super Admin can remove another Super Admin account.'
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

  const adminCount = staff.filter((p) => p.role === 'admin').length;
  const staffCount = staff.filter((p) => p.role !== 'admin').length;
  const visibleStaff = staff.filter((person) => {
    if (roleFilter === 'admin') return person.role === 'admin';
    if (roleFilter === 'staff') return person.role !== 'admin';
    return true;
  });

  return <>
    <div className="admin-section-heading"><h2>Staff accounts</h2>
      <p>Only an Admin or Super Admin can invite, promote, demote, or remove team members.</p></div>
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
      <section className="admin-panel">
        <div className="staff-team-header">
          <div>
            <h3>Current team</h3>
            <p className="staff-team-subtitle">
              {actorIsSuperAdmin ? 'Signed in as Super Admin' : 'Signed in as Admin'} · {staff.length} active {staff.length === 1 ? 'account' : 'accounts'}
            </p>
          </div>
          <div className="staff-team-controls">
            <div className="staff-filter-group" role="group" aria-label="Filter team by role">
              <button
                type="button"
                className={roleFilter === 'all' ? 'admin-primary' : ''}
                aria-pressed={roleFilter === 'all'}
                onClick={() => setRoleFilter('all')}
              >
                All ({staff.length})
              </button>
              <button
                type="button"
                className={roleFilter === 'admin' ? 'admin-primary' : ''}
                aria-pressed={roleFilter === 'admin'}
                onClick={() => setRoleFilter('admin')}
              >
                <span className="staff-role-dot staff-role-dot--admin" aria-hidden="true" /> Admins ({adminCount})
              </button>
              <button
                type="button"
                className={roleFilter === 'staff' ? 'admin-primary' : ''}
                aria-pressed={roleFilter === 'staff'}
                onClick={() => setRoleFilter('staff')}
              >
                <span className="staff-role-dot staff-role-dot--staff" aria-hidden="true" /> Staff ({staffCount})
              </button>
            </div>
            <button
              type="button"
              aria-expanded={showPrivileges}
              onClick={() => setShowPrivileges((prev) => !prev)}
            >
              {showPrivileges ? 'Hide privileges' : 'Show all privileges'}
            </button>
          </div>
        </div>

        {showPrivileges && (
          <div className="staff-privileges-box" role="region" aria-label="Account role privileges">
            <table className="staff-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Account privileges</th>
                </tr>
              </thead>
              <tbody>
                {ROLE_PRIVILEGES.map((item) => (
                  <tr key={item.key}>
                    <td>
                      <span className={`staff-role-pill ${item.pillClass}`}>
                        <span className={`staff-role-dot ${item.dotClass}`} aria-hidden="true" />
                        {item.label}
                      </span>
                    </td>
                    <td>{item.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {visibleStaff.length === 0 ? <p>No matching team accounts.</p> : (
          <div className="staff-table-wrap">
            <table className="staff-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleStaff.map((person) => {
                  const protectedSuper = person.isSuperAdmin && !actorIsSuperAdmin;
                  return (
                    <tr key={person.id ?? person.email}>
                      <td>
                        <strong>{person.name}</strong>
                        {person.isYou && <span className="staff-you-tag">You</span>}
                      </td>
                      <td>{person.email}</td>
                      <td><RoleBadge person={person} /></td>
                      <td>
                        {person.isYou ? (
                          <span className="staff-muted-note">Current session</span>
                        ) : protectedSuper ? (
                          <span className="staff-muted-note">Super Admin protected</span>
                        ) : person.id ? (
                          <div className="staff-row-actions">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => toggleRole(person)}
                              aria-label={person.role === 'admin' ? `Change ${person.name} to Staff` : `Promote ${person.name} to Admin`}
                            >
                              {person.role === 'admin' ? 'Change to Staff' : 'Make Admin'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => removeMember(person)}
                              aria-label={`Remove access for ${person.name}`}
                            >
                              Remove
                            </button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>}
  </>;
}
