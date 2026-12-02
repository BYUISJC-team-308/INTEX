import { useEffect, useId, useRef, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';

const endpoint = '/api/admin/crm';
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Pacific/Guadalcanal' });
const label = (type) => type[0].toUpperCase() + type.slice(1);
const responseChannels = { email: 'Email', phone: 'Phone', other: 'Other' };

function InquiryReply({ profile }) {
  const [notice, setNotice] = useState('');
  const recipient = encodeURIComponent(profile.email).replace('%40', '@');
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
    <p><strong>Email</strong> {profile.email}</p>
    <div className="admin-actions">
      <a className="crm-button" href={`mailto:${recipient}?subject=${encodeURIComponent('Re: Your inquiry to Solomon Rise & Care')}`}>Reply by email</a>
      <button type="button" onClick={copyEmail}>Copy email</button>
      {phone && /^\+?\d+$/.test(phone) && <a className="crm-button" href={`tel:${phone}`}>Call {profile.phone}</a>}
    </div>
    {notice && <p role="status">{notice}</p>}
  </div>;
}

function ResponseBar({ inquiries, busy, onLog, contactName }) {
  const dialog = useRef(null);
  const titleId = useId();
  const [failed, setFailed] = useState(false);
  return <div className="crm-response-bar">
    <div><strong>{contactName}</strong><small>{inquiries.length} {inquiries.length === 1 ? 'inquiry' : 'inquiries'} awaiting reply</small></div>
    <button type="button" className="admin-primary" aria-haspopup="dialog" disabled={busy}
      onClick={() => { setFailed(false); dialog.current.showModal(); }}>Log response</button>
    <dialog ref={dialog} className="crm-response-dialog" aria-labelledby={titleId} onCancel={(event) => {
      if (busy) event.preventDefault();
    }}>
      <h4 id={titleId}>Log a response to {contactName}</h4>
      <form className="admin-form" onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setFailed(false);
        if (await onLog(data.get('inquiry'), data.get('channel'))) {
          dialog.current?.close();
          form.reset();
        } else setFailed(true);
      }}>
        <p>Save this after you’ve replied. The inquiry will leave the follow-up queue.</p>
        {inquiries.length > 1
          ? <label>Inquiry<select name="inquiry" defaultValue="" required>
            <option value="" disabled>Choose the inquiry you answered</option>
            {inquiries.map((inquiry) => <option key={inquiry.id} value={inquiry.id}>
              {dates.format(new Date(inquiry.submittedAt))} · {inquiry.message.slice(0, 90)}
            </option>)}
          </select></label>
          : <><p className="crm-response-message">{inquiries[0].message}</p>
            <input name="inquiry" type="hidden" value={inquiries[0].id} /></>}
        <label>Response channel<select name="channel" required defaultValue="">
          <option value="" disabled>Select a channel</option>
          {Object.entries(responseChannels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select></label>
        {failed && <p role="alert">The response could not be saved. Try again.</p>}
        <div className="admin-actions">
          <button className="admin-primary" type="submit" disabled={busy}>Save response</button>
          <button type="button" disabled={busy} onClick={() => { dialog.current.close(); }}>Cancel</button>
        </div>
      </form>
    </dialog>
  </div>;
}

function ProfileFields({ profile = {}, create = false }) {
  return <div className="crm-profile-fields">
    <fieldset><legend>Contact information</legend>
      <label>Contact name<input name="name" autoComplete="section-crm name" defaultValue={profile.name} maxLength={120} required /></label>
      {create ? <label>Primary email<input type="email" name="email" autoComplete="section-crm email" maxLength={254} required /></label>
        : <div className="crm-profile-email"><strong>Primary email</strong><span>{profile.email}</span>
          <small>Incoming inquiries are matched to this address.</small></div>}
      <label><span>Phone number <small>Optional</small></span><input name="phone" type="tel" autoComplete="section-crm tel"
        defaultValue={profile.phone ?? ''} maxLength={30} /></label>
    </fieldset>
    <fieldset><legend>Location</legend>
      <label>Country<input name="country" autoComplete="section-crm country-name" defaultValue={profile.country} maxLength={80} required /></label>
      <label><span>Province or state <small>Optional</small></span><input name="region" autoComplete="section-crm address-level1"
        defaultValue={profile.region === 'Not specified' ? '' : profile.region} maxLength={80} /></label>
    </fieldset>
  </div>;
}
const givingRanges = {
  under_1k: 'Under $1,000',
  '1k_5k': '$1,000 to $5,000',
  '5k_25k': '$5,000 to $25,000',
  '25k_plus': '$25,000 or more',
  exploring: 'Still exploring',
};

function ContactWorkspace({ contact, inquiryId, options, onChange, helperMode, csrfToken }) {
  const [state, setState] = useState({});
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [drafts, setDrafts] = useState([]);
  const directEdit = options.canEdit && (!helperMode || options.canExport);
  const loaded = Boolean(state.details);
  useEffect(() => {
    if (loaded && inquiryId) document.getElementById('crm-inquiry-' + inquiryId)?.focus();
  }, [loaded, inquiryId]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint + '/contacts/' + contact.id, { signal: controller.signal })
      .then((res) => { if (!res.ok) throw new Error(); return res.json(); })
      .then((details) => { if (!controller.signal.aborted) setState({ details }); })
      .catch(() => { if (!controller.signal.aborted) setState({ error: 'Contact details could not load.' }); });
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
      if (response.status === 409) {
        onChange();
        throw new Error('The contact changed or the staff account is unavailable. Check the current record.');
      }
      if (!response.ok) throw new Error('The change could not be saved.');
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
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    save(method, route, transform ? transform(fields) : fields, route ? event.currentTarget : null);
  }

  if (!state.details) return <p role="status">{state.error ?? 'Loading contact details…'}</p>;
  const { inquiries, notes, profile } = state.details;
  const waiting = inquiries.filter((item) => !item.respondedAt && item.contactConsent && (!inquiryId || item.id === inquiryId));
  return <div className="admin-form crm-contact-workspace">
    {directEdit && waiting.length > 0 && <ResponseBar inquiries={waiting} busy={busy} contactName={contact.name}
      onLog={(id, channel) => save('POST', '/inquiries/' + id + '/responded', { channel })} />}
    {notice && <p role="status">{notice}</p>}
    {directEdit && profile && <details className="crm-disclosure">
      <summary><strong>Contact details</strong><small>Profile and assignment</small></summary>
      <div className="crm-disclosure-body">
        <form className="admin-form" key={contact.revision} onSubmit={(event) => submit(event, 'PATCH', '/profile',
          (fields) => ({ ...fields, revision: contact.revision }))}>
          <ProfileFields profile={profile} />
          <div className="admin-actions"><button type="submit" disabled={busy}>Save profile</button></div>
        </form>
        <form className="admin-form crm-assignment" key={'relationship-' + contact.revision} onSubmit={(event) => submit(event, 'PATCH', '',
          ({ status, owner }) => ({ status, ownerId: owner ? Number(owner) : null, revision: contact.revision }))}>
          <fieldset><legend>Relationship and assignment</legend>
            <div className="editor-fields">
              <label>Relationship status<select name="status" defaultValue={contact.status}>
                {options.statuses.map((status) => <option key={status}>{status}</option>)}
              </select></label>
              <label>Staff member responsible<select name="owner" defaultValue={contact.ownerId ?? ''}>
                <option value="">Unassigned</option>
                {contact.ownerId && !options.owners.some(({ id }) => id === contact.ownerId)
                  && <option value={contact.ownerId}>{contact.owner}</option>}
                {options.owners.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select></label>
            </div>
          </fieldset>
          <div className="admin-actions"><button type="submit" disabled={busy}>Save relationship</button></div>
        </form>
        {options.canExport && <button type="button" disabled={busy} onClick={() => {
          const archived = !contact.archivedAt;
          if (window.confirm(archived ? 'Archive this contact? Its inquiry history will be retained.' : 'Restore this contact to the active directory?')) {
            save('PATCH', '/archive', { archived, revision: contact.revision });
          }
        }}>{contact.archivedAt ? 'Restore contact' : 'Archive contact'}</button>}
      </div>
    </details>}
    <details className="crm-disclosure" open={Boolean(inquiryId)}>
      <summary><strong>Inquiry history</strong><small>{inquiries.length} {inquiries.length === 1 ? 'inquiry' : 'inquiries'}</small></summary>
      <div className="crm-disclosure-body">
        {!inquiries.length && <p>No inquiries yet.</p>}
        {inquiries.map((inquiry) => <article key={inquiry.id} id={'crm-inquiry-' + inquiry.id}
          tabIndex={inquiry.id === inquiryId ? -1 : undefined} aria-label={label(inquiry.type) + ' inquiry'}
          className="admin-detail crm-inquiry-detail">
          <strong>{label(inquiry.type)} · {dates.format(new Date(inquiry.submittedAt))}</strong>
          {inquiry.organization && <p>{[inquiry.organization, inquiry.roleTitle].filter(Boolean).join(' · ')}</p>}
          <p className="crm-inquiry-message">{inquiry.message}</p>
          <dl className="crm-inquiry-facts">
            {inquiry.pillars.length > 0 && <div><dt>Pillars of interest</dt><dd>{inquiry.pillars.join(', ')}</dd></div>}
            {inquiry.supportTypes.length > 0 && <div><dt>Support offered</dt><dd>{inquiry.supportTypes.join(', ')}</dd></div>}
            {inquiry.givingRange && <div><dt>Giving range</dt><dd>{givingRanges[inquiry.givingRange] ?? inquiry.givingRange}</dd></div>}
            {inquiry.universityProgram && <div><dt>University program</dt><dd>{inquiry.universityProgram}</dd></div>}
            <div><dt>Contact consent</dt><dd>{inquiry.contactConsent ? 'Recorded' : 'Missing'}</dd></div>
            {inquiry.sourcePage && <div><dt>Source page</dt><dd>{inquiry.sourcePage}</dd></div>}
            {inquiry.newsletterRequested && <div><dt>Newsletter</dt><dd>Opted in</dd></div>}
          </dl>
          {inquiry.respondedAt ? <p>First response {dates.format(new Date(inquiry.respondedAt))}
            {inquiry.respondedBy && ` · ${inquiry.respondedBy}`}
            {inquiry.responseChannel && ` · ${responseChannels[inquiry.responseChannel]}`}</p>
            : <p>{inquiry.overdue ? 'Overdue' : 'Awaiting response'} · Due {dates.format(new Date(inquiry.dueAt))} Solomon Islands time</p>}
          {directEdit && inquiry.contactConsent && <InquiryReply profile={profile} />}
        </article>)}
      </div>
    </details>
    <details className="crm-disclosure" open={Boolean(helperMode)}>
      <summary><strong>Staff notes</strong><small>{notes.length} {notes.length === 1 ? 'note' : 'notes'}</small></summary>
      <div className="crm-disclosure-body">
        {notes.map((note) => <div key={note.id}>
          <p><strong>{note.author}</strong> · {note.text}</p>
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
        {directEdit && <form className="admin-form" onSubmit={(event) => submit(event, 'POST', '/notes')}>
          <label>New note<textarea name="text" required maxLength={4000} rows={2} /></label>
          <div className="admin-actions"><button type="submit" disabled={busy}>Add note</button></div>
        </form>}
        {options.canEdit && (helperMode || drafts.length > 0) && <section>
          <h4>Note drafts awaiting approval</h4>
          {drafts.map((draft) => <article key={draft.id}>
            <p><strong>{draft.author}</strong> · {draft.text}</p>
            {options.canExport && <button type="button" disabled={busy}
              onClick={() => save('POST', '/note-drafts/' + draft.id + '/approve', {})}>Approve note</button>}
          </article>)}
          {helperMode && <form className="admin-form" onSubmit={(event) => submit(event, 'POST', '/note-drafts')}>
            <label>Draft CRM note<textarea name="text" required maxLength={4000} rows={3} /></label>
            <button type="submit" disabled={busy}>Save note draft</button>
          </form>}
        </section>}
      </div>
    </details>
  </div>;
}

const emptyFilters = { type: '', status: '', pillar: '', owner: '' };

export function CrmContacts({ contactId, inquiryId, helperMode, csrfToken }) {
  const [options, setOptions] = useState(null);
  const [contacts, setContacts] = useState(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [reload, setReload] = useState(0);
  const [openId, setOpenId] = useState(contactId);
  const directory = !contactId;
  const [offset, setOffset] = useState(0);
  const [next, setNext] = useState(null);
  const [message, setMessage] = useState('Loading contacts…');
  const [archived, setArchived] = useState(false);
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
    const params = new URLSearchParams(filters);
    if (archived) params.set('archived', 'yes');
    if (!directory) params.set('contactId', contactId);
    if (offset) params.set('offset', offset);
    fetch(endpoint + '/contacts?' + params, { signal: controller.signal })
      .then(async (res) => { if (!res.ok) throw new Error(); return res.json(); })
      .then((data) => { if (!controller.signal.aborted) { setContacts(data.contacts); setNext(data.next); setMessage(''); } })
      .catch(() => { if (!controller.signal.aborted) { setContacts(null); setMessage('Contacts could not load.'); } });
    return () => controller.abort();
  }, [options, filters, reload, directory, contactId, offset, archived]);

  async function createContact(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setCreateMessage('');
    try {
      const response = await fetch(endpoint + '/contacts', {
        method: 'POST', headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))),
      });
      if (response.status === 409) throw new Error('A contact already uses this email. Check both active and archived contacts.');
      if (!response.ok) throw new Error('The contact could not be created. Check the fields and your access.');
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

  return <>
    {helperMode && <p className="admin-feedback">Open a contact to prepare a note for admin review.</p>}
    <section className="admin-panel admin-directory" aria-label="CRM contacts">
      <div className="admin-panel-heading"><h3>{directory ? 'Contact directory' : 'Inquiry contact'}</h3>
        {directory && options && <div className="admin-actions">
          {options.canEdit && !helperMode && <button type="button" className="admin-primary" aria-expanded={adding}
            onClick={() => { setAdding(!adding); setCreateMessage(''); }}>Add CRM contact</button>}
          {!archived && options.canExport && <button type="button" onClick={exportContacts}>Export filtered CSV</button>}
        </div>}
      </div>
      {adding && <form className="admin-form" onSubmit={createContact}>
        <h4>New CRM contact</h4><ProfileFields create />
        {createMessage && <p role="alert">{createMessage}</p>}
        <div className="admin-actions"><button type="submit" disabled={busy}>Create contact</button></div>
      </form>}
      {directory && options && <div className="admin-subnav" aria-label="Contact directory view">
        <button type="button" aria-pressed={!archived} onClick={() => { setArchived(false); setOffset(0); setOpenId(null); }}>Active contacts</button>
        <button type="button" aria-pressed={archived} onClick={() => { setArchived(true); setOffset(0); setOpenId(null); }}>Archived contacts</button>
      </div>}
      {directory && options && <div className="admin-form editor-fields admin-filter-bar">
        {[
          ['type', 'Inquiry type', options.types.map((value) => [value, label(value)])],
          ['status', 'Status', options.statuses.map((value) => [value, value])],
          ['pillar', 'Pillar', options.pillars.map(({ id, name }) => [id, name])],
          ['owner', 'Owner', [['unassigned', 'Unassigned'], ...options.owners.map(({ id, name }) => [id, name])]],
        ].map(([key, name, choices]) => <label key={key}>{name}<select value={filters[key]} onChange={(event) => {
          setFilters({ ...filters, [key]: event.target.value });
          setOffset(0);
          setOpenId(null);
        }}><option value="">All</option>{choices.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>)}
      </div>}
      {message && <p role="status">{message}</p>}
      {contacts?.length === 0 && <p>No contacts match these filters.</p>}
      {contacts?.map((contact) => <details className="crm-disclosure crm-contact-row" key={contact.id}
        open={contact.id === openId} onToggle={(event) => {
          if (event.target !== event.currentTarget) return;
          const open = event.currentTarget.open;
          setOpenId((previous) => open ? contact.id : previous === contact.id ? null : previous);
        }}>
        <summary>
          <span><strong>{contact.name}</strong><small>{contact.email} · {contact.owner ?? 'Unassigned'}</small></span>
          <span className="admin-pill">{contact.archivedAt ? 'Archived' : contact.overdueCount > 0 ? contact.overdueCount + ' overdue' : contact.status}</span>
        </summary>
        {contact.id === openId && <ContactWorkspace contact={contact} inquiryId={inquiryId} options={options} helperMode={helperMode} csrfToken={csrfToken}
          onChange={() => setReload((value) => value + 1)} />}
      </details>)}
      {directory && contacts?.length > 0 && <div className="admin-actions admin-pagination">
        <button type="button" disabled={!offset} onClick={() => setOffset(offset - 50)}>Previous</button>
        <span>Contacts {offset + 1}–{offset + contacts.length}</span>
        <button type="button" disabled={next === null} onClick={() => setOffset(next)}>Next</button>
      </div>}
    </section>
  </>;
}
