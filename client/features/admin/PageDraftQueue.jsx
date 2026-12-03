import React, { useState } from 'react';
import { businessProfileNames, homeIntroBody, homeIntroBodyId, publicContent } from '../public/publicContent.js';
import { legacyPageDraftId } from '../../../server/lib/website-drafts.js';

const fields = new Map(Object.values(publicContent).flatMap((page) =>
  Object.values(page).flat().map((field) => [field.id, field])));

function DraftValue({ field, value }) {
  if (field?.kind === 'photo') return value
    ? <img src={value} alt="" />
    : <span>Default image</span>;
  return <span>{value || 'Empty'}</span>;
}

export function PageDraftQueue({ drafts, currentChanges, pageChoices, groupNames, busy, shared, onReview }) {
  const [selection, setSelection] = useState([]);
  const [previewId, setPreviewId] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const selected = drafts.filter(({ id }) => selection.includes(id));
  const draft = drafts.find(({ id }) => id === previewId);

  function changeSelection(ids) {
    setSelection(ids);
    setConfirmation(null);
  }

  async function review() {
    const accepted = await onReview(selected, confirmation === 'approve');
    if (accepted) changeSelection([]);
    else setConfirmation(null);
  }

  const previewUrl = draft && '/admin/content-preview?page=' + draft.page
    + (draft.page === 'businesses' && Object.hasOwn(businessProfileNames, draft.section) ? '&profile=' + draft.section : '')
    + (shared ? '&shared=1' : '') + '&pageDraft=' + encodeURIComponent(draft.id);

  return <section className="admin-panel" aria-label="Page drafts">
    <h3>Page drafts</h3>
    {!drafts.length ? <p>No page drafts are waiting for review.</p> : <>
      <div className="editor-draft-actions">
        <label className="editor-check"><input type="checkbox" checked={selected.length === drafts.length} disabled={busy}
          onChange={(event) => changeSelection(event.target.checked ? drafts.map(({ id }) => id) : [])} /> Select all drafts</label>
        <button type="button" className="admin-primary" disabled={!selected.length || busy || Boolean(confirmation)}
          onClick={() => setConfirmation('approve')}>Approve selected{selected.length > 0 ? ' (' + selected.length + ')' : ''}</button>
        <button type="button" disabled={!selected.length || busy || Boolean(confirmation)}
          onClick={() => setConfirmation('discard')}>Discard selected</button>
      </div>
      <ul className="editor-draft-list">
        {drafts.map(({ id, name, page, section, changes }) => <li key={id}>
          <input type="checkbox" checked={selection.includes(id)} aria-label={'Select ' + name} disabled={busy}
            onChange={(event) => changeSelection(event.target.checked ? [...selection, id] : selection.filter((item) => item !== id))} />
          <div className="editor-draft-row-content">
            <div className="editor-draft-row-heading">
              <button type="button" aria-label={'Preview page for ' + name} aria-expanded={previewId === id}
                onClick={() => setPreviewId(previewId === id ? null : id)}>{previewId === id ? 'Hide preview' : 'Preview page'}</button>
              <h4>{name}</h4>
            </div>
            <p>{id === legacyPageDraftId ? 'Existing edits' : pageChoices[page]?.label + ' · ' + (groupNames[section] ?? section)} · {Object.keys(changes).length} {Object.keys(changes).length === 1 ? 'change' : 'changes'}</p>
            <details className="editor-draft-details">
              <summary>Details</summary>
              <h5>Changes</h5>
              <dl className="editor-draft-changes">
                {Object.entries(changes).map(([fieldId, { value }]) => {
                  const field = fields.get(fieldId);
                  const previous = fieldId === homeIntroBodyId ? homeIntroBody(currentChanges) : currentChanges[fieldId] ?? field?.value;
                  return <div key={fieldId}>
                    <dt>{field?.label ?? fieldId}</dt>
                    <dd><strong>Published</strong><DraftValue field={field} value={previous} /></dd>
                    <dd><strong>Draft</strong><DraftValue field={field} value={value} /></dd>
                  </div>;
                })}
              </dl>
            </details>
            {previewId === id && <iframe className="content-page-preview" title={name + ' preview'} src={previewUrl} />}
          </div>
        </li>)}
      </ul>
      {confirmation && <section className="admin-feedback" aria-label="Confirm draft review">
        <p>{confirmation === 'approve'
          ? (shared ? 'Publish the selected drafts to the public site?' : 'Apply the selected drafts to this browser’s preview?')
          : 'Discard the selected drafts?'}</p>
        <div className="admin-actions">
          <button type="button" className="admin-primary" disabled={busy} onClick={review}>
            {confirmation === 'approve' ? 'Confirm approval' : 'Confirm discard'}
          </button>
          <button type="button" disabled={busy} onClick={() => setConfirmation(null)}>Cancel</button>
        </div>
      </section>}
    </>}
  </section>;
}
