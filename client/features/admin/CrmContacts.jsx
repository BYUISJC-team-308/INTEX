import { inquiryFundingOptions, inquiryLabels } from '../public/inquiryLabels.js';
import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import { useEffect, useId, useRef, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';
import { staffDateTime as dates } from './staffDates.js';
import { formatContactPhoneInput, normalizeContactPhone } from '../../../server/lib/contact-phone.js';

const endpoint = '/api/admin/crm';
const label = (type) => inquiryLabels[type] ?? type;
export const directoryCategories = [
  ['', 'All contacts'],
  ['individuals', 'Individuals'],
  ['investors', 'Investors & funders'],
  ['organizations', 'Organizations & universities'],
];
const responseChannels = { email: 'Email', phone: 'Phone', other: 'Other' };

function InquiryReply({ profile, inquiry, busy, onLog }) {
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState(false);
  const dialog = useRef(null);
  const titleId = useId();
  const recipient = encodeURIComponent(profile.email).replace('%40', '@');
  const emailUrl = 'mailto:' + recipient + '?subject=' + encodeURIComponent('Re: Your inquiry to Solomon Rise & Care');

  function openReply() {
    setNotice('Continue in your email app. If it does not open, use Copy email address.');
    const compose = document.createElement('a');
    compose.href = emailUrl;
    compose.click();
  }
  const phone = profile.phone?.replace(/[\s()-]/g, '');

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(profile.email);
      setNotice('Email address copied.');
    } catch {
      setNotice('Select the email address to copy it manually.');
    }
  }

  return <div className="crm-reply">
    <div className="admin-actions crm-reply-actions" role="group" aria-label="Contact actions">
      {!inquiry.respondedAt && <button className="admin-primary" type="button" aria-haspopup="dialog" disabled={busy}
        onClick={() => { setFailed(false); dialog.current.showModal(); }}>Log response</button>}
      <button type="button" onClick={openReply}>Reply by email</button>
      {phone && /^\+?\d+$/.test(phone) && <AdminNavigationButton className="crm-button" to={`tel:${phone}`}
        aria-label={'Call ' + profile.phone}>Call</AdminNavigationButton>}
      <button type="button" onClick={copyEmail}>Copy email address</button>
    </div>
    {notice && <p role="status">{notice}</p>}
    {!inquiry.respondedAt && <dialog ref={dialog} className="crm-response-dialog" aria-labelledby={titleId}
      onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <h4 id={titleId}>Log a response to {profile.name}</h4>
      <form className="admin-form" onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const channel = new FormData(form).get('channel');
        setFailed(false);
        if (await onLog(channel)) {
          dialog.current?.close();
          form.reset();
        } else setFailed(true);
      }}>
        <p>Save this after you’ve replied. This inquiry will leave the follow-up queue.</p>
        <fieldset className="crm-response-channels" disabled={busy}>
          <legend>How did you reply?</legend>
          {Object.entries(responseChannels).map(([value, text]) => <label className="editor-check" key={value}>
            <input type="radio" name="channel" value={value} required /> {text}
          </label>)}
        </fieldset>
        {failed && <p role="alert">The response could not be saved. Try again.</p>}
        <div className="admin-actions">
          <button className="admin-primary" type="submit" disabled={busy}>Save response</button>
          <button type="button" disabled={busy} onClick={() => dialog.current.close()}>Cancel</button>
        </div>
      </form>
    </dialog>}
  </div>;
}

function replyStatus(inquiry) {
  if (inquiry.respondedAt) return 'Answered';
  if (!inquiry.contactConsent) return 'No contact consent';
  return inquiry.overdue ? 'Reply overdue' : 'Awaiting reply';
}

const phoneError = 'Enter a valid phone number, with a country code for numbers outside the US and Canada.';

function PhoneInput({ value = '', autoComplete }) {
  const canonical = normalizeContactPhone(value ?? '');
  const hasLegacyValue = value != null && canonical === undefined;
  return <input name="phone" type="tel" autoComplete={autoComplete} maxLength={30}
    defaultValue={canonical ?? value ?? ''} data-legacy-phone={hasLegacyValue || undefined}
    placeholder="(801)-555-0123" onChange={(event) => {
      const field = event.currentTarget;
      if (event.nativeEvent.inputType?.startsWith('insert') && field.selectionStart === field.value.length) {
        field.value = formatContactPhoneInput(field.value);
      }
      const unchanged = hasLegacyValue && field.value === field.defaultValue;
      field.setCustomValidity(!unchanged && normalizeContactPhone(field.value) === undefined ? phoneError : '');
    }} onBlur={(event) => {
      const field = event.currentTarget;
      const phone = normalizeContactPhone(field.value);
      if (phone !== undefined) field.value = phone ?? '';
    }} />;
}

