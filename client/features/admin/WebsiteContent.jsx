import React, { useEffect, useRef, useState } from 'react';
import { WebsiteContentForm } from './WebsiteContentForm.jsx';
import {
  contentIssue, readSampleWebsite, saveSampleWebsite, updateSampleEntries, websitePages,
  websitePermissions, websiteStorageKey, withdrawSampleConsent,
} from './sampleWebsite.js';
import './website-content.css';

function SectionPreview({ item, value, onNavigate, onWithdrawPhoto }) {
  return <article className={`editor-section editor-section-${item.kind}${value.images.length ? ' editor-with-photos' : ''}`}>
    <div className="editor-copy">
      <h4>{value.title || 'Untitled'}</h4>
      <p>{value.body}</p>
      {item.kind === 'profile' && <dl className="editor-profile">
        {value.employees !== '' && value.employees != null && <div><dt>Employees</dt><dd>{value.employees}</dd></div>}
        {value.startDate && <div><dt>Start date</dt><dd>{value.startDate}</dd></div>}
        {value.progress && <div><dt>Progress</dt><dd>{value.progress}</dd></div>}
      </dl>}
      {value.linkLabel?.trim() && Object.hasOwn(websitePages, value.linkPage) && <button className="editor-link admin-primary" type="button"
        onClick={() => onNavigate(value.linkPage)}>{value.linkLabel} <span aria-hidden="true">→</span></button>}
    </div>
    {value.images.length > 0 && <div className="editor-gallery">
      {value.images.map((photo) => <figure key={photo.id}>
        <img src={photo.src} alt={photo.alt} loading={item.kind === 'hero' ? 'eager' : 'lazy'} />
        {photo.credit && <figcaption>{photo.credit} · <a href="https://commons.wikimedia.org/wiki/File:Solomon_Islands.jpg">Source</a> · <a href="https://creativecommons.org/licenses/by/2.0/">License</a></figcaption>}
        {onWithdrawPhoto && item.published?.images.some(({ id }) => id === photo.id) && <button type="button"
          className="editor-withdraw-photo" onClick={() => onWithdrawPhoto(photo)}>Withdraw photo</button>}
      </figure>)}
    </div>}
  </article>;
}

