import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import React, { useEffect, useState } from 'react';
import { WebsiteContent } from './WebsiteContent.jsx';
import { CrmContacts } from './CrmContacts.jsx';
import { CrmFollowUps } from './CrmFollowUps.jsx';
import { CrmPreview } from './CrmPreview.jsx';
import { FieldReports } from './FieldReports.jsx';
import { UniversityBoard } from './UniversityBoard.jsx';
import { BusinessesAdmin } from './BusinessesAdmin.jsx';
import { UpdatesAdmin } from './UpdatesAdmin.jsx';
import { KeyResults } from './KeyResults.jsx';
import { StaffInvites } from './StaffInvites.jsx';
import { AiNewsletterPanel } from './AiNewsletterPanel.jsx';
import { staffDate } from './staffDates.js';
import { QueueNotification } from './QueueNotification.jsx';
import { ORG_SHORT_NAME } from '../../../server/lib/org-brand.js';
import './admin.css';

const sections = [
  ['overview', 'Overview'],
  ['field-reports', 'Field Reports'],
  ['website-content', 'Website Content'],
  ['businesses', 'Businesses'],
  ['university', 'University'],
  ['updates', 'Updates'],
  ['crm', 'CRM'],
  ['staff', 'Staff accounts'],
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

async function loadOverviewCard(url, signal, setResult) {
  try {
    const response = await fetch(url, { signal });
    const result = response.ok ? await response.json() : null;
    if (!signal.aborted) setResult(result);
  } catch {
    if (!signal.aborted) setResult(null);
  }
}

function Overview({ isAdmin, csrfToken }) {
  const [metrics, setMetrics] = useState();
  const [inquiryQueue, setInquiryQueue] = useState();
  useEffect(() => {
    const controller = new AbortController();
    // Read only the counts here so the overview never fetches staff notes or consent records.
    loadOverviewCard('/api/admin/reports/metrics', controller.signal, setMetrics);
    loadOverviewCard('/api/admin/crm/inquiries/new', controller.signal, setInquiryQueue);
    return () => controller.abort();
  }, []);
  return <>
    <div className="admin-section-heading">
      <h2>Overview</h2>
      <p>Track goals and see what needs your attention.</p>
    </div>
    <div className="admin-two-column admin-overview-grid">
      <section className="admin-panel admin-queue-card">
        <div className="admin-panel-heading">
          <h3>Reports awaiting review</h3>
          <QueueNotification as={AdminNavigationButton} className="admin-card-link" to="#field-reports" count={metrics?.pending}>
            View reports <span aria-hidden="true">→</span>
          </QueueNotification>
        </div>
        {metrics ? <p className="admin-overview-stat"><strong>{metrics.pending}</strong> pending <span>{metrics.approved} approved</span></p>
          : <p role="status">{metrics === undefined ? 'Loading report totals…' : 'Report totals are unavailable. Refresh this page to try again.'}</p>}
        {metrics?.mobileUnavailable && <p>Mobile reports are temporarily unavailable.</p>}
      </section>
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <h3>Inquiries awaiting reply</h3>
          <QueueNotification as={AdminNavigationButton} className="admin-card-link" to="#crm" count={inquiryQueue?.awaiting} countLabel="unanswered">
            Open follow-up queue <span aria-hidden="true">→</span>
          </QueueNotification>
        </div>
        {!inquiryQueue && <p role="status">{inquiryQueue === undefined ? 'Loading inquiries…' : 'The follow-up queue is unavailable. Refresh this page to try again.'}</p>}
        {inquiryQueue?.awaiting === 0 && <p>No inquiries are awaiting a reply.</p>}
        {inquiryQueue?.awaiting > 0 && <p className="admin-overview-stat"><strong>{inquiryQueue.awaiting}</strong> awaiting reply</p>}
        <div className="admin-rows">
          {inquiryQueue?.inquiries.map((inquiry) => <AdminNavigationButton className="admin-inquiry-link" to={`#crm/${inquiry.contactId}/${inquiry.id}`} key={inquiry.id}>
            <span><strong>{inquiry.name}</strong><small>
              {inquiry.count > 1
                ? <QueueNotification as="span" count={inquiry.count} countLabel="unanswered">Awaiting reply</QueueNotification>
                : `${inquiry.type} inquiry`}
            </small></span>
            <time dateTime={inquiry.submittedAt}>{staffDate.format(new Date(inquiry.submittedAt))}</time>
          </AdminNavigationButton>)}
        </div>
      </section>
    </div>
    <section className="admin-panel admin-field-install" aria-labelledby="admin-field-install-heading">
      <h3 id="admin-field-install-heading">Android field app</h3>
      <p>On an Android phone, open the <AdminNavigationButton to="/field">Field app download page</AdminNavigationButton> and install the staff testing APK. Open Field Notes and sign in with your invited staff email and verification code.</p>
    </section>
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

  function preparePost(data) {
    setHandoff({ data, id: crypto.randomUUID() });
    window.location.hash = 'website-content';
  }

  return <section className="admin-home">
    <header className="admin-intro">
      <div><p className="admin-kicker">{ORG_SHORT_NAME} staff</p><h1>Admin workspace</h1></div>
      {previewControls}
    </header>
    <nav className="admin-nav" aria-label="Admin sections">
      {sections.filter(([id]) => id !== 'staff' || (isAdmin && !preview && !rehearsal)).map(([id, label]) => <AdminNavigationButton key={id} to={`#${id}`} onClick={() => setHandoff(null)}
        aria-current={section === id ? 'location' : undefined}>{label}</AdminNavigationButton>)}
    </nav>
    {section === 'overview' && <Overview isAdmin={isAdmin} csrfToken={csrfToken} />}
    {section === 'field-reports' && <FieldReports samples={preview ? reports : undefined} csrfToken={csrfToken} onPost={preparePost} />}
    {section === 'website-content' && <WebsiteContent key={handoff?.id} role={role} actor={actor}
      allowLocalPagePreview={preview || rehearsal}
      refreshAccount={refreshAccount} csrfToken={csrfToken} initialPost={handoff?.data} />}
    {section === 'crm' && (preview ? <CrmPreview /> : <>
      <div className="admin-section-heading"><h2>CRM</h2></div>
      <nav className="crm-views" aria-label="CRM views">
        <AdminNavigationButton className="crm-button" to="#crm" aria-current={!crmDirectory && !contactId ? 'page' : undefined}
          onClick={() => setHandoff(null)}>Follow-up queue</AdminNavigationButton>
        <AdminNavigationButton className="crm-button" to="#crm/contacts" aria-current={crmDirectory ? 'page' : undefined}
          onClick={() => setHandoff(null)}>Contact directory</AdminNavigationButton>
      </nav>
      {crmDirectory || contactId
        ? <CrmContacts contactId={contactId} inquiryId={inquiryId} csrfToken={csrfToken} />
        : <CrmFollowUps />}
      {isAdmin && <AiNewsletterPanel csrfToken={csrfToken} />}
    </>)}
    {section === 'businesses' && <BusinessesAdmin role={role} csrfToken={csrfToken} preview={preview} />}
    {section === 'updates' && <UpdatesAdmin role={role} csrfToken={csrfToken} preview={preview} />}
    {section === 'university' && <UniversityBoard role={role} csrfToken={csrfToken} />}
    {section === 'staff' && isAdmin && !preview && !rehearsal && <StaffInvites csrfToken={csrfToken} />}
  </section>;
}