function contactFormData(form) {
  const fields = Object.fromEntries(new FormData(form));
  const phone = form.elements.namedItem('phone');
  // Preserve an existing number in the older format unless a staff member changes it.
  if (phone?.dataset.legacyPhone && phone.value === phone.defaultValue) delete fields.phone;
  return fields;
}

async function contactSaveError(response, fallback) {
  const { error } = await response.json().catch(() => ({}));
  if (error === 'invalid_phone') return phoneError;
  if (error === 'invalid_secondary_email') return 'Enter a valid secondary email address or leave it blank.';
  if (error === 'secondary_email_unavailable') return 'Secondary email storage is unavailable. Refresh and try again.';
  if (error === 'note_draft_unavailable') return 'This draft changed or is no longer available. Reload the contact to check it.';
  return fallback;
}

function ProfileFields({ profile = {}, create = false, supportsSecondaryEmail }) {
  return <div className="crm-profile-fields">
    <fieldset><legend>Contact information</legend>
      <label>Contact name<input name="name" autoComplete="section-crm name" defaultValue={profile.name} maxLength={120} required /></label>
      {create ? <label>Primary email<input type="email" name="email" autoComplete="section-crm email" maxLength={254} required /></label>
        : <div className="crm-profile-email"><strong>Primary email</strong><span>{profile.email}</span>
          <small>Incoming inquiries are matched to this address.</small></div>}
      {supportsSecondaryEmail && <label><span>Secondary email <small>Optional</small></span>
        <input name="secondaryEmail" type="email" autoComplete="section-crm-secondary email"
          pattern="[^\s@]+@[^\s@]+\.[^\s@]+" defaultValue={profile.secondaryEmail ?? ''} maxLength={254} />
      </label>}
      {!supportsSecondaryEmail && <small>Secondary email storage is unavailable on this site.</small>}
      <label><span>Phone number <small>Optional</small></span><PhoneInput value={profile.phone} autoComplete="section-crm tel" /></label>
    </fieldset>
    <fieldset><legend>Location</legend>
      <label>Country<input name="country" autoComplete="section-crm country-name" defaultValue={profile.country} maxLength={80} required /></label>
      <label><span>Province or state <small>Optional</small></span><input name="region" autoComplete="section-crm address-level1"
        defaultValue={profile.region === 'Not specified' ? '' : profile.region} maxLength={80} /></label>
    </fieldset>
  </div>;
}

function RelatedContactFields({ related = {} }) {
  return <div className="editor-fields">
    <label>Related contact name<input name="name" defaultValue={related.name ?? ''} maxLength={120} required /></label>
    <label>Role<input name="role" defaultValue={related.role ?? ''} maxLength={120} /></label>
    <label>Email<input name="email" type="email" defaultValue={related.email ?? ''} maxLength={254} /></label>
    <label>Phone<PhoneInput value={related.phone} /></label>
  </div>;
}
const givingRanges = Object.fromEntries(inquiryFundingOptions);

