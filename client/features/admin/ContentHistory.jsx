import React, { useState } from 'react';
import { contentVersions, versionLimit } from './contentPreviewStore.js';
import { staffDateTime as dates } from './staffDates.js';

export function ContentHistory({ saved, versions, previewUrl, pageLabel, canEdit, busy, onRestore }) {
  const [viewing, setViewing] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [current, ...previous] = versions?.map(({ id, at, restoredFrom }) => ({
    id, at, label: restoredFrom ? `Restored version ${restoredFrom}` : `Page version ${id}`,
  })) ?? contentVersions(saved);
  const selected = previous.find(({ id }) => id === viewing);
  const target = previous.find(({ id }) => id === confirming?.id);

  return <section className="admin-panel content-history" aria-labelledby="content-history-title">
    <h3 id="content-history-title">Version history</h3>
    {versions ? <p>Latest published page versions. Times are shown in Solomon Islands time. Restoring replaces the public page content and records another version.</p> : <>
      <p>Saved page edits and homepage posts appear here. Restoring replaces the whole website preview and keeps the current version in history.</p>
      <p>Up to {versionLimit} versions are kept in this browser, depending on storage space. Versions omit content whose consent was withdrawn.</p>
    </>}
    <ol className="content-versions">
      {[current, ...previous].map(({ id, label, scope, detail, role, at }) => <li key={id}>
        <div>
          <strong>{label}</strong>
          {id === current.id && <span className="admin-pill">Current version</span>}
          <p>{[at ? dates.format(new Date(at)) : 'Before history was turned on', scope,
            role === 'admin' ? 'Admin preview' : role === 'editor' ? 'Staff editor preview' :
              role === 'owner' ? 'Account owner' : null].filter(Boolean).join(' · ')}</p>
          {detail && <p>{detail}</p>}
        </div>
        {id !== current.id && <div className="admin-actions">
          <button type="button" aria-pressed={viewing === id} onClick={() => setViewing(viewing === id ? null : id)}>Preview version</button>
          {canEdit && <button type="button" disabled={busy}
            onClick={() => setConfirming({ id, currentId: current.id })}>Restore version</button>}
        </div>}
      </li>)}
    </ol>
    {!previous.length && <p>Save a change to start building version history.</p>}
    {target && <section className="admin-feedback" aria-label="Confirm version restore">
      <p><strong>Restore this version?</strong> {versions ? 'This updates the public pages immediately.' : 'This replaces all saved pages and homepage posts in this browser’s preview.'}</p>
      <p>{target.label}{target.at ? ' · ' + dates.format(new Date(target.at)) : ''}</p>
      <div className="admin-actions">
        <button type="button" className="admin-primary" disabled={busy} onClick={async () => {
          const restored = await onRestore(target.id, confirming.currentId);
          setConfirming(null);
          if (restored) setViewing(null);
        }}>Confirm restore</button>
        <button type="button" disabled={busy} onClick={() => setConfirming(null)}>Cancel</button>
      </div>
    </section>}
    {selected && <section aria-label="Earlier version preview">
      <h4>{pageLabel} in the selected version</h4>
      <iframe className="content-page-preview" title={pageLabel + ' earlier version'}
        src={previewUrl + '&version=' + encodeURIComponent(selected.id)} />
    </section>}
  </section>;
}
