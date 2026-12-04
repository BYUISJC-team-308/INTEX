import React, { lazy, Suspense, useEffect, useState } from 'react';
import { AdminNavigationButton } from './features/admin/AdminNavigationButton.jsx';
import { PublicApp } from './features/public/PublicApp.jsx';

const StaffSignIn = lazy(() => import('./features/admin/StaffSignIn.jsx'));
const ContentPreview = lazy(() => import('./features/admin/ContentPreview.jsx'));
const ReviewerSignIn = lazy(() => import('./features/admin/ReviewerSignIn.jsx'));

export function App() {
  const path = window.location.pathname;
  const [staffHeader, setStaffHeader] = useState(null);
  const isReviewerAccess = path === '/review';
  const isInternalArea = isReviewerAccess || path === '/admin' || path.startsWith('/admin/') || path === '/field' || path.startsWith('/field/');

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
  const area = isReviewerAccess ? 'review' : path === '/admin' || path.startsWith('/admin/') ? 'admin'
    : path === '/field' || path.startsWith('/field/') ? 'field' : 'public';

  // The PWA has its own entry point and offline shell. Keep staff navigation on /admin.
  if (area === 'field') return <main className="section"><a href="/field/">Open SR&C Field Notes</a></main>;
  if (area === 'public') {
    return <PublicApp />;
  }

  return <div className="app-shell app-shell--admin">
    <button type="button" className="skip-link" onClick={() => document.getElementById('main')?.focus()}>Skip to content</button>
    <header className="site-header">
      <AdminNavigationButton className="src-brand" to={area === 'review' ? '/review' : '/admin'}
        aria-label={area === 'review' ? 'Reviewer workspace home' : 'Staff workspace home'}>
        <img className="src-brand__logo" src="/assets/brand/logo-color.png" alt="Solomon Rise &amp; Care Association" width="56" height="59" />
      </AdminNavigationButton>
      {staffHeader === 'welcome' && <nav aria-label="Field app download">
        <AdminNavigationButton className="staff-download-link" to="/field/#android-install">
          Download the field app
        </AdminNavigationButton>
      </nav>}
      {staffHeader === 'signed-in' && <nav aria-label="Staff application areas">
        <AdminNavigationButton to="/admin" aria-current="page">Staff admin</AdminNavigationButton>
        <AdminNavigationButton to="/field/">Field app</AdminNavigationButton>
      </nav>}
      {area === 'review' && <nav aria-label="Reviewer navigation">
        <AdminNavigationButton to="/">Public website</AdminNavigationButton>
      </nav>}
    </header>
    <main id="main" tabIndex={-1}>
      <Suspense fallback={<p className="section" role="status">Loading staff access…</p>}>
        {area === 'review' ? <ReviewerSignIn /> : <StaffSignIn onHeaderChange={setStaffHeader} />}
      </Suspense>
    </main>
    <footer className="site-footer">
      <span>Solomon Rise &amp; Care Association</span>
      <span>Education · Clean water &amp; shelter · Job creation</span>
    </footer>
  </div>;
}
