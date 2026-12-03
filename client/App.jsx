import React, { lazy, Suspense, useEffect } from 'react';
import { PublicApp } from './features/public/PublicApp.jsx';
import { FieldApp } from './features/field/FieldApp.jsx';

const StaffSignIn = lazy(() => import('./features/admin/StaffSignIn.jsx'));
const ContentPreview = lazy(() => import('./features/admin/ContentPreview.jsx'));

export function App() {
  const path = window.location.pathname;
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

  // The public website has its own navigation; staff access stays at /admin.
  if (area === 'public') {
    return <PublicApp />;
  }

  return <div className={area === 'admin' ? 'app-shell app-shell--admin' : 'app-shell'}>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <a className={area === 'admin' ? 'src-brand' : 'wordmark'} href={area === 'admin' ? '/admin' : '/field'}
        aria-label={area === 'admin' ? 'Staff workspace home' : 'Field preview home'}>
        {area === 'admin'
          ? <img className="src-brand__logo" src="/assets/brand/logo.svg" alt="Solomon Rise &amp; Care Association" width="216" height="46" />
          : <><span className="wordmark-mark" aria-hidden="true">SR</span><span>Solomon Rise &amp; Care Association</span></>}
      </a>
      <nav aria-label="Site navigation">
        <a href="/">Public website</a>
        <a href="/admin" aria-current={area === 'admin' ? 'page' : undefined}>Staff workspace</a>
        {area === 'field' && <a href="/field" aria-current="page">Field preview</a>}
      </nav>
    </header>
    <main id="main">
      {area === 'admin' && <Suspense fallback={<p className="section" role="status">Loading staff access…</p>}>
        <StaffSignIn />
      </Suspense>}
      {area === 'field' && <FieldApp />}
    </main>
    <footer className="site-footer">
      <span>Solomon Rise &amp; Care Association</span>
      <span>Education · Basic human needs · Job creation</span>
    </footer>
  </div>;
}