export function WebsiteContent({ role, refreshAccount }) {
  const [entries, setEntries] = useState(readSampleWebsite);
  const [page, setPage] = useState('home');
  const [view, setView] = useState('edit');
  const [linkedPage, setLinkedPage] = useState(null);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const confirmationPanel = useRef(null);
  const saving = useRef(false);
  const { canEdit, canPublish } = websitePermissions(role);
  const pageEntries = entries.filter((item) => item.page === page);
  const reviewCount = entries.filter((item) => item.draft?.status === 'In review').length;

  useEffect(() => {
    if (confirmation) confirmationPanel.current?.focus();
  }, [confirmation]);

  useEffect(() => {
    function syncEntries(event) {
      if (event.key === websiteStorageKey || event.key === null) setEntries(readSampleWebsite());
    }
    window.addEventListener('storage', syncEntries);
    return () => window.removeEventListener('storage', syncEntries);
  }, []);

  async function save(previous, item, feedback, requiresPublisher = false) {
    if (saving.current) return false;
    saving.current = true;
    try {
      let account;
      try {
        account = await refreshAccount();
      } catch {
        setMessage('Could not verify your staff access. Try again before saving.');
        return false;
      }
      const permissions = websitePermissions(account?.role);
      if (!(requiresPublisher ? permissions.canPublish : permissions.canEdit)) {
        setMessage('Your current staff access does not allow this change.');
        return false;
      }
      const current = readSampleWebsite();
      const next = updateSampleEntries(current, previous, item);
      if (!next) {
        setEntries(current);
        setConfirmation(null);
        setEditing(null);
        setView('edit');
        setMessage('This item changed in another tab. Open the latest version and try again.');
        return false;
      }
      try {
        saveSampleWebsite(next);
      } catch {
        setMessage('This browser could not save the change. Try removing a large photo or freeing browser storage.');
        return false;
      }
      setEntries(next);
      setMessage(feedback);
      return true;
    } finally {
      saving.current = false;
    }
  }

  function navigate(next) {
    if (editing) {
      setMessage('Save or cancel the current edit before moving to another page.');
      return;
    }
    setPage(next);
    setMessage('');
    setConfirmation(null);
  }

  function startEdit(item, preview = false) {
    setConfirmation(null);
    setMessage('');
    setView(preview ? 'preview' : 'edit');
    setLinkedPage(null);
    setEditing({ item, original: entries.find(({ id }) => id === item.id), value: item.draft ? item.draft.value : item.published });
  }

  function add(kind) {
    startEdit({
      id: crypto.randomUUID(), page, kind, published: null,
      draft: null,
    });
    setEditing((current) => ({ ...current, value: { title: '', body: '', images: [], consent: [] } }));
  }

  function cancel() {
    setEditing(null);
    setView('edit');
    setLinkedPage(null);
    setMessage('');
  }

  async function saveDraft(status) {
    const { item, original, value } = editing;
    if (value && (!value.title.trim() || !value.body.trim())) {
      setMessage('Enter a title and some text.');
      return;
    }
    if (await save(original, { ...item, draft: { value, status } }, status === 'Draft' ? 'Draft saved.' : 'Submitted for admin review.')) {
      setEditing(null);
      setView('edit');
    }
  }

  async function publish() {
    if (!canPublish || !editing || view !== 'preview') return;
    const { item, original, value } = editing;
    const issue = contentIssue(value, item.kind);
    if (issue) {
      setMessage(issue);
      return;
    }
    const history = [{
      action: value ? 'Published' : 'Removed from page',
      at: new Date().toISOString(),
      previous: item.published && { title: item.published.title, body: item.published.body },
    }, ...(item.history ?? [])];
    if (await save(original, { ...item, published: value, draft: null, history },
      value ? 'Published in this browser’s sample.' : 'Removed from this browser’s sample.', true)) {
      setEditing(null);
      setView('published');
    }
  }

  async function confirmAction() {
    const { item, action, photo } = confirmation;
    if (action === 'remove') {
      if (await save(item, { ...item, draft: item.published ? { value: null, status: 'In review' } : null },
        item.published ? 'Removal submitted for review.' : 'Draft discarded.')) setConfirmation(null);
      return;
    }
    const at = new Date().toISOString();
    const record = {
      action: photo ? 'Photo consent withdrawn' : 'Story consent withdrawn',
      at,
      previous: { title: photo?.alt || item.published.title },
      permissions: photo?.consent ?? item.published.consent,
    };
    const next = withdrawSampleConsent(item, photo);
    if (await save(item, { ...next, history: [record, ...(item.history ?? [])] },
      photo ? 'Photo withdrawn from this browser’s sample.' : 'Story withdrawn from this browser’s sample.')) {
      setConfirmation(null);
    }
  }

  function renderItem(item) {
    const value = item.id === editing?.item.id
      ? editing.value
      : view === 'published' || (view === 'preview' && editing)
        ? item.published
        : item.draft ? item.draft.value : item.published;
    if (view !== 'edit') return value && <SectionPreview key={item.id} item={item} value={value}
      onNavigate={view === 'preview' ? (next) => setLinkedPage(next === page ? null : next) : navigate} />;
    if (item.id === editing?.item.id) return null;
    const label = value?.title || item.published?.title;
    if (!label) return null;
    return <section className="editor-block" key={item.id}>
      <div className="editor-block-tools">
        <span className={`editor-state${item.draft ? ' editor-state-draft' : ''}`}>
          {item.draft ? (value ? item.draft.status : 'Removal in review') : 'Published'}
        </span>
        {canEdit && !editing && <div className="admin-actions">
          {value && <button type="button" aria-label={`Edit ${label}`} onClick={() => startEdit(item)}>Edit</button>}
          {item.draft && <button type="button" aria-label={`Preview change to ${label}`}
            onClick={() => startEdit(item, true)}>{canPublish ? 'Preview & review' : 'Preview change'}</button>}
          {item.draft && !value && <button type="button" onClick={() => save(item, { ...item, draft: null }, 'Removal request canceled.')}>Cancel removal</button>}
          {value && <button type="button" aria-label={`Remove ${label}`} onClick={() => setConfirmation({ item, action: 'remove' })}>Remove</button>}
          {item.kind === 'story' && item.published && <button type="button" onClick={() => setConfirmation({ item, action: 'withdraw' })}>Withdraw story</button>}
        </div>}
      </div>
      {value && <SectionPreview item={item} value={value} onNavigate={navigate}
        onWithdrawPhoto={canEdit && !editing ? (photo) => setConfirmation({ item, photo, action: 'withdraw' }) : null} />}
      {item.draft && item.published?.images.some((photo) => !value?.images.some(({ id }) => id === photo.id)) && <details className="editor-live-photos">
        <summary>Published photos ({item.published.images.length})</summary>
        {item.published.images.map((photo) => <div className="editor-live-photo" key={photo.id}>
          <img src={photo.src} alt={photo.alt} loading="lazy" />
          <span>{photo.alt}</span>
          {canEdit && !editing && <button type="button" onClick={() => setConfirmation({ item, photo, action: 'withdraw' })}>Withdraw published photo</button>}
        </div>)}
      </details>}
    </section>;
  }

  const displayPage = view === 'preview' && linkedPage ? linkedPage : page;
  const previewItems = displayPage !== page ? entries.filter((item) => item.page === displayPage)
    : editing && !pageEntries.some(({ id }) => id === editing.item.id) ? [...pageEntries, editing.item] : pageEntries;
  return <div className="site-editor">
    <div className="admin-section-heading admin-heading-with-action">
      <div><h2>Website Content</h2><p>Use sample content only. Changes stay in this browser’s preview.</p></div>
    </div>
    <div className="editor-toolbar">
      <nav className="editor-nav" aria-label="Website pages">
        {Object.entries(websitePages).map(([id, label]) => {
          const count = entries.filter((item) => item.page === id && item.draft?.status === 'In review').length;
          return <button type="button" key={id} aria-pressed={page === id} disabled={Boolean(editing)} onClick={() => navigate(id)}>
            {label}{count ? <span> · {count} in review</span> : null}
          </button>;
        })}
      </nav>
      {reviewCount > 0 && <p>{reviewCount} {reviewCount === 1 ? 'change' : 'changes'} awaiting review</p>}
    </div>
    <div className="editor-viewbar">
      <h3>{websitePages[page]}</h3>
      {!editing && <div className="admin-actions">
        <button type="button" aria-pressed={view === 'edit'} onClick={() => { setView('edit'); setConfirmation(null); }}>Edit page</button>
        <button type="button" aria-pressed={view === 'published'} onClick={() => { setView('published'); setConfirmation(null); }}>View published sample</button>
        {canEdit && view === 'edit' && <button type="button" onClick={() => add(page === 'businesses' ? 'profile' : 'section')}>{page === 'businesses' ? 'Add business profile' : 'Add section'}</button>}
        {canEdit && view === 'edit' && page === 'home' && <button className="admin-primary" type="button" onClick={() => add('story')}>Add post</button>}
      </div>}
    </div>
    {message && <p className="admin-feedback" role="status">{message}</p>}
    {confirmation && <div className="editor-confirm admin-panel" role="region" aria-label="Confirm content change" tabIndex={-1} ref={confirmationPanel}>
      <p>{confirmation.action === 'withdraw'
        ? 'Withdraw this item now? It will come off the published sample immediately.'
        : confirmation.item.published ? 'Request removal of this section from the published sample?' : 'Discard this unpublished draft?'}</p>
      <div className="admin-actions">
        <button className="admin-danger" type="button" onClick={confirmAction}>
          {confirmation.action === 'withdraw' ? 'Confirm withdrawal' : confirmation.item.published ? 'Request removal' : 'Discard draft'}
        </button>
        <button type="button" onClick={() => setConfirmation(null)}>Cancel</button>
      </div>
    </div>}
    {editing && view === 'edit' && <WebsiteContentForm item={editing.item} value={editing.value}
      onChange={(value) => setEditing((current) => ({ ...current, value }))} onClose={cancel}
      onPreview={() => { setView('preview'); setLinkedPage(null); setMessage(''); }} onSave={saveDraft} />}
    {view === 'preview' && <div className="editor-preview-bar admin-panel">
      <div><strong>Preview changes</strong><p>{linkedPage
        ? `Viewing the linked ${websitePages[linkedPage]} page in the sample.`
        : editing.value ? 'This is how the selected change would look to visitors.' : 'This preview shows the page with the selected content removed.'}</p></div>
      <div className="admin-actions">
        {linkedPage && <button type="button" onClick={() => setLinkedPage(null)}>Back to changes</button>}
        {!linkedPage && editing.value && <button type="button" onClick={() => { setView('edit'); setMessage(''); }}>Back to editing</button>}
        {!linkedPage && canPublish && <button className="admin-primary" type="button" onClick={publish}>Publish to sample site</button>}
        {!linkedPage && canEdit && !canPublish && editing.value && <button className="admin-primary" type="button" onClick={() => saveDraft('In review')}>Submit for review</button>}
        <button type="button" onClick={cancel}>Close preview</button>
      </div>
    </div>}
    <div className={`editor-page${view === 'edit' ? '' : ' editor-page-preview'}`} aria-label={`${websitePages[displayPage]} ${view === 'edit' ? 'content' : 'preview'}`}>
      {previewItems.filter(({ kind }) => kind !== 'story').map(renderItem)}
      {previewItems.some(({ kind }) => kind === 'story') && <div className="editor-stories">
        {previewItems.filter(({ kind }) => kind === 'story').map(renderItem)}
      </div>}
      {view === 'published' && !pageEntries.some(({ published }) => published) && <p className="editor-no-content">This page has no published content.</p>}
    </div>
    {view === 'edit' && pageEntries.some(({ history }) => history?.length) && <details className="admin-panel editor-history">
      <summary>Publishing history</summary>
      <ul>{pageEntries.flatMap((item) => (item.history ?? []).map((record, index) => <li key={`${item.id}-${index}`}>
        <strong>{record.action}</strong> · {record.previous?.title ?? item.published?.title ?? 'Content item'} · {new Date(record.at).toLocaleString()}
        {record.previous?.body && <p>{record.previous.body}</p>}
        {record.permissions?.map((permission) => <p key={permission.id}>{permission.giver} · {permission.date}</p>)}
      </li>))}</ul>
    </details>}
  </div>;
}
