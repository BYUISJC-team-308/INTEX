import React from 'react';
import { PublicApp } from './features/public/PublicApp.jsx';
import { AdminApp } from './features/admin/AdminApp.jsx';
import { FieldApp } from './features/field/FieldApp.jsx';

const areas = [
  { href: '/', label: 'Public site', area: 'public' },
  { href: '/admin', label: 'Staff admin', area: 'admin' },
  { href: '/field', label: 'Field app', area: 'field' },
];

export function App() {
  const path = window.location.pathname;
  const area = path === '/admin' || path.startsWith('/admin/') ? 'admin'
    : path === '/field' || path.startsWith('/field/') ? 'field' : 'public';
  return <div className="app-shell">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <a className="wordmark" href="/" aria-label="Solomon Rise and Care Association home">
        <span className="wordmark-mark" aria-hidden="true">SR</span><span>Solomon Rise &amp; Care</span>
      </a>
      <nav aria-label="Application areas">{areas.map(({ href, label, area: itemArea }) =>
        <a key={href} href={href} aria-current={area === itemArea ? 'page' : undefined}>{label}</a>)}</nav>
    </header>
    <main id="main">
      {area === 'public' && <PublicApp />}
      {area === 'admin' && <AdminApp />}
      {area === 'field' && <FieldApp />}
    </main>
    <footer className="site-footer">
      <span>Solomon Rise &amp; Care Association</span>
      <span>Education · Basic human needs · Job creation</span>
    </footer>
  </div>;
}
