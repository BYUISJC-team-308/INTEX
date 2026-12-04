import { useState } from 'react';
import { directoryCategories } from './CrmContacts.jsx';

const contacts = [
  {
    category: 'individuals', name: 'Nora Bennett', email: 'crm-donor@example.test', phone: '+1 208 555 0101', status: 'New', owner: 'Unassigned',
    inquiries: [
      { type: 'Donor', pillar: 'Job Creation', support: 'Mentoring', givingRange: 'Still exploring',
        message: 'I could mentor a team that is learning to plan a small business.',
        source: '/contact', newsletter: true, response: 'Awaiting response' },
      { type: 'Donor', pillar: 'Education', support: 'Funding', givingRange: 'Under $1,000',
        message: 'Could I fund a school-supply kit? I would like to see how results are reported.',
        source: '/get-involved', response: 'Overdue' },
    ],
  },
  {
    category: 'investors', name: 'Elliot Mercer', email: 'crm-funder@example.test', phone: '+1 208 555 0102', status: 'Contacted', owner: 'Demo Staff',
    inquiries: [
      { type: 'Funder', pillar: 'Basic Human Needs', support: 'Funding', givingRange: '$5,000 to $25,000',
        organization: 'Demo Island Learning Fund', role: 'Grants liaison',
        message: 'Could you share the reporting requirements for a clean-water grant?',
        source: '/contact', response: 'Responded' },
    ],
  },
  {
    category: 'organizations', name: 'Leah Palmer', email: 'crm-university@example.test', phone: '+1 208 555 0103', status: 'In conversation', owner: 'Demo Staff',
    note: 'Agreed to send a checklist outline before discussing a pilot.',
    inquiries: [
      { type: 'University', pillar: 'Basic Human Needs', support: 'Student projects', program: 'Community Engineering',
        organization: 'Demo Pacific Technical College', role: 'Faculty adviser',
        message: 'Our design students can help prototype a water-tank maintenance checklist.',
        source: '/get-involved', response: 'Responded' },
    ],
  },
  {
    category: 'organizations', name: 'Miles Sutton', email: 'crm-business@example.test', phone: '+1 208 555 0104', status: 'Partner', owner: 'Demo Admin',
    additionalContact: 'Iris Morgan · crm-workshop@example.test · +1 208 555 0107',
    inquiries: [
      { type: 'Business', pillar: 'Job Creation', support: 'In-kind',
        organization: 'Demo Harbour Repair Cooperative', role: 'Operations lead',
        message: 'We can offer repair tools and an apprenticeship session for local trainees.',
        source: '/get-involved', response: 'Responded' },
    ],
  },
  {
    category: 'individuals', name: 'Clara Hayes', email: 'crm-mentor@example.test', phone: '+1 208 555 0105', status: 'New', owner: 'Unassigned',
    inquiries: [
      { type: 'Volunteer/mentor', pillar: 'Education', support: 'Expertise',
        message: 'I can volunteer to review introductory lessons for adult learners.',
        source: '/contact', response: 'Awaiting response' },
    ],
  },
  {
    category: 'individuals', name: 'Owen Foster', email: 'crm-other@example.test', phone: '+1 208 555 0106', status: 'Closed', owner: 'Demo Admin',
    inquiries: [
      { type: 'Other', pillar: 'Education', support: 'Expertise',
        message: 'Where can I find public information about education projects?',
        source: '/contact', response: 'Responded' },
    ],
  },
];

const inquiries = contacts.flatMap((contact) => contact.inquiries);
const choices = [
  ['type', 'Inquiry type', [...new Set(inquiries.map((inquiry) => inquiry.type))]],
  ['status', 'Status', [...new Set(contacts.map((contact) => contact.status))]],
  ['pillar', 'Pillar', [...new Set(inquiries.map((inquiry) => inquiry.pillar))]],
  ['owner', 'Owner', [...new Set(contacts.map((contact) => contact.owner))]],
];
const emptyFilters = { category: '', type: '', status: '', pillar: '', owner: '' };

export function CrmPreview() {
  const [filters, setFilters] = useState(emptyFilters);
  const matches = contacts.filter((contact) =>
    (!filters.category || contact.category === filters.category)
    && (!filters.status || contact.status === filters.status)
    && (!filters.owner || contact.owner === filters.owner)
    && contact.inquiries.some((inquiry) =>
      (!filters.type || inquiry.type === filters.type)
      && (!filters.pillar || inquiry.pillar === filters.pillar)));

  return <>
    <div className="admin-section-heading">
      <h2>CRM preview</h2>
      <p>Read-only demo with fictional contacts and inquiries.</p>
    </div>
    <section className="admin-panel" aria-labelledby="crm-preview-contacts">
      <h3 id="crm-preview-contacts">Contact directory</h3>
      <div className="admin-subnav crm-category-tabs" role="group" aria-label="Contact categories">
        {directoryCategories.map(([value, name]) => <button type="button" key={value} aria-pressed={filters.category === value}
          onClick={() => setFilters({ ...filters, category: value, type: '' })}>{name}</button>)}
      </div>
      <div className="admin-form admin-crm-filters">
        {choices.map(([key, label, values]) => <label key={key}>
          {label}
          <select value={filters[key]} onChange={(event) => setFilters({ ...filters, [key]: event.target.value })}>
            <option value="">All</option>
            {values.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>)}
      </div>
      <p role="status">{matches.length === 1 ? '1 contact' : `${matches.length} contacts`}</p>
      {matches.map((contact) => <details className="admin-detail" key={contact.email}>
        <summary>
          <span><strong>{contact.name}</strong><small>{contact.email} · {contact.phone} · {contact.owner}</small></span>
          <span className="admin-pill">{contact.status}</span>
        </summary>
        <div className="admin-crm-history">
          <h4>Inquiry history</h4>
          {contact.inquiries.map((inquiry) => <article key={inquiry.message} className="admin-crm-inquiry">
            <strong>{inquiry.type} · {inquiry.response}</strong>
            {inquiry.organization && <small>{inquiry.organization} · {inquiry.role}</small>}
            <p>{inquiry.message}</p>
            <dl>
              <dt>Pillar of interest</dt><dd>{inquiry.pillar}</dd>
              <dt>Support offered</dt><dd>{inquiry.support}</dd>
              {inquiry.givingRange && <><dt>Giving range</dt><dd>{inquiry.givingRange}</dd></>}
              {inquiry.program && <><dt>University program</dt><dd>{inquiry.program}</dd></>}
              <dt>Consent to be contacted</dt><dd>Recorded</dd>
              <dt>Newsletter opt-in on this inquiry</dt><dd>{inquiry.newsletter ? 'Requested' : 'Not requested'}</dd>
            </dl>
          </article>)}
          {contact.note && <><h4>Staff note</h4><p>{contact.note}</p></>}
          {contact.additionalContact && <><h4>Additional contact</h4><p>{contact.additionalContact}</p></>}
        </div>
      </details>)}
    </section>
  </>;
}