function InquiryCard({ inquiry, profile, directEdit, busy, onLog, children }) {
  return <article id={'crm-inquiry-' + inquiry.id} tabIndex={-1} aria-label={label(inquiry.type)}
    className="admin-detail crm-inquiry-detail">
    <header className="crm-inquiry-heading">
      <div><h4>{label(inquiry.type)}</h4><small>{dates.format(new Date(inquiry.submittedAt))}</small></div>
      <div className="crm-inquiry-follow-up">
        <span className={`admin-pill crm-reply-status${inquiry.respondedAt ? ' crm-answered' : inquiry.overdue ? ' crm-overdue' : ''}`}>
          {replyStatus(inquiry)}
        </span>
        {inquiry.respondedAt ? <p className="crm-inquiry-timing">First response {dates.format(new Date(inquiry.respondedAt))}
          {inquiry.respondedBy && ` · ${inquiry.respondedBy}`}
          {inquiry.responseChannel && ` · ${responseChannels[inquiry.responseChannel]}`}</p>
          : <p className="crm-inquiry-timing">Due {dates.format(new Date(inquiry.dueAt))} Solomon Islands time</p>}
      </div>
    </header>
    <p className="crm-inquiry-message">{inquiry.message}</p>
    <div>
      {inquiry.organization && <p>{[inquiry.organization, inquiry.roleTitle].filter(Boolean).join(' · ')}</p>}
      <dl className="crm-inquiry-facts">
        {inquiry.pillars.length > 0 && <div><dt>Pillars of interest</dt><dd>{inquiry.pillars.join(', ')}</dd></div>}
        {inquiry.supportTypes.length > 0 && <div><dt>Support offered</dt><dd>{inquiry.supportTypes.join(', ')}</dd></div>}
        {inquiry.givingRange && <div><dt>Approximate funding scope</dt><dd>{givingRanges[inquiry.givingRange] ?? inquiry.givingRange}</dd></div>}
        {inquiry.universityProgram && <div><dt>University program</dt><dd>{inquiry.universityProgram}</dd></div>}
        <div><dt>Contact consent</dt><dd>{inquiry.contactConsent ? 'Recorded' : 'Missing'}</dd></div>
        {inquiry.newsletterRequested && <div><dt>Newsletter</dt><dd>Opted in</dd></div>}
      </dl>
    </div>
    {children}
    {directEdit && profile && inquiry.contactConsent && <InquiryReply profile={profile} inquiry={inquiry} busy={busy} onLog={onLog} />}
  </article>;
}

