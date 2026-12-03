import React, { useEffect, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';
import { PHOTO_LIBRARY, PHOTO_BY_SRC } from '../../../server/lib/photo-library.js';
import { FOCAL_POINT_OPTIONS } from '../../../server/lib/website-fields.js';
import {
  SAMPLE_UPDATES,
  UPDATE_PILLARS,
  buildAutoExcerpt,
  slugifyUpdateTitle,
  updatePublishIssue,
} from '../../../server/lib/website-updates.js';
import { SafeUpdateBody } from '../public/UpdatesPages.jsx';

const EMPTY_UPDATE = {
  id: null,
  title: '',
  slug: '',
  excerpt: '',
  body: '',
  pillar: '',
  coverImageUrl: '',
  coverImageAlt: '',
  coverImageCaption: '',
  coverImageFocal: 'center 45%',
  coverImageConsentStatus: 'not_required',
  status: 'draft',
  isSample: false,
};

export function UpdatesAdmin({ role, csrfToken, preview = false }) {
  const canEdit = role === 'admin' || role === 'editor';
  const isAdmin = role === 'admin';
  const [items, setItems] = useState(() => (preview ? structuredClone(SAMPLE_UPDATES) : []));
  const [loading, setLoading] = useState(!preview);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState(null);
  const [previewWithImage, setPreviewWithImage] = useState(true);
  const [versions, setVersions] = useState([]);
  const [localPreview, setLocalPreview] = useState(preview);

  async function load() {
    if (preview) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/updates', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setItems(Array.isArray(data.updates) ? data.updates : []);
      setLocalPreview(false);
    } catch {
      setLocalPreview(true);
      setItems(structuredClone(SAMPLE_UPDATES));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [preview]);

  async function openEditor(item) {
    setNotice('');
    setVersions([]);
    if (!item) {
      setDraft({ ...EMPTY_UPDATE });
      return;
    }
    setDraft({
      id: item.id,
      title: item.title || '',
      slug: item.slug || '',
      excerpt: item.excerpt || '',
      body: item.body || '',
      pillar: item.pillar || '',
      coverImageUrl: item.coverImageUrl || '',
      coverImageAlt: item.coverImageAlt || '',
      coverImageCaption: item.coverImageCaption || '',
      coverImageFocal: item.coverImageFocal || 'center 45%',
      coverImageConsentStatus: item.coverImageConsentStatus || 'not_required',
      status: item.status || 'draft',
      isSample: Boolean(item.isSample),
    });
    if (!localPreview && item.id) {
      try {
        const res = await fetch(`/api/admin/updates/${item.id}/versions`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setVersions(Array.isArray(data.versions) ? data.versions : []);
        }
      } catch { /* ignore */ }
    } else if (Array.isArray(item.versions)) {
      setVersions(item.versions);
    }
  }

  function handlePhotoPick(url) {
    if (!url) {
      setDraft((d) => ({
        ...d,
        coverImageUrl: '',
        coverImageAlt: '',
        coverImageCaption: '',
        coverImageConsentStatus: 'not_required',
      }));
      return;
    }
    const photo = PHOTO_BY_SRC.get(url);
    setDraft((d) => ({
      ...d,
      coverImageUrl: url,
      coverImageAlt: d.coverImageAlt || photo?.defaultAlt || '',
      coverImageFocal: photo?.defaultFocal || 'center 45%',
      coverImageConsentStatus: photo?.consentStatus || 'pending',
    }));
  }

  async function saveDraft(event) {
    event.preventDefault();
    if (!canEdit || busy || !draft) return;
    setBusy(true);
    setNotice('');
    const payload = {
      title: draft.title.trim(),
      slug: draft.slug.trim() || slugifyUpdateTitle(draft.title),
      excerpt: draft.excerpt.trim(),
      body: draft.body,
      pillar: draft.pillar || null,
      coverImageUrl: draft.coverImageUrl || null,
      coverImageAlt: draft.coverImageUrl ? draft.coverImageAlt.trim() : null,
      coverImageCaption: draft.coverImageUrl ? draft.coverImageCaption.trim() : null,
      coverImageFocal: draft.coverImageFocal || 'center 50%',
      coverImageConsentStatus: draft.coverImageUrl ? draft.coverImageConsentStatus : 'not_required',
    };
    try {
      if (localPreview) {
        const saved = { ...draft, ...payload, excerpt: buildAutoExcerpt(payload.body, payload.excerpt), id: draft.id || Date.now() };
        setItems((prev) => (draft.id ? prev.map((it) => (it.id === draft.id ? saved : it)) : [saved, ...prev]));
        setDraft(saved);
        setNotice('Draft saved in local preview.');
        return;
      }
      const url = draft.id ? `/api/admin/updates/${draft.id}` : '/api/admin/updates';
      const method = draft.id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.message || 'Could not save update. Check your fields and try again.');
        return;
      }
      setNotice('Update draft saved.');
      await load();
      if (data.update) await openEditor(data.update);
    } catch {
      setNotice('Network error while saving update.');
    } finally {
      setBusy(false);
    }
  }

  async function transition(id, action) {
    if (!canEdit || busy) return;
    setBusy(true);
    setNotice('');
    try {
      if (localPreview) {
        if (action === 'publish') {
          const target = items.find((i) => i.id === id);
          const issue = updatePublishIssue(target);
          if (issue) { setNotice(issue); return; }
        }
        const nextStatus = action === 'publish' ? 'published' : action === 'withdraw' ? 'withdrawn' : 'draft';
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status: nextStatus, publishedAt: nextStatus === 'published' ? (it.publishedAt || new Date().toISOString()) : it.publishedAt } : it)));
        if (draft?.id === id) setDraft((d) => ({ ...d, status: nextStatus }));
        setNotice(`Update ${action}ed in local preview.`);
        return;
      }
      const res = await fetch(`/api/admin/updates/${id}/${action}`, {
        method: 'POST',
        headers: staffJsonHeaders(csrfToken),
        body: '{}',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.message || 'Action blocked. Check photo consent and alt text.');
        return;
      }
      setNotice(`Update ${action} completed.`);
      await load();
      if (draft?.id === id && data.update) await openEditor(data.update);
    } catch {
      setNotice('Could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function removeAllSamples() {
    if (!isAdmin || busy) return;
    if (!window.confirm('Remove all sample updates from the public site and admin list?')) return;
    setBusy(true);
    setNotice('');
    try {
      if (localPreview) {
        setItems((prev) => prev.filter((it) => !it.isSample));
        setNotice('Removed sample updates in local preview.');
        return;
      }
      const res = await fetch('/api/admin/updates/remove-samples', {
        method: 'POST',
        headers: staffJsonHeaders(csrfToken),
        body: '{}',
      });
      if (!res.ok) {
        setNotice('Only an admin can remove sample posts.');
        return;
      }
      const data = await res.json();
      setNotice(`Removed ${data.removed ?? 0} sample update(s).`);
      setDraft(null);
      await load();
    } catch {
      setNotice('Could not remove sample updates.');
    } finally {
      setBusy(false);
    }
  }

  const selectedPhoto = draft?.coverImageUrl ? PHOTO_BY_SRC.get(draft.coverImageUrl) : null;
  const sampleCount = items.filter((item) => item.isSample).length;
  const publishWarning = draft ? updatePublishIssue(draft) : '';

  return (
    <section className="admin-panel" aria-labelledby="admin-updates-heading">
      <div className="admin-panel-heading">
        <div>
          <h2 id="admin-updates-heading">Updates</h2>
          <p>Write plain program updates shown on About and /updates. Replace sample posts with real updates before launch.</p>
        </div>
        <div className="admin-actions">
          {isAdmin && sampleCount > 0 && (
            <button type="button" className="admin-danger" disabled={busy} onClick={removeAllSamples}>
              Remove all sample posts ({sampleCount})
            </button>
          )}
          {canEdit && !draft && (
            <button type="button" className="admin-primary" onClick={() => openEditor(null)}>
              New update
            </button>
          )}
        </div>
      </div>

      <p className="admin-feedback">
        <strong>Staff publishing rules:</strong> Never include beneficiary personal details without recorded consent, never publish photos of children without recorded guardian consent, and never include donation asks or fundraising language.
      </p>
      {!canEdit && <p className="admin-feedback">Viewers have read-only access to updates.</p>}
      {notice && <p className="admin-feedback" role="status">{notice}</p>}

      {draft && (
        <div className="admin-two-column">
          <form className="admin-form" onSubmit={saveDraft}>
            <h3>{draft.id ? 'Edit update' : 'New update'}</h3>
            <label>
              Title (required)
              <input
                required
                maxLength={180}
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value, slug: d.id ? d.slug : slugifyUpdateTitle(e.target.value) }))}
              />
            </label>
            <label>
              URL slug
              <input required maxLength={100} value={draft.slug} onChange={(e) => setDraft((d) => ({ ...d, slug: e.target.value }))} />
            </label>
            <label>
              Pillar (optional)
              <select value={draft.pillar} onChange={(e) => setDraft((d) => ({ ...d, pillar: e.target.value }))}>
                <option value="">None</option>
                {UPDATE_PILLARS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
            <label>
              Excerpt (optional — auto-generated from body if blank)
              <textarea rows={2} maxLength={320} value={draft.excerpt} onChange={(e) => setDraft((d) => ({ ...d, excerpt: e.target.value }))} />
            </label>
            <label>
              Body (supports paragraphs, ## subheadings, lists, **bold**, *italic*, and [links](/about); raw HTML is stripped)
              <textarea rows={9} required maxLength={12000} value={draft.body} onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))} />
            </label>
            <label>
              Cover photo (optional — from approved library)
              <select value={draft.coverImageUrl} onChange={(e) => handlePhotoPick(e.target.value)}>
                <option value="">No cover photo</option>
                {PHOTO_LIBRARY.map((photo) => (
                  <option key={photo.src} value={photo.src}>{photo.label}</option>
                ))}
              </select>
            </label>
            {selectedPhoto?.containsChildren && draft.coverImageConsentStatus !== 'confirmed' && (
              <p className="admin-feedback" role="alert">
                <strong>Guardian consent not recorded:</strong> This photo shows identifiable children and cannot be published publicly until guardian consent is recorded.
              </p>
            )}
            {draft.coverImageUrl && (
              <>
                <label>
                  Cover photo alt text (required before publishing)
                  <input maxLength={300} value={draft.coverImageAlt} onChange={(e) => setDraft((d) => ({ ...d, coverImageAlt: e.target.value }))} />
                </label>
                <label>
                  Caption (optional)
                  <input maxLength={300} value={draft.coverImageCaption} onChange={(e) => setDraft((d) => ({ ...d, coverImageCaption: e.target.value }))} />
                </label>
                <label>
                  Photo focal point
                  <select value={draft.coverImageFocal} onChange={(e) => setDraft((d) => ({ ...d, coverImageFocal: e.target.value }))}>
                    {FOCAL_POINT_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  </select>
                </label>
                <label>
                  Consent status
                  <select value={draft.coverImageConsentStatus} onChange={(e) => setDraft((d) => ({ ...d, coverImageConsentStatus: e.target.value }))}>
                    <option value="confirmed">Confirmed</option>
                    <option value="pending">Pending (blocks publishing)</option>
                    <option value="not_required">Not required (no identifiable people)</option>
                    <option value="withdrawn">Withdrawn (blocks publishing)</option>
                  </select>
                </label>
              </>
            )}

            {publishWarning && <p className="admin-feedback">{publishWarning}</p>}

            <div className="admin-actions">
              <button type="submit" className="admin-primary" disabled={busy}>Save draft</button>
              {draft.id && draft.status !== 'published' && (
                <button type="button" disabled={busy || Boolean(publishWarning)} onClick={() => transition(draft.id, 'publish')}>
                  Publish
                </button>
              )}
              {draft.id && draft.status === 'published' && (
                <>
                  <button type="button" disabled={busy} onClick={() => transition(draft.id, 'unpublish')}>Unpublish</button>
                  <button type="button" className="admin-danger" disabled={busy} onClick={() => transition(draft.id, 'withdraw')}>Withdraw</button>
                </>
              )}
              <button type="button" disabled={busy} onClick={() => setDraft(null)}>Close editor</button>
            </div>
          </form>

          <aside className="admin-panel" aria-label="Live update preview">
            <div className="admin-panel-heading">
              <h3>Live preview</h3>
              <label style={{ fontSize: '0.85rem' }}>
                <input type="checkbox" checked={previewWithImage} onChange={(e) => setPreviewWithImage(e.target.checked)} /> Show with image
              </label>
            </div>
            <article style={{ borderTop: '1px solid #d9d2be', borderBottom: '1px solid #d9d2be', padding: '1rem 0' }}>
              {draft.pillar && (
                <span style={{ display: 'inline-block', padding: '0.2rem 0.65rem', borderRadius: 999, background: '#e3efe8', color: '#1b4d32', fontSize: '0.75rem', fontWeight: 700, marginBottom: '0.4rem' }}>
                  {draft.pillar}
                </span>
              )}
              <h4 style={{ margin: '0.25rem 0 0.5rem' }}>{draft.title || 'Untitled update'}</h4>
              {previewWithImage && draft.coverImageUrl && (
                <img
                  src={draft.coverImageUrl}
                  alt={draft.coverImageAlt || ''}
                  style={{ width: '100%', aspectRatio: '16 / 10', objectFit: 'cover', objectPosition: draft.coverImageFocal, borderRadius: 10, marginBottom: '0.75rem' }}
                />
              )}
              <SafeUpdateBody body={draft.body || 'Start typing your update to preview formatted paragraphs, subheadings, and lists.'} />
            </article>
            {versions.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <h4>Version history</h4>
                <ul>
                  {versions.slice(0, 6).map((v) => (
                    <li key={v.versionId}>
                      Rev {v.revision} — {v.actionLabel} ({v.actor})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      )}

      {loading ? (
        <p role="status">Loading updates…</p>
      ) : (
        <div className="admin-rows">
          {items.map((item) => (
            <div className="content-post-row" key={item.id ?? item.slug}>
              <div>
                <strong>{item.title}</strong>{' '}
                <span className="admin-badge">{item.status}</span>{' '}
                {item.isSample && <span className="admin-badge">Sample</span>}
                {item.pillar && <span className="admin-badge">{item.pillar}</span>}
                <p>{item.excerpt || buildAutoExcerpt(item.body)}</p>
                <small>/updates/{item.slug}{item.publishedAt ? ` · ${String(item.publishedAt).slice(0, 10)}` : ''}</small>
              </div>
              {canEdit && (
                <div className="admin-actions">
                  <button type="button" disabled={busy} onClick={() => openEditor(item)}>Edit</button>
                  {item.status !== 'published' && (
                    <button type="button" className="admin-primary" disabled={busy} onClick={() => transition(item.id, 'publish')}>Publish</button>
                  )}
                  {item.status === 'published' && (
                    <button type="button" disabled={busy} onClick={() => transition(item.id, 'unpublish')}>Unpublish</button>
                  )}
                  {item.status !== 'withdrawn' && (
                    <button type="button" className="admin-danger" disabled={busy} onClick={() => transition(item.id, 'withdraw')}>Withdraw</button>
                  )}
                </div>
              )}
            </div>
          ))}
          {!items.length && <p>No updates yet. Click &ldquo;New update&rdquo; to draft one.</p>}
        </div>
      )}
    </section>
  );
}
