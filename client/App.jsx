import React, { lazy, Suspense, useEffect, useState } from 'react';
import { PublicApp } from './features/public/PublicApp.jsx';

const StaffSignIn = lazy(() => import('./features/admin/StaffSignIn.jsx'));
const ContentPreview = lazy(() => import('./features/admin/ContentPreview.jsx'));

export function App() {
  const path = window.location.pathname;
  const [staffHeader, setStaffHeader] = useState(null);
  const isInternalArea = path === '/admin' || path.startsWith('/admin/') || path === '/field' || path.startsWith('/field/');

  useEffect(() => {
    const existing = document.querySelector('meta[name="robots"]');
    if (isInternalArea) {
      const meta = existing || document.createElement('meta');
      meta.setAttribute('name', 'robots');
      meta.setAttribute('content', 'noindex, nofollow');
      if (!existing) document.head.appendChild(meta);
    } else if (existing) {
      existing.remove();
    }
  }, [isInternalArea]);

  if (path === '/admin/content-preview') {
    return <Suspense fallback={<p role="status">Loading page preview…</p>}><ContentPreview /></Suspense>;
  }
  const area = path === '/admin' || path.startsWith('/admin/') ? 'admin'
    : path === '/field' || path.startsWith('/field/') ? 'field' : 'public';

  // The PWA has its own entry point and offline shell. Keep staff navigation on /admin.
  if (area === 'field') return <main className="section"><a href="/field/">Open SRCA Field Notes</a></main>;
  if (area === 'public') {
    return <PublicApp />;
  }

  return <div className="app-shell app-shell--admin">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <a className="src-brand" href="/admin" aria-label="Staff workspace home">
        <img className="src-brand__logo" src="/assets/brand/logo.svg" alt="Solomon Rise &amp; Care Association" width="216" height="46" />
      </a>
      {staffHeader === 'welcome' && <nav aria-label="Field app download">
        <a className="staff-download-link" href="https://github.com/BYUISJC-team-308/INTEX/releases/download/field-notes-android-preview/field-notes-android.apk">
          Download the field app
        </a>
      </nav>}
      {staffHeader === 'signed-in' && <nav aria-label="Staff application areas">
        <a href="/admin" aria-current="page">Staff admin</a>
        <a href="/field/">Field app</a>
      </nav>}
    </header>
    <main id="main">
      <Suspense fallback={<p className="section" role="status">Loading staff access…</p>}>
        <StaffSignIn onHeaderChange={setStaffHeader} />
      </Suspense>
    </main>
    <footer className="site-footer">
      <span>Solomon Rise &amp; Care Association</span>
      <span>Education · Basic human needs · Job creation</span>
    </footer>
  </div>;
}
