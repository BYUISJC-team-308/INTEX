import React, { useState } from 'react';

export function DraftReviewQueue({ title, empty, drafts, busy, shared, onReview, previewLabel }) {
  const [selection, setSelection] = useState([]);
  const [previewId, setPreviewId] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const selected = drafts.filter(({ id }) => selection.includes(id));

  function changeSelection(ids) {
    setSelection(ids);
    setConfirmation(null);
  }

  async function review() {
    const accepted = await onReview(selected, confirmation === 'approve');
    if (accepted) changeSelection([]);
    else setConfirmation(null);
  }

  return <section className="admin-panel" aria-label={title}>
    <h3>{title}</h3>
    {!drafts.length ? <p>{empty}</p> : <>
      <div className="editor-draft-actions">
        <label className="editor-check"><input type="checkbox" checked={selected.length === drafts.length} disabled={busy}
          onChange={(event) => changeSelection(event.target.checked ? drafts.map(({ id }) => id) : [])} /> Select all drafts</label>
        <button type="button" className="admin-primary" disabled={!selected.length || busy || Boolean(confirmation)}
          onClick={() => setConfirmation('approve')}>Approve selected{selected.length ? ' (' + selected.length + ')' : ''}</button>
        <button type="button" disabled={!selected.length || busy || Boolean(confirmation)}
          onClick={() => setConfirmation('discard')}>Discard selected</button>
      </div>
      <ul className="editor-draft-list">
        {drafts.map(({ id, name, summary, details, previewUrl }) => <li key={id}>
          <input type="checkbox" checked={selection.includes(id)} aria-label={'Select ' + name} disabled={busy}
            onChange={(event) => changeSelection(event.target.checked ? [...selection, id] : selection.filter((item) => item !== id))} />
          <DraftRow name={name} summary={summary} details={details} previewUrl={previewUrl}
            previewLabel={previewLabel} previewing={previewId === id}
            onPreview={() => setPreviewId(previewId === id ? null : id)} />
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

function DraftRow({ name, summary, details, previewUrl, previewLabel, previewing, onPreview }) {
  const [expanded, setExpanded] = useState(false);
  const action = previewing ? 'Hide preview' : previewLabel;
  return <div className="editor-draft-row-content">
    <div className="editor-draft-row-heading">
      <button type="button" aria-label={action + ' for ' + name} aria-expanded={previewing} onClick={onPreview}>{action}</button>
      <h4>{name}</h4>
    </div>
    <p>{summary}</p>
    <div className="editor-draft-details">
      <button type="button" aria-expanded={expanded} aria-label={'Details for ' + name}
        onClick={() => setExpanded(!expanded)}>Details</button>
      {expanded && details}
    </div>
    {previewing && <iframe className="content-page-preview" title={name + ' preview'} src={previewUrl} />}
  </div>;
}

export function DraftChanges({ children }) {
  return <>
    <h5>Changes</h5>
    <dl className="editor-draft-changes">{children}</dl>
  </>;
}
