import React, { useEffect, useState } from 'react';
import { WebsiteContent } from './WebsiteContent.jsx';
import './admin.css';

const sections = [
  ['overview', 'Overview'],
  ['field-reports', 'Field Reports'],
  ['website-content', 'Website Content'],
  ['crm', 'CRM'],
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
        <div className="admin-rows">
          {reports.filter((report) => report.status === 'Pending').map((report) =>
            <div className="admin-row" key={report.id}>
              <div><strong>{report.title}</strong><small>{report.location}</small></div>
              <span className="admin-date">{report.date}</span>
            </div>)}
        </div>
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

function FieldReports() {
  const [queue, setQueue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin/reports', { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 503) return null;
        if (response.status === 401) throw new Error('Sign in to see staff reports.');
        if (!response.ok) throw new Error('Field reports could not load. Try refreshing.');
        return response.json();
      })
      .then((result) => { if (!controller.signal.aborted) setQueue(result); })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setQueue(null);
        setMessage(error.message);
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  async function review(id, decision) {
    if (busy || !queue.canReview) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`/api/admin/reports/${id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      if (response.status === 409) {
        setMessage('This report already changed. The queue has been refreshed.');
      } else if (response.ok) {
        setMessage(decision === 'approved' ? 'Report approved.' : 'Report rejected.');
      } else {
        setMessage('The decision could not be saved. Check your access and try again.');
      }
      setLoading(true);
      setRevision((value) => value + 1);
    } catch {
      setMessage('The decision could not be confirmed. Reopen Field Reports to check its status.');
    } finally {
      setBusy(false);
    }
  }

  if (queue || loading || message) return <>
    <div className="admin-section-heading"><h2>Field Reports</h2></div>
    {message && <p className="admin-feedback" role="status">{message}</p>}
    {loading ? <p role="status">Loading field reports…</p> : queue && <section className="admin-panel" aria-label="Staff field reports">
      <h3>Reports awaiting review <span className="admin-pill">{queue.pending}</span></h3>
      {!queue.reports.length && <p>No reports have been submitted yet.</p>}
      {queue.reports.map((report) => <details className="admin-detail" key={report.id}>
        <summary>
          <span><strong>{report.project}</strong><small>{report.type} · {report.date}</small></span>
          <span className={report.status === 'pending' ? 'admin-pill admin-pill-pending' : 'admin-pill'}>{report.status}</span>
        </summary>
        <p>{report.note || 'No notes were recorded.'}</p>
        {queue.canReview && report.status === 'pending' && <div className="admin-actions">
          <button type="button" className="admin-primary" disabled={busy}
            onClick={() => review(report.id, 'approved')}>Approve report</button>
          <button type="button" disabled={busy} onClick={() => review(report.id, 'rejected')}>Reject report</button>
        </div>}
      </details>)}
    </section>}
  </>;

  return <>
    <div className="admin-section-heading">
      <h2>Field Reports</h2>
      <p>Shared field review is unavailable. These are sample reports.</p>
    </div>
    <section className="admin-panel" aria-label="Sample field reports">
      {reports.map((report) => <details className="admin-detail" key={report.id}>
        <summary>
          <span><strong>{report.title}</strong><small>{report.id} · {report.location} · {report.date}</small></span>
          <span className={report.status === 'Pending' ? 'admin-pill admin-pill-pending' : 'admin-pill'}>{report.status}</span>
        </summary>
        <p>{report.notes}</p>
      </details>)}
    </section>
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
    {section === 'field-reports' && <FieldReports />}
    {section === 'website-content' && <WebsiteContent role={role} refreshAccount={refreshAccount} />}
    {section === 'crm' && <>
      <div className="admin-section-heading"><h2>CRM</h2></div>
      <section className="admin-panel admin-empty"><h3>No contacts yet</h3><p>Donor, partner, and inquiry records will appear here when the CRM is connected.</p></section>
    </>}
  </section>;
}
