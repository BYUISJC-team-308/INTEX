import { useEffect, useState } from 'react';
import { CrmContacts } from './CrmContacts.jsx';
import { CrmPreview } from './CrmPreview.jsx';

export function CrmSection() {
  const [session, setSession] = useState({ status: 'loading' });
  const [signingOut, setSigningOut] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function loadSession() {
      try {
        const response = await fetch('/api/staff/session', { signal: controller.signal, cache: 'no-store' });
        if (controller.signal.aborted) return;
        if (response.status === 404) { setSession({ status: 'preview' }); return; }
        if (response.status === 401) { setSession({ status: 'signed-out' }); return; }
        if (response.status === 403) { setSession({ status: 'forbidden' }); return; }
        if (!response.ok) throw new Error();
        const { role, csrfToken } = await response.json();
        if (!['admin', 'editor', 'viewer'].includes(role) || typeof csrfToken !== 'string' || !csrfToken) throw new Error();
        if (!controller.signal.aborted) setSession({ status: 'verified', role, csrfToken });
      } catch {
        if (!controller.signal.aborted) setSession({ status: 'unavailable' });
      }
    }
    loadSession();
    return () => controller.abort();
  }, []);

  async function signOut() {
    setSigningOut(true);
    setNotice('');
    try {
      const response = await fetch('/api/staff/logout', {
        method: 'POST', headers: { 'X-CSRF-Token': session.csrfToken },
      });
      if (response.status !== 204) throw new Error();
      setSession({ status: 'signed-out' });
    } catch {
      setNotice('Sign-out could not be confirmed. Try again.');
    } finally {
      setSigningOut(false);
    }
  }

  if (session.status === 'loading') return <p role="status">Checking staff access…</p>;
  if (session.status === 'preview') return <CrmPreview />;
  if (session.status === 'signed-out') return <>
    <section className="admin-panel">
      <h2>Staff CRM</h2>
      <a href="/api/auth/login">Sign in as staff</a>
      <p>After signing in, choose CRM in the admin navigation.</p>
    </section>
    <CrmPreview />
  </>;
  if (session.status === 'forbidden') return <p role="alert">This account does not have CRM access.</p>;
  if (session.status === 'unavailable') return <p role="alert">Staff sign-in is unavailable. Refresh to try again.</p>;
  return <>
    <section className="admin-panel" aria-label="CRM session">
      <p>CRM access: {session.role}</p>
      <button type="button" disabled={signingOut} onClick={signOut}>Sign out</button>
      {notice && <p role="alert">{notice}</p>}
    </section>
    <CrmContacts csrfToken={session.csrfToken} />
  </>;
}
