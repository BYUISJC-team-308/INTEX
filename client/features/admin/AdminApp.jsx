import React, { useEffect, useState } from 'react';
import { WebsiteContent } from './WebsiteContent.jsx';
import { CrmContacts } from './CrmContacts.jsx';
import { FieldReports } from './FieldReports.jsx';
import { UniversityBoard } from './UniversityBoard.jsx';
import './admin.css';

const sections = [
  ['overview', 'Overview'],
  ['field-reports', 'Field Reports'],
  ['website-content', 'Website Content'],
  ['crm', 'CRM'],
  ['university', 'University Projects'],
];

const reports = [
  { id: 'FR-103', title: 'Water tank installation', location: 'Guadalcanal', date: 'Dec 2', status: 'Pending', notes: 'The field team checked the tank installation with the community committee.' },
  { id: 'FR-102', title: 'School supply distribution', location: 'Malaita', date: 'Dec 1', status: 'Pending', notes: 'The team recorded the delivery and its follow-up visit.' },
  { id: 'FR-101', title: 'Workshop attendance', location: 'Honiara', date: 'Nov 30', status: 'Approved', notes: 'The attendance summary was reviewed and approved.' },
];

const inquiries = [
  { name: 'Harbor Giving Group', topic: 'Donor inquiry', date: 'Dec 2', message: 'We would like to learn about supporting a clean water project.' },
  { name: 'Pacific Learning Network', topic: 'University partnership', date: 'Dec 1', message: 'Our student team is interested in partnering on a community project.' },
];

function getSection() {
  const hash = window.location.hash.slice(1);
  return sections.some(([id]) => id === hash) ? hash : 'overview';
}

function Overview() {
  const [metrics, setMetrics] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    // Read only the counts here so the overview never fetches staff notes or consent records.
    fetch('/api/admin/reports/metrics', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((counts) => { if (!controller.signal.aborted) setMetrics(counts); })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return <>
    <div className="admin-section-heading">
      <h2>Overview</h2>
      <p>Track goals and see what needs your attention.</p>
    </div>
    <section className="admin-panel admin-goals" aria-labelledby="okr-title">
      <h3 id="okr-title">Objectives &amp; key results</h3>
      <p>Help field workers document project outcomes despite unreliable internet.</p>
      <div className="admin-two-column">
        <div className="admin-progress">
          <div><strong id="sync-label">Photo-supported entries synced</strong><span>7 / 10</span></div>
          <progress aria-labelledby="sync-label" value="7" max="10" />
          <small>Captured offline and synced without loss or duplicates</small>
        </div>
        <div className="admin-progress">
          <div><strong id="review-label">Submissions available for review and approval</strong><span>3 / 3</span></div>
          <progress aria-labelledby="review-label" value="3" max="3" />
          <small>Target: 100% of submitted reports</small>
        </div>
      </div>
    </section>
    <div className="admin-two-column">
      <section className="admin-panel">
        <div className="admin-panel-heading"><h3>Reports awaiting review</h3><a href="#field-reports">View reports <span aria-hidden="true">→</span></a></div>
        {metrics ? <p><strong>{metrics.pending}</strong> pending · <strong>{metrics.approved}</strong> approved</p>
          : <p>Staff report totals are unavailable until verified access is connected.</p>}
      </section>
      <section className="admin-panel">
        <div className="admin-panel-heading"><h3>New inquiries</h3><span className="admin-pill">{inquiries.length} new</span></div>
        <div className="admin-rows">
          {inquiries.map((inquiry) => <details className="admin-detail" key={inquiry.name}>
            <summary><span><strong>{inquiry.name}</strong><small>{inquiry.topic}</small></span><span className="admin-date">{inquiry.date}</span></summary>
            <p>{inquiry.message}</p>
          </details>)}
        </div>
      </section>
    </div>
  </>;
}

export function AdminApp({ role, refreshAccount, previewControls }) {
  const [section, setSection] = useState(getSection);

  useEffect(() => {
    function syncSection() {
      const hash = window.location.hash.slice(1);
      if (sections.some(([id]) => id === hash)) setSection(hash);
    }
    window.addEventListener('hashchange', syncSection);
    return () => window.removeEventListener('hashchange', syncSection);
  }, []);

  return <section className="admin-home">
    <header className="admin-intro">
      <div><p className="admin-kicker">SRCA staff</p><h1>Admin workspace</h1></div>
      {previewControls}
    </header>
    <nav className="admin-nav" aria-label="Admin sections">
      {sections.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={section === id ? 'location' : undefined}>{label}</a>)}
    </nav>
    {section === 'overview' && <Overview />}
    {section === 'field-reports' && <FieldReports samples={reports} />}
    {section === 'website-content' && <WebsiteContent role={role} refreshAccount={refreshAccount} />}
    {section === 'crm' && <CrmContacts />}
    {section === 'university' && <UniversityBoard />}
  </section>;
}