function ContactWorkspace({ contact, inquiryId, options, onChange, helperMode, csrfToken }) {
  const [state, setState] = useState({});
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [drafts, setDrafts] = useState([]);
  const [selectedInquiryId, setSelectedInquiryId] = useState(inquiryId);
  const directEdit = options.canEdit && (!helperMode || options.canExport);
  const loaded = Boolean(state.details);
  useEffect(() => {
    if (loaded && inquiryId) document.getElementById('crm-inquiry-' + inquiryId)?.focus();
  }, [loaded, inquiryId]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint + '/contacts/' + contact.id, { signal: controller.signal })
      .then((res) => { if (!res.ok) throw new Error(); return res.json(); })
      .then((details) => {
        if (controller.signal.aborted) return;
        setSelectedInquiryId((selected) => selected ?? (
          details.inquiries.find((item) => !item.respondedAt && item.contactConsent) ?? details.inquiries[0]
        )?.id);
        setState({ details });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState((previous) => ({ ...previous, error: 'Contact details could not load.' }));
      });
    if (options.canEdit) fetch(endpoint + '/contacts/' + contact.id + '/note-drafts', { signal: controller.signal })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => { if (!controller.signal.aborted && data) setDrafts(data.drafts); }).catch(() => {});
    return () => controller.abort();
  }, [contact.id, options.canEdit, reload]);

  async function save(method, route, data, form) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(endpoint + '/contacts/' + contact.id + route, {
        method, headers: staffJsonHeaders(csrfToken), body: JSON.stringify(data),
      });
      if (!response.ok) {
        const fallback = response.status === 409
          ? 'This record changed. Keep a copy of your edits and reload to review the latest record.'
          : 'The change could not be saved.';
        throw new Error(await contactSaveError(response, fallback));
      }
      form?.reset();
      setNotice('Saved.');
      onChange();
      setReload((previous) => previous + 1);
      return true;
    } catch (error) {
      setNotice(error.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function submit(event, method, route, transform) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = contactFormData(form);
    save(method, route, transform ? transform(fields) : fields, method === 'POST' ? form : null);
  }

  if (!state.details) return <p role="status">{state.error ?? 'Loading contact details…'}</p>;
  const { contacts: relatedContacts, inquiries, notes, profile } = state.details;
  const selectedInquiry = inquiries.find(({ id }) => id === selectedInquiryId);
  const otherInquiries = inquiries.filter(({ id }) => id !== selectedInquiryId);
  const assignment = <div className="crm-assignment-section">
    <dl className="crm-inquiry-facts crm-assignment-summary" aria-label="Current assignment and status">
      <div><dt>Assigned staff</dt><dd>{contact.owner ?? 'Unassigned'}</dd></div>
      <div><dt>Relationship status</dt><dd>{contact.status}</dd></div>
    </dl>
    {directEdit &&
      <details className="crm-disclosure crm-assignment-disclosure">
        <summary><strong>Edit assignment and status</strong></summary>
        <form className="admin-form crm-assignment" key={'relationship-' + contact.revision} onSubmit={(event) => submit(event, 'PATCH', '',
          ({ status, owner }) => ({ status, ownerId: owner ? Number(owner) : null, revision: contact.revision }))}>
          <div className="editor-fields crm-assignment-fields">
            <label className="crm-staff-assignment">Staff member responsible<select name="owner" defaultValue={contact.ownerId ?? ''}>
              <option value="">Unassigned</option>
              {contact.ownerId && !options.owners.some(({ id }) => id === contact.ownerId)
                && <option value={contact.ownerId}>{contact.owner}</option>}
              {options.owners.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select></label>
            <fieldset className="crm-status-choices">
              <legend>Relationship status</legend>
              <div className="crm-status-options">
                {options.statuses.filter((status) => status !== 'Partner/Donor' || status === contact.status || !options.statuses.includes('Partner'))
                  .map((status) => <label key={status}>
                    <input type="radio" name="status" value={status} defaultChecked={status === contact.status} required />
                    <span>{status}</span>
                  </label>)}
              </div>
            </fieldset>
          </div>
          <div className="admin-actions"><button type="submit" disabled={busy}>Save relationship</button></div>
        </form>
      </details>}
  </div>;
  return <div className="admin-form crm-contact-workspace">
    {notice && <p role="status">{notice}</p>}
    {state.error && <p role="alert">{state.error}</p>}
    {!selectedInquiry && <p>{inquiryId ? 'This inquiry could not be found.' : 'No inquiries yet.'}</p>}
    {selectedInquiry && <InquiryCard inquiry={selectedInquiry} profile={profile} directEdit={directEdit} busy={busy}
      onLog={(channel) => save('POST', '/inquiries/' + selectedInquiry.id + '/responded', { channel })}>
      {assignment}
    </InquiryCard>}
    {!selectedInquiry && assignment}
    {directEdit && <details className="crm-disclosure">
      <summary><strong>Edit contact</strong></summary>
      <div className="crm-disclosure-body">
        {profile && <form className="admin-form" key={profile.revision} onSubmit={(event) => submit(event, 'PATCH', '/profile',
          (fields) => ({ ...fields, revision: profile.revision }))}>
          <ProfileFields profile={profile} supportsSecondaryEmail={options.supportsSecondaryEmail} />
          <div className="admin-actions"><button type="submit" disabled={busy}>Save profile</button></div>
        </form>}

        {options.canExport && <button type="button" disabled={busy} onClick={() => {
          const archived = !contact.archivedAt;
          if (window.confirm(archived ? 'Archive this contact? Its inquiry history will be retained.' : 'Restore this contact to the active directory?')) {
            save('PATCH', '/archive', { archived, revision: contact.revision });
          }
        }}>{contact.archivedAt ? 'Restore contact' : 'Archive contact'}</button>}
        <h4>Related contacts</h4>
        {relatedContacts.length === 0 && <p>No related contacts yet.</p>}
        {relatedContacts.map((related) => <div key={related.id}>
          <p><strong>{related.name}</strong>{[related.role, related.email, related.phone].filter(Boolean).map((value) => ` · ${value}`)}</p>
          <details>
            <summary>Edit related contact</summary>
            <form className="admin-form" key={related.revision} onSubmit={(event) => submit(event, 'PATCH',
              '/additional-contacts/' + related.id, (fields) => ({ ...fields, revision: related.revision }))}>
              <RelatedContactFields related={related} />
              <div className="admin-actions">
                <button type="submit" disabled={busy}>Save related contact</button>
                {options.canExport && <button type="button" disabled={busy} onClick={() => {
                  if (window.confirm('Remove this related contact?')) {
                    save('DELETE', '/additional-contacts/' + related.id, { revision: related.revision });
                  }
                }}>Remove related contact</button>}
              </div>
            </form>
          </details>
        </div>)}
        <form className="admin-form" onSubmit={(event) => submit(event, 'POST', '/additional-contacts')}>
          <RelatedContactFields />
          <button type="submit" disabled={busy}>Add related contact</button>
        </form>
      </div>
    </details>}
    {!directEdit && relatedContacts.length > 0 && <section aria-label="Related contacts">
      <h4>Related contacts</h4>
      {relatedContacts.map((related) => <p key={related.id}>
        <strong>{related.name}</strong>{[related.role, related.email, related.phone].filter(Boolean).map((value) => ` · ${value}`)}
      </p>)}
    </section>}
    {directEdit && <form className="admin-form" onSubmit={(event) => submit(event, 'POST', '/notes')}>
      <label>Staff note<textarea name="text" required maxLength={4000} rows={2} /></label>
      <div className="admin-actions"><button type="submit" disabled={busy}>Save note</button></div>
    </form>}
    <details className="crm-disclosure" open={Boolean(helperMode)}>
      <summary><strong>History</strong><small>Previous inquiries and staff notes</small></summary>
      <div className="crm-disclosure-body">
        {otherInquiries.length > 0 && <>
          <h4>Previous inquiries</h4>
          <ul className="admin-rows crm-inquiry-history">
            {otherInquiries.map((inquiry) => <li key={inquiry.id}>
              <AdminNavigationButton className="admin-inquiry-link" to={`#crm/${contact.id}/${inquiry.id}`}>
                <span><strong>{label(inquiry.type)}</strong><small>{dates.format(new Date(inquiry.submittedAt))}</small></span>
                <span className="admin-pill">{replyStatus(inquiry)}</span>
              </AdminNavigationButton>
            </li>)}
          </ul>
        </>}
        <h4>Staff notes</h4>
        {!notes.length && <p>No staff notes yet.</p>}
        {notes.map((note) => <div key={note.id}>
          <p className="crm-note-text"><strong>{note.author}</strong> · {note.text}</p>
          {directEdit && (note.authoredByYou || options.canExport) && <details>
            <summary>Edit note</summary>
            <form className="admin-form" key={note.revision}
              onSubmit={(event) => submit(event, 'PATCH', '/notes/' + note.id, (fields) => ({ ...fields, revision: note.revision }))}>
              <label>Note text<textarea name="text" defaultValue={note.text} required maxLength={4000} rows={2} /></label>
              <div className="admin-actions"><button type="submit" disabled={busy}>Save note changes</button>
                {options.canExport && <button type="button" disabled={busy} onClick={() => {
                  if (window.confirm('Delete this note?')) save('DELETE', '/notes/' + note.id, { revision: note.revision });
                }}>Delete note</button>}</div>
            </form>
          </details>}
        </div>)}
        {options.canEdit && (drafts.length > 0 || helperMode) && <details>
          <summary>Existing note drafts ({drafts.length})</summary>
          {drafts.map((draft) => {
            const draftPath = '/note-drafts/' + draft.id;
            return <article key={draft.id} className="admin-detail">
              <p><strong>{draft.author}</strong> · {draft.text}</p>
              <details>
                <summary>Edit draft</summary>
                <form className="admin-form" key={draft.version} onSubmit={(event) => submit(event, 'PATCH', draftPath,
                  (fields) => ({ ...fields, version: draft.version }))}>
                  <label>Draft note text<textarea name="text" defaultValue={draft.text} required maxLength={4000} rows={3} /></label>
                  <div className="admin-actions"><button type="submit" disabled={busy}>Save draft changes</button></div>
                </form>
              </details>
              <div className="admin-actions">
                {options.canExport && <button type="button" disabled={busy}
                  onClick={() => save('POST', draftPath + '/approve', { version: draft.version })}>Approve note</button>}
                <button type="button" className="admin-danger" disabled={busy} onClick={() => {
                  if (window.confirm('Discard this draft?')) save('DELETE', draftPath, { version: draft.version });
                }}>Discard draft</button>
              </div>
            </article>;
          })}
          {helperMode && !directEdit && <form className="admin-form" onSubmit={(event) => submit(event, 'POST', '/note-drafts')}>
            <label>Draft CRM note<textarea name="text" required maxLength={4000} rows={3} /></label>
            <button type="submit" disabled={busy}>Save note for review</button>
          </form>}
        </details>}
      </div>
    </details>
  </div>;
}

const emptyFilters = { type: '', status: '', pillar: '', owner: '', search: '', category: '' };

export function CrmContacts({ contactId, inquiryId, helperMode, csrfToken }) {
  const [options, setOptions] = useState(null);
  const [results, setResults] = useState(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [searchInput, setSearchInput] = useState('');
  const [reload, setReload] = useState(0);
  const directory = !contactId;
  const [offset, setOffset] = useState(0);
  const [message, setMessage] = useState('');
  const [archived, setArchived] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [createMessage, setCreateMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint + '/options', { signal: controller.signal }).then(async (res) => {
      if (res.status === 503) throw new Error('The shared CRM is unavailable.');
      if (res.status === 401 || res.status === 403) throw new Error('Sign in with a staff account to view contacts.');
      if (!res.ok) throw new Error('CRM options could not load.');
      const data = await res.json();
      if (!controller.signal.aborted) setOptions(data);
    }).catch((error) => { if (!controller.signal.aborted) setMessage(error.message); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!options) return;
    const controller = new AbortController();
    const query = directory ? { ...filters } : { contactId };
    if (directory && archived) query.archived = 'yes';
    if (directory && offset) query.offset = offset;
    if (directory) setResults(null);
    const request = query.search
      ? fetch(endpoint + '/contacts/search', {
        method: 'POST', headers: staffJsonHeaders(csrfToken), body: JSON.stringify(query), signal: controller.signal,
      })
      : fetch(endpoint + '/contacts?' + new URLSearchParams(query), { signal: controller.signal });
    request
      .then(async (res) => { if (!res.ok) throw new Error(); return res.json(); })
      .then((data) => {
        if (controller.signal.aborted) return;
        setResults({ ...data, contactId });
        setMessage('');
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setResults(null);
        setMessage('Contacts could not load.');
      });
    return () => controller.abort();
  }, [options, filters, reload, directory, contactId, offset, archived, csrfToken]);

  async function createContact(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setCreateMessage('');
    try {
      const response = await fetch(endpoint + '/contacts', {
        method: 'POST', headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify(contactFormData(event.currentTarget)),
      });
      if (response.status === 409) throw new Error('A contact already uses this email. Check both active and archived contacts.');
      if (!response.ok) throw new Error(await contactSaveError(response, 'The contact could not be created. Check the fields and your access.'));
      const { id } = await response.json();
      setAdding(false);
      window.location.hash = 'crm/' + id;
    } catch (error) {
      setCreateMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function exportContacts() {
    try {
      const response = await fetch(endpoint + '/export', {
        method: 'POST', headers: staffJsonHeaders(csrfToken), body: JSON.stringify(filters),
      });
      if (response.status === 422) throw new Error('Narrow the filters before exporting more than 5,000 contacts.');
      if (!response.ok) throw new Error('The export could not be created.');
      const url = URL.createObjectURL(await response.blob());
      const link = Object.assign(document.createElement('a'), { href: url, download: 'crm-contacts.csv' });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setMessage(error.message);
    }
  }

  const filterCount = [filters.type, filters.status, filters.pillar, filters.owner].filter(Boolean).length;
  const { contacts, next } = results?.contactId === contactId ? results ?? {} : {};
  const contact = !directory && contacts?.find(({ id }) => id === contactId);
  return <>
    {helperMode && <p className="admin-feedback">Open a contact to prepare a note for admin review.</p>}
    <section className="admin-panel admin-directory" aria-label="CRM contacts">
      <div className="admin-panel-heading"><h3>{directory ? 'Contact directory' : contact?.name ?? 'Contact record'}</h3>
        {directory && options && <div className="admin-actions">
          {options.canEdit && !helperMode && <button type="button" className="admin-primary" aria-expanded={adding}
            onClick={() => { setAdding(!adding); setCreateMessage(''); }}>Add CRM contact</button>}
          {!archived && options.canExport && <button type="button" disabled={!contacts || searchInput.trim() !== filters.search}
            onClick={exportContacts}>Export filtered CSV</button>}
        </div>}
      </div>
      {directory && adding && <form className="admin-form" onSubmit={createContact}>
        <h4>New CRM contact</h4><ProfileFields create supportsSecondaryEmail={options.supportsSecondaryEmail} />
        {createMessage && <p role="alert">{createMessage}</p>}
        <div className="admin-actions"><button type="submit" disabled={busy}>Create contact</button></div>
      </form>}
      {directory && options && <div className="admin-subnav" aria-label="Contact directory view">
        <button type="button" aria-pressed={!archived} onClick={() => { setArchived(false); setOffset(0); }}>Active contacts</button>
        <button type="button" aria-pressed={archived} onClick={() => { setArchived(true); setOffset(0); }}>Archived contacts</button>
      </div>}
      {directory && options && <div className="admin-subnav crm-category-tabs" role="group" aria-label="Contact categories">
        {directoryCategories.map(([value, name]) => <button type="button" key={value} aria-pressed={filters.category === value}
          onClick={() => { setFilters({ ...filters, category: value, type: '' }); setOffset(0); }}>
          {name}
        </button>)}
      </div>}
      {directory && options && <form className="admin-form" onSubmit={(event) => {
        event.preventDefault();
        setFilters({ ...filters, search: searchInput.trim() });
        setOffset(0);
      }}>
        <label>Search by name or email<input type="search" value={searchInput} maxLength={254}
          onChange={(event) => setSearchInput(event.target.value)} /></label>
        <div className="admin-actions">
          <button type="submit">Search</button>
          {(filterCount > 0 || filters.search || searchInput) && <button type="button" onClick={() => {
            setSearchInput('');
            setFilters({ ...emptyFilters, category: filters.category });
            setOffset(0);
          }}>Clear filters</button>}
        </div>
      </form>}
      {directory && options && <section className="crm-filters">
        <button type="button" aria-expanded={filtersOpen} aria-controls="crm-directory-filters"
          onClick={() => setFiltersOpen(!filtersOpen)}>Filters{filterCount > 0 ? ` (${filterCount})` : ''}</button>
        <div className="crm-disclosure-body" id="crm-directory-filters" hidden={!filtersOpen}>
          <div className="admin-form editor-fields">
            {[
              ['type', 'Inquiry type', options.types.map((value) => [value, label(value)])],
              ['status', 'Status', options.statuses.map((value) => [value, value])],
              ['pillar', 'Pillar', options.pillars.map(({ id, name }) => [id, name])],
              ['owner', 'Owner', [['unassigned', 'Unassigned'], ...options.owners.map(({ id, name }) => [id, name])]],
            ].map(([key, name, choices]) => <label key={key}>{name}<select value={filters[key]} onChange={(event) => {
              setFilters({ ...filters, [key]: event.target.value });
              setOffset(0);
            }}><option value="">All</option>{choices.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>)}
          </div>
        </div>
      </section>}
      {(message || !contacts) && <p role="status">{message || (directory ? 'Loading contacts…' : 'Loading contact…')}</p>}
      {contacts?.length === 0 && <p>{directory ? 'No contacts match these filters.' : 'This contact could not be found.'}</p>}
      {directory && contacts?.length > 0 && <div className="crm-directory-scroll" role="region" aria-label="Contact directory results" tabIndex={0}>
        <table className="crm-directory-table">
          <thead><tr><th scope="col">Contact</th><th scope="col">Relationship</th><th scope="col">Owner</th><th scope="col">Follow-up</th></tr></thead>
          <tbody>{contacts.map((item) => <tr key={item.id}>
            <th scope="row"><AdminNavigationButton to={'#crm/' + item.id}>{item.name}</AdminNavigationButton><small>{item.email}</small>{item.phone && <small>{item.phone}</small>}</th>
            <td>{item.status}{item.archivedAt && <small>Archived</small>}</td>
            <td>{item.owner ?? 'Unassigned'}</td>
            <td>{item.unansweredCount > 0
              ? <span className={`admin-pill${item.overdueCount ? ' crm-overdue' : ''}`}>{item.overdueCount ? 'Overdue' : 'Awaiting reply'}</span>
              : item.inquiryCount > 0 ? 'All answered' : 'No inquiries'}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      {contact && <>
        <dl className="crm-contact-summary" aria-label="Contact details">
          <div><dt>Email</dt><dd>{contact.email}</dd></div>
          {contact.phone && <div><dt>Phone</dt><dd>{contact.phone}</dd></div>}
          {contact.category && <div><dt>Category</dt><dd>{directoryCategories.find(([value]) => value === contact.category)?.[1]}</dd></div>}
          {contact.archivedAt && <div><dt>Record status</dt><dd>Archived</dd></div>}
        </dl>
        <ContactWorkspace key={inquiryId ?? contact.id} contact={contact} inquiryId={inquiryId} options={options} helperMode={helperMode} csrfToken={csrfToken}
          onChange={() => setReload((value) => value + 1)} />
      </>}
      {directory && contacts?.length > 0 && <div className="admin-actions admin-pagination">
        <button type="button" disabled={!offset} onClick={() => setOffset(offset - 50)}>Previous</button>
        <span>Contacts {offset + 1}–{offset + contacts.length}</span>
        <button type="button" disabled={next === null} onClick={() => setOffset(next)}>Next</button>
      </div>}
    </section>
  </>;
}
