import { useEffect, useId, useRef, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';

const ROLE_PRIVILEGES = [
  {
    key: 'super_admin',
    label: 'Super Admin',
    dotClass: 'staff-role-dot--super',
    pillClass: 'staff-role-pill--super',
    summary: 'Full organization governance. Can edit, promote, demote, or remove any Admin or Staff account (protected from regular Admin demotion/removal).',
  },
  {
    key: 'admin',
    label: 'Admin',
    dotClass: 'staff-role-dot--admin',
    pillClass: 'staff-role-pill--admin',
    summary: 'All Staff privileges plus publishing website content & stories, exporting CRM CSV, drafting donor updates, and inviting/editing/removing other Admins & Staff.',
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

function RoleSelector({ value, onChange, disabled, allowSuperAdmin, staffValue = 'editor', label }) {
  const options = [
    {
      value: staffValue,
      label: 'Staff',
      description: 'Field app and staff workspace',
      tone: 'staff',
    },
    {
      value: 'admin',
      label: 'Admin',
      description: 'Manage staff, content, and CRM',
      tone: 'admin',
    },
    ...(allowSuperAdmin
      ? [{
        value: 'super_admin',
        label: 'Super Admin',
        description: 'Full organization governance',
        tone: 'super',
      }]
      : []),
  ];

  return (
    <div className="staff-role-picker" role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            className={`staff-role-option staff-role-option--${option.tone}${selected ? ' is-selected' : ''}`}
            onClick={() => onChange(option.value)}
          >
            <span className={`staff-role-dot staff-role-dot--${option.tone}`} aria-hidden="true" />
            <span className="staff-role-option-text">
              <strong>{option.label}</strong>
              <small>{option.description}</small>
            </span>
            {selected && <span className="staff-role-check" aria-hidden="true">✓</span>}
          </button>
        );
      })}
    </div>
  );
}

