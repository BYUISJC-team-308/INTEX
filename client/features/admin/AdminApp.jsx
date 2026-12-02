import React, { useEffect, useState } from 'react';
import { WebsiteContent } from './WebsiteContent.jsx';
import { CrmContacts } from './CrmContacts.jsx';
import { CrmFollowUps } from './CrmFollowUps.jsx';
import { CrmPreview } from './CrmPreview.jsx';
import { FieldReports } from './FieldReports.jsx';
import { UniversityBoard } from './UniversityBoard.jsx';
import { KeyResults } from './KeyResults.jsx';
import { WorkspaceHelper } from './WorkspaceHelper.jsx';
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

function getRoute() {
  const [section, id, inquiry] = window.location.hash.slice(1).split('/');
  const contactId = section === 'crm' && /^[1-9]\d{0,9}$/.test(id ?? '') ? Number(id) : null;
  return {
    section: section === 'university' || sections.some(([key]) => key === section) ? section : 'overview',
    contactId,
    inquiryId: contactId && /^[1-9]\d{0,9}$/.test(inquiry ?? '') ? Number(inquiry) : null,
    crmDirectory: section === 'crm' && id === 'contacts',
  };
}

const inquiryDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'Pacific/Guadalcanal' });

function Overview({ isAdmin, csrfToken }) {
  const [metrics, setMetrics] = useState(null);
  const [inquiries, setInquiries] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    // Read only the counts here so the overview never fetches staff notes or consent records.
    fetch('/api/admin/reports/metrics', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((counts) => { if (!controller.signal.aborted) setMetrics(counts); })
      .catch(() => {});
    fetch('/api/admin/crm/inquiries/new', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { if (!controller.signal.aborted && result) setInquiries(result.inquiries); }).catch(() => {});
    return () => controller.abort();
  }, []);
  return <>
    <div className="admin-section-heading">
      <h2>Overview</h2>
      <p>Track goals and see what needs your attention.</p>
    </div>
    <div className="admin-two-column admin-overview-grid">
      <section className="admin-panel admin-queue-card">
        <div className="admin-panel-heading"><h3>Reports awaiting review</h3><a className="admin-card-link" href="#field-reports">View reports <span aria-hidden="true">→</span></a></div>
        {metrics ? <p className="admin-overview-stat"><strong>{metrics.pending}</strong> pending <span>{metrics.approved} approved</span></p>
          : <p>Staff report totals are unavailable until verified access is connected.</p>}
      </section>
      <section className="admin-panel">
        <div className="admin-panel-heading"><h3>Inquiries awaiting reply</h3><a className="admin-card-link" href="#crm">Open follow-up queue <span aria-hidden="true">→</span></a></div>
        {!inquiries && <p>Inquiries are available when the shared CRM is connected.</p>}
        {inquiries?.length === 0 && <p>No inquiries are awaiting a reply.</p>}
        <div className="admin-rows">
          {inquiries?.map((inquiry) => <a className="admin-inquiry-link" href={`#crm/${inquiry.contactId}/${inquiry.id}`} key={inquiry.id}>
            <span><strong>{inquiry.name}</strong><small>{inquiry.count > 1 ? `${inquiry.count} awaiting reply` : `${inquiry.type} inquiry`}</small></span>
            <time dateTime={inquiry.submittedAt}>{inquiryDate.format(new Date(inquiry.submittedAt))}</time>
          </a>)}
        </div>
      </section>
    </div>
    <KeyResults canManage={isAdmin} csrfToken={csrfToken} />
  </>;
}

export function AdminApp({ role, actor = 'local-preview-' + role, refreshAccount, previewControls, csrfToken, preview = false, rehearsal = false }) {
  const [{ section, contactId, inquiryId, crmDirectory }, setRoute] = useState(getRoute);
  const [handoff, setHandoff] = useState(null);
  const isAdmin = role === 'admin';

  useEffect(() => {
    function syncSection() { setRoute(getRoute()); }
    window.addEventListener('hashchange', syncSection);
    return () => window.removeEventListener('hashchange', syncSection);
  }, []);

  function prepare(target, data) {
    setHandoff({ section: target, data, id: crypto.randomUUID() });
    window.location.hash = target;
  }

  return <section className="admin-home">
    <header className="admin-intro">
      <div><p className="admin-kicker">SRCA staff</p><h1>Admin workspace</h1></div>
      {previewControls}
    </header>
    <nav className="admin-nav" aria-label="Admin sections">
      {sections.map(([id, label]) => <a key={id} href={`#${id}`} onClick={() => setHandoff(null)}
        aria-current={section === id ? 'location' : undefined}>{label}</a>)}
    </nav>
    {section === 'overview' && <Overview isAdmin={isAdmin} csrfToken={csrfToken} />}
    {section === 'field-reports' && <FieldReports samples={reports} key={handoff?.id}
      initialDraft={handoff?.section === section ? handoff.data : null} csrfToken={csrfToken} onPost={(data) => prepare('website-content', data)} />}
    {section === 'website-content' && <WebsiteContent key={handoff?.id} role={role} actor={actor}
      allowLocalPagePreview={preview || rehearsal}
      refreshAccount={refreshAccount} csrfToken={csrfToken} initialPost={handoff?.section === section ? handoff.data : null} />}
    {section === 'crm' && (preview ? <CrmPreview /> : <>
      <div className="admin-section-heading"><h2>CRM</h2></div>
      <nav className="crm-views" aria-label="CRM views">
        <a className="crm-button" href="#crm" aria-current={!crmDirectory && handoff?.section !== 'crm' ? 'page' : undefined}
          onClick={() => setHandoff(null)}>Follow-up queue</a>
        <a className="crm-button" href="#crm/contacts" aria-current={crmDirectory || handoff?.section === 'crm' ? 'page' : undefined}
          onClick={() => setHandoff(null)}>Contact directory</a>
      </nav>
      {crmDirectory || contactId || handoff?.section === 'crm'
        ? <CrmContacts key={inquiryId ? `${contactId}/${inquiryId}` : contactId ?? handoff?.id ?? 'directory'}
          contactId={contactId} inquiryId={inquiryId} csrfToken={csrfToken} helperMode={handoff?.section === 'crm'} />
        : <CrmFollowUps />}
    </>)}
    {section === 'university' && <UniversityBoard csrfToken={csrfToken} />}
    <WorkspaceHelper isAdmin={isAdmin} onReport={(data) => prepare('field-reports', data)} onCrm={() => prepare('crm', null)}
      onPost={(data) => prepare('website-content', data)} />
  </section>;
}
