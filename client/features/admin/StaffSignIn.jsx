import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import { useEffect, useRef, useState } from 'react';
import { AdminApp } from './AdminApp.jsx';
import AdminPreview from './AdminPreview.jsx';
import { readStaffSession, staffJsonHeaders } from './staffRequests.js';
import { ORG_SHORT_NAME } from '../../../server/lib/org-brand.js';

const errorMessages = {
  invalid_credentials: 'Check your email and password.',
  invalid_code: 'That code is incorrect or was already used. Try the next code.',
  challenge_expired: 'The verification step expired. Sign in again.',
  try_later: 'Too many attempts. Wait one minute and try again.',
};
const endpoint = '/api/staff-auth/';
const accessRequestEmail = 'lotstarr@gmail.com';
const accessRequestHref = `mailto:${accessRequestEmail}?subject=${encodeURIComponent('SR&C admin access request')}`;
const roleName = (role, isSuperAdmin = false) => isSuperAdmin ? 'Super Admin' : role === 'admin' ? 'Admin' : 'Staff';

function getInitials(name, email) {
  const source = (name || email || 'S').trim();
  const parts = source.split(/[\s.@_-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

async function request(path, fields) {
  const response = await fetch(endpoint + path, fields ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
  } : undefined);
  if (response.status === 204) return {};
  if (!response.ok) {
    const { error } = await response.json();
    throw Object.assign(new Error(errorMessages[error] ?? 'Staff sign-in is unavailable. Try again.'), { code: error });
  }
  return response.json();
}

export default function StaffSignIn({ onHeaderChange }) {
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const menuTriggerRef = useRef(null);
  const { account, available, accounts, mfaRequired, fixedCode, hosted } = session ?? {};

  useEffect(() => {
    onHeaderChange?.(session ? (account || available === false ? 'signed-in' : mfaRequired ? null : 'welcome') : null);
  }, [account, available, mfaRequired, onHeaderChange, session]);

  async function refreshAccount() {
    try {
      const fresh = await readStaffSession();
      setSession(fresh);
      return fresh.account;
    } catch {
      setSession(null);
      setNotice('Staff sign-in is unavailable. Refresh the page to try again.');
      return null;
    }
  }

  useEffect(() => { refreshAccount(); }, []);
  useEffect(() => {
    if (!account) return;
    const checkSession = () => refreshAccount();
    window.addEventListener('focus', checkSession);
    return () => window.removeEventListener('focus', checkSession);
  }, [Boolean(account)]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuTriggerRef.current?.focus();
    };
    const closeOutside = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOutside);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOutside);
    };
  }, [menuOpen]);

  async function act(path, fields) {
    setBusy(true);
    setNotice('');
    try {
      const result = await request(path, fields);
      setSession((previous) => ({
        ...previous,
        account: result.account ?? null,
        mfaRequired: Boolean(result.mfaRequired),
      }));
    } catch (error) {
      if (error.code === 'challenge_expired') setSession((previous) => ({ ...previous, mfaRequired: false }));
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (available === false) return <AdminPreview />;

  async function logout() {
    if (!hosted) return act('sign-out', {});
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/staff/logout', {
        method: 'POST', headers: staffJsonHeaders(account.csrfToken),
      });
      if (!response.ok) throw new Error();
      window.location.assign('/api/auth/logout');
    } catch {
      setNotice('Sign-out could not be confirmed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (account) {
    const privilegeLabel = roleName(account.role, account.isSuperAdmin);
    const initials = getInitials(account.name, account.email);
    return <AdminApp key={account.email ?? account.staffId} role={account.role}
      rehearsal={!hosted}
      actor={account.email ?? account.staffId} refreshAccount={refreshAccount} csrfToken={account.csrfToken}
      previewControls={<div ref={menuRef} className="admin-profile-menu" aria-label="Staff account">
        <button
          ref={menuTriggerRef}
          type="button"
          className="admin-profile-trigger"
          aria-expanded={menuOpen}
          aria-controls="staff-account-popover"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span className="admin-profile-avatar" aria-hidden="true">{initials}</span>
          <span className="admin-profile-meta">
            <strong>{account.name || account.email || privilegeLabel}</strong>
            <small>{privilegeLabel}{!hosted && ' · Rehearsal'}</small>
          </span>
          <span aria-hidden="true">▾</span>
        </button>
        {menuOpen && (
          <div id="staff-account-popover" className="admin-profile-popover">
            <p className="admin-profile-detail">
              <strong>{account.name || privilegeLabel}</strong>
              {account.email && <span>{account.email}</span>}
              <small>{privilegeLabel} privileges</small>
            </p>
            {notice && <p role="alert">{notice}</p>}
            <button disabled={busy} type="button" onClick={logout}>
              {hosted ? 'Sign out' : 'Switch account'}
            </button>
          </div>
        )}
      </div>} />;
  }

  return <div className="admin-home admin-welcome">
    <section className="admin-welcome-intro" aria-labelledby="staff-welcome-heading">
      <p className="admin-kicker">Solomon Rise &amp; Care Association</p>
      <h1 id="staff-welcome-heading">Welcome to our staff workspace</h1>
      <p>Our team in the Solomon Islands works alongside families to expand access to education, clean water and safe shelter, and opportunities for first jobs.</p>
      <p>This is where invited team members review field reports, care for website content, and respond to community and partner inquiries.</p>
    </section>
    <section className="admin-panel admin-sign-in" aria-labelledby="staff-sign-in-heading">
      <p className="admin-kicker">{hosted ? 'Staff access' : 'Staff rehearsal'}</p>
      <h2 id="staff-sign-in-heading">{mfaRequired ? 'Verify your sign-in' : 'Sign in to continue'}</h2>
      {!mfaRequired && <p>Already have an account? Sign in with the email address on your staff invitation.</p>}
      {notice && <p role="alert">{notice}</p>}
      {!session && !notice && <p role="status">Checking staff access…</p>}
      {hosted && <AdminNavigationButton className="admin-sign-in-link" to="/api/auth/login">Sign in with your email <span aria-hidden="true">→</span></AdminNavigationButton>}
      {available && <form key={mfaRequired ? 'code' : 'password'} className="admin-form"
        onSubmit={(event) => {
          event.preventDefault();
          act(mfaRequired ? 'verify-code' : 'sign-in', Object.fromEntries(new FormData(event.currentTarget)));
        }}>
        {mfaRequired ? <>
          <p>{fixedCode ? 'Enter the six-digit test code from the local sign-in instructions.'
            : 'Enter the six-digit code for this account from your authenticator.'}</p>
          <label>{fixedCode ? 'Test verification code' : 'Authenticator code'}<input name="code" autoComplete="one-time-code" inputMode="numeric"
            pattern="[0-9]{6}" maxLength={6} required autoFocus /></label>
        </> : <>
          <p>Choose a rehearsal account and enter its password.</p>
          <label>Account<select name="email" autoComplete="username" required>
            <option value="">Select an account</option>
            {accounts.map(({ email, role }) => <option key={email} value={email}>{roleName(role)} · {email}</option>)}
          </select></label>
          <label>Password<input type="password" name="password" autoComplete="current-password" maxLength={256} required /></label>
        </>}
        <div className="admin-actions">
          <button className="admin-primary" disabled={busy}>{mfaRequired ? 'Verify code' : 'Sign in'}</button>
          {mfaRequired && <button type="button" disabled={busy} onClick={() => act('sign-out', {})}>Cancel</button>}
        </div>
      </form>}
      {!mfaRequired && <div className="admin-welcome-help">
        <p><strong>Need access?</strong> Email <a href={accessRequestHref}>{accessRequestEmail}</a> to request an invitation. Lot will review your request before granting access to the admin site.</p>
        <p>Looking for the public website? <AdminNavigationButton to="/">Visit the {ORG_SHORT_NAME} site</AdminNavigationButton>.</p>
      </div>}
    </section>
  </div>;
}