export function StaffInvites({ csrfToken }) {
  const [staff, setStaff] = useState([]);
  const [actorIsSuperAdmin, setActorIsSuperAdmin] = useState(false);
  const [roleFilter, setRoleFilter] = useState('all');
  const [showPrivileges, setShowPrivileges] = useState(false);
  const [editing, setEditing] = useState(null);
  const [inviteRole, setInviteRole] = useState('staff');
  const [editError, setEditError] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [toast, setToast] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState(null);

  const editDialogRef = useRef(null);
  const inviteDialogRef = useRef(null);
  const toastTimerRef = useRef(null);
  const editTitleId = useId();
  const inviteTitleId = useId();

  function showToast(nextToast) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(nextToast);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }

  function pauseToastTimer() {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }

  function resumeToastTimer() {
    if (!toast || toastTimerRef.current) return;
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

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

  function openEdit(person) {
    setEditError('');
    setEditing({
      id: person.id,
      name: person.name,
      email: person.email,
      role: person.isSuperAdmin ? 'super_admin' : person.role === 'admin' ? 'admin' : 'editor',
    });
    editDialogRef.current?.showModal();
  }

  function closeEdit() {
    if (busy) return;
    editDialogRef.current?.close();
    setEditing(null);
    setEditError('');
  }

  function openInvite() {
    setInviteError('');
    setInviteRole('staff');
    inviteDialogRef.current?.showModal();
  }

  function closeInvite() {
    if (busy) return;
    inviteDialogRef.current?.close();
    setInviteError('');
  }

  async function submitInvite(event) {
    event.preventDefault();
    setBusy(true);
    setInviteError('');
    const form = event.currentTarget;
    try {
      const payload = { ...Object.fromEntries(new FormData(form)), role: inviteRole };
      const response = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        setInviteError(result.error === 'already_exists' ? 'That email already has a staff account.'
          : result.error === 'super_admin_protected' ? 'Only a Super Admin can invite another Super Admin.'
            : result.error === 'invalid_invitation' ? 'Enter a valid name, email and role.'
              : 'The invitation could not be completed. Ask the administrator to check before retrying.');
        return;
      }
      await loadTeam().catch(() => {
        setStaff(previous => [...previous, {
          ...result.invitation,
          role: result.invitation.role === 'staff' ? 'editor' : 'admin',
          isSuperAdmin: result.invitation.isSuperAdmin === true,
        }]);
      });
      form.reset();
      setInviteRole('staff');
      inviteDialogRef.current?.close();
      showToast({ message: `Change successful — Invitation sent to ${result.invitation.email}.` });
    } catch {
      setInviteError('The invitation could not be completed. Ask the administrator to check before retrying.');
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    setEditError('');
    try {
      const response = await fetch(`/api/admin/staff/${editing.id}`, {
        method: 'PATCH',
        headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify({ name: editing.name, email: editing.email, role: editing.role }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setEditError(
          result.error === 'already_exists' ? 'Another staff account already uses that email.'
            : result.error === 'cannot_edit_self' ? 'You cannot edit your own active admin account here.'
              : result.error === 'super_admin_protected' ? 'Only a Super Admin can modify another Super Admin account.'
                : result.error === 'last_admin' ? 'At least one active admin must remain.'
                  : 'Enter a valid name, email, and role.',
        );
        return;
      }
      setStaff((previous) => previous.map((item) => (
        item.id === editing.id ? { ...item, ...result.member } : item
      )));
      editDialogRef.current?.close();
      setEditing(null);
      showToast({ message: `Change successful — Updated ${result.member.name}.` });
    } catch {
      setEditError('Changes could not be saved. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function removeFromModal() {
    if (!editing) return;
    if (!window.confirm(`Remove ${editing.name} (${editing.email})? Their active sessions and access will be revoked immediately.`)) {
      return;
    }
    const removedPerson = { ...editing };
    setBusy(true);
    setEditError('');
    try {
      const response = await fetch(`/api/admin/staff/${removedPerson.id}`, {
        method: 'DELETE',
        headers: staffJsonHeaders(csrfToken),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setEditError(
          result.error === 'cannot_remove_self' ? 'You cannot remove your own active admin account.'
            : result.error === 'super_admin_protected' ? 'Only a Super Admin can remove another Super Admin account.'
              : result.error === 'last_admin' ? 'At least one active admin must remain.'
                : 'That staff account could not be removed.',
        );
        return;
      }
      setStaff((previous) => previous.filter((item) => item.id !== removedPerson.id));
      editDialogRef.current?.close();
      setEditing(null);
      showToast({
        message: `You've successfully removed ${removedPerson.name}.`,
        undoId: removedPerson.id,
        variant: 'danger',
      });
    } catch {
      setEditError('That staff account could not be removed.');
    } finally {
      setBusy(false);
    }
  }

  async function undoRemove(memberId) {
    if (!memberId) return;
    pauseToastTimer();
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/staff/${memberId}/restore`, {
        method: 'POST',
        headers: staffJsonHeaders(csrfToken),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice('Could not undo removal. You can re-invite them using + Invite member.');
        setToast(null);
        return;
      }
      await loadTeam().catch(() => {
        if (result.member) setStaff((previous) => [...previous, result.member]);
      });
      showToast({ message: `Change successful — Restored ${result.member?.name ?? 'member'}.` });
    } catch {
      setNotice('Could not undo removal. You can re-invite them using + Invite member.');
      setToast(null);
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
    {toast && (
      <div
        className={`staff-toast${toast.variant === 'danger' ? ' staff-toast--danger' : ''}`}
        role="status"
        aria-live="polite"
        onMouseEnter={pauseToastTimer}
        onMouseLeave={resumeToastTimer}
      >
        <span>{toast.message}</span>
        {toast.undoId && (
          <button
            type="button"
            className="staff-toast-undo"
            disabled={busy}
            onClick={() => undoRemove(toast.undoId)}
          >
            Click here to undo
          </button>
        )}
      </div>
    )}

    <div className="admin-section-heading">
      <h2>Staff accounts</h2>
    </div>

    {available === null ? <p role="status">Checking staff invitations…</p>
      : available === false ? <p role="status">Staff invitations are not enabled yet.</p> : <>
      {notice && <p role="alert" className="admin-feedback">{notice}</p>}
      <section className="admin-panel">
        <div className="staff-team-header">
          <h3 className="staff-team-title">Current team</h3>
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
                className={`staff-filter-admin${roleFilter === 'admin' ? ' is-active' : ''}`}
                aria-pressed={roleFilter === 'admin'}
                onClick={() => setRoleFilter('admin')}
              >
                <span className="staff-role-dot staff-role-dot--admin" aria-hidden="true" /> Admins ({adminCount})
              </button>
              <button
                type="button"
                className={`staff-filter-staff${roleFilter === 'staff' ? ' is-active' : ''}`}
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
            <button
              type="button"
              className="admin-primary"
              onClick={openInvite}
            >
              + Invite member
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
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEdit(person)}
                            aria-label={`Edit ${person.name}`}
                          >
                            Edit
                          </button>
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

      <dialog
        ref={inviteDialogRef}
        className="crm-response-dialog"
        aria-labelledby={inviteTitleId}
        onCancel={(event) => {
          if (busy) event.preventDefault();
          else closeInvite();
        }}
      >
        <h4 id={inviteTitleId}>Invite a team member</h4>
        <form className="admin-form" onSubmit={submitInvite}>
          <label>Name<input name="name" autoComplete="name" maxLength={120} required disabled={busy} /></label>
          <label>Email<input name="email" type="email" autoComplete="email" maxLength={255} required disabled={busy} /></label>
          <div className="staff-role-field">
            <span className="staff-role-field-label">Access</span>
            <RoleSelector
              value={inviteRole}
              onChange={setInviteRole}
              disabled={busy}
              allowSuperAdmin={actorIsSuperAdmin}
              staffValue="staff"
              label="Access"
            />
          </div>
          {inviteError && <p role="alert">{inviteError}</p>}
          <div className="admin-actions">
            <button type="submit" className="admin-primary" disabled={busy}>Send invitation</button>
            <button type="button" disabled={busy} onClick={closeInvite}>Cancel</button>
          </div>
        </form>
      </dialog>

      <dialog
        ref={editDialogRef}
        className="crm-response-dialog"
        aria-labelledby={editTitleId}
        onCancel={(event) => {
          if (busy) event.preventDefault();
          else closeEdit();
        }}
      >
        <h4 id={editTitleId}>Edit team member</h4>
        {editing && (
          <form className="admin-form" onSubmit={saveEdit}>
            <label>
              Name
              <input
                value={editing.name}
                maxLength={120}
                required
                disabled={busy}
                onChange={(e) => setEditing((prev) => ({ ...prev, name: e.target.value }))}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={editing.email}
                maxLength={255}
                required
                disabled={busy}
                onChange={(e) => setEditing((prev) => ({ ...prev, email: e.target.value }))}
              />
            </label>
            <div className="staff-role-field">
              <span className="staff-role-field-label">Role</span>
              <RoleSelector
                value={editing.role}
                onChange={(nextRole) => setEditing((prev) => ({ ...prev, role: nextRole }))}
                disabled={busy}
                allowSuperAdmin={actorIsSuperAdmin}
                staffValue="editor"
                label="Role"
              />
            </div>
            {editError && <p role="alert">{editError}</p>}
            <div className="admin-actions" style={{ justifyContent: 'space-between' }}>
              <span className="admin-actions" style={{ marginTop: 0 }}>
                <button type="submit" className="admin-primary" disabled={busy}>Save changes</button>
                <button type="button" disabled={busy} onClick={closeEdit}>Cancel</button>
              </span>
              <button type="button" disabled={busy} onClick={removeFromModal}>
                Remove access
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>}
  </>;
}
