import React, { useEffect, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';
import { BUSINESS_STAGES, SEEDED_BUSINESSES } from '../../../server/lib/public-catalog-seed.js';
import { APPROVED_SLOT_PHOTO_OPTIONS, FOCAL_POINT_OPTIONS } from '../../../server/lib/website-fields.js';
import { slugify } from '../../../server/lib/admin-catalog-stores.js';

const PILLAR_CHOICES = ['Job creation', 'Clean water & shelter', 'Education'];

const EMPTY_DRAFT = {
  id: null,
  name: '',
  slug: '',
  status: 'planning',
  pillar: 'Job creation',
  summary: '',
  howItWorks: '',
  locationDescription: 'Honiara, Solomon Islands',
  startDate: '',
  employeesCount: '',
  employeesAsOf: '',
  selfSustainingProgress: '',
  photoUrl: '',
  photoAlt: '',
  photoCaption: '',
  photoFocal: 'center 45%',
};

function businessToDraft(item) {
  const firstPhoto = item.photos?.[0];
  return {
    id: item.id ?? null,
    name: item.name || '',
    slug: item.slug || '',
    status: item.status || 'planning',
    pillar: item.pillar || 'Job creation',
    summary: item.summary || '',
    howItWorks: item.howItWorks || '',
    locationDescription: item.locationDescription || 'Honiara, Solomon Islands',
    startDate: item.startDate || '',
    employeesCount: item.employeesCount === null || item.employeesCount === undefined ? '' : String(item.employeesCount),
    employeesAsOf: item.employeesAsOf || '',
    selfSustainingProgress: item.selfSustainingProgress || '',
    photoUrl: firstPhoto?.url || '',
    photoAlt: firstPhoto?.alt || '',
    photoCaption: firstPhoto?.caption || '',
    photoFocal: firstPhoto?.focal || 'center 45%',
  };
}

export function BusinessesAdmin({ role, csrfToken, preview = false }) {
  const canEdit = role === 'admin' || role === 'editor';
  const [items, setItems] = useState(() => (preview
    ? SEEDED_BUSINESSES.map((b, idx) => ({ id: idx + 1, ...b, displayOrder: (idx + 1) * 10, archivedAt: null }))
    : []));
  const [loading, setLoading] = useState(!preview);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState(null);
  const [localPreview, setLocalPreview] = useState(preview);

  async function load() {
    if (preview) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/businesses', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setItems(Array.isArray(data.businesses) ? data.businesses : []);
      setLocalPreview(false);
    } catch {
      setLocalPreview(true);
      setItems(SEEDED_BUSINESSES.map((b, idx) => ({ id: idx + 1, ...b, displayOrder: (idx + 1) * 10, archivedAt: null })));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [preview]);

  async function saveDraft(event) {
    event.preventDefault();
    if (!canEdit || busy || !draft) return;
    setBusy(true);
    setNotice('');
    const payload = {
      name: draft.name.trim(),
      slug: draft.slug.trim() || slugify(draft.name),
      status: draft.status,
      pillar: draft.pillar,
      summary: draft.summary.trim(),
      howItWorks: draft.howItWorks.trim() || draft.summary.trim(),
      locationDescription: draft.locationDescription.trim() || 'Honiara, Solomon Islands',
      startDate: draft.startDate.trim() || null,
      employeesCount: draft.employeesCount.trim() === '' ? null : Number(draft.employeesCount),
      employeesAsOf: draft.employeesAsOf.trim() || null,
      selfSustainingProgress: draft.selfSustainingProgress.trim() || null,
      photos: draft.photoUrl
        ? [{ url: draft.photoUrl, alt: draft.photoAlt.trim(), caption: draft.photoCaption.trim(), focal: draft.photoFocal }]
        : [],
    };
    try {
      if (localPreview) {
        if (!payload.name || !payload.summary) {
          setNotice('Enter both a business name and summary.');
          return;
        }
        if (draft.id) {
          setItems((prev) => prev.map((it) => (it.id === draft.id ? { ...it, ...payload } : it)));
        } else {
          setItems((prev) => [...prev, { id: Date.now(), ...payload, approved: false, publishedAt: null, archivedAt: null, displayOrder: (prev.length + 1) * 10 }]);
        }
        setDraft(null);
        setNotice('Saved in local preview mode.');
        return;
      }
      const url = draft.id ? `/api/admin/businesses/${draft.id}` : '/api/admin/businesses';
      const method = draft.id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.message || 'Could not save business profile. Check all fields and try again.');
        return;
      }
      setDraft(null);
      setNotice(draft.id ? 'Business profile updated.' : 'Business profile created as a draft.');
      await load();
    } catch {
      setNotice('Network error while saving business profile.');
    } finally {
      setBusy(false);
    }
  }

  async function runAction(id, action, body = undefined) {
    if (!canEdit || busy) return;
    setBusy(true);
    setNotice('');
    try {
      if (localPreview) {
        setItems((prev) => {
          const copy = prev.slice();
          const idx = copy.findIndex((x) => x.id === id);
          if (idx === -1) return prev;
          if (action === 'publish') copy[idx] = { ...copy[idx], approved: true, publishedAt: new Date().toISOString() };
          if (action === 'unpublish') copy[idx] = { ...copy[idx], approved: false, publishedAt: null };
          if (action === 'archive') copy[idx] = { ...copy[idx], archivedAt: new Date().toISOString(), approved: false, publishedAt: null };
          if (action === 'restore') copy[idx] = { ...copy[idx], archivedAt: null };
          if (action === 'reorder') {
            const target = body?.direction === 'up' ? idx - 1 : idx + 1;
            if (target >= 0 && target < copy.length) [copy[idx], copy[target]] = [copy[target], copy[idx]];
          }
          return copy;
        });
        setNotice(`Updated in local preview (${action}).`);
        return;
      }
      const res = await fetch(`/api/admin/businesses/${id}/${action}`, {
        method: 'POST',
        headers: staffJsonHeaders(csrfToken),
        body: body ? JSON.stringify(body) : '{}',
      });
      if (!res.ok) {
        setNotice('Action could not be completed. Check your access and try again.');
        return;
      }
      await load();
      setNotice(`Business ${action} completed.`);
    } catch {
      setNotice('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const stageLabel = (code) => BUSINESS_STAGES[code]?.label || code;

  return (
    <section className="admin-panel" aria-labelledby="admin-businesses-heading">
      <div className="admin-panel-heading">
        <div>
          <h2 id="admin-businesses-heading">Businesses</h2>
          <p>Create, edit, reorder, publish, and archive business cards and profile pages shown on /businesses.</p>
        </div>
        {canEdit && !draft && (
          <button type="button" className="admin-primary" onClick={() => { setDraft({ ...EMPTY_DRAFT }); setNotice(''); }}>
            New business profile
          </button>
        )}
      </div>

      {localPreview && (
        <p className="admin-feedback" role="status">
          Preview mode: changes stay in this browser tab until connected to the staff database.
        </p>
      )}
      {!canEdit && <p className="admin-feedback">Viewers have read-only access to business profiles.</p>}
      {notice && <p className="admin-feedback" role="status">{notice}</p>}

      {draft && (
        <div className="admin-two-column">
          <form className="admin-form" onSubmit={saveDraft}>
            <h3>{draft.id ? 'Edit business profile' : 'Create business profile'}</h3>
            <label>
              Business name (required)
              <input
                value={draft.name}
                required
                maxLength={150}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value, slug: d.id ? d.slug : slugify(e.target.value) }))}
              />
            </label>
            <label>
              URL slug
              <input
                value={draft.slug}
                required
                maxLength={80}
                onChange={(e) => setDraft((d) => ({ ...d, slug: e.target.value }))}
              />
            </label>
            <label>
              Stage / status
              <select value={draft.status} onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}>
                {Object.entries(BUSINESS_STAGES).map(([code, meta]) => (
                  <option key={code} value={code}>{meta.label}</option>
                ))}
              </select>
            </label>
            <label>
              Pillar
              <select value={draft.pillar} onChange={(e) => setDraft((d) => ({ ...d, pillar: e.target.value }))}>
                {PILLAR_CHOICES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
            <label>
              Summary (required — shown on card)
              <textarea rows={3} required maxLength={600} value={draft.summary} onChange={(e) => setDraft((d) => ({ ...d, summary: e.target.value }))} />
            </label>
            <label>
              How it works (profile page)
              <textarea rows={4} maxLength={2000} value={draft.howItWorks} onChange={(e) => setDraft((d) => ({ ...d, howItWorks: e.target.value }))} />
            </label>
            <label>
              Location (words only — never street addresses)
              <input maxLength={240} value={draft.locationDescription} onChange={(e) => setDraft((d) => ({ ...d, locationDescription: e.target.value }))} />
            </label>
            <label>
              Start date (optional — leave blank if unconfirmed)
              <input type="date" value={draft.startDate} onChange={(e) => setDraft((d) => ({ ...d, startDate: e.target.value }))} />
            </label>
            <label>
              Employees count (optional — leave blank if unconfirmed)
              <input type="number" min="0" step="1" value={draft.employeesCount} onChange={(e) => setDraft((d) => ({ ...d, employeesCount: e.target.value }))} />
            </label>
            <label>
              Employees as-of date (optional)
              <input type="date" value={draft.employeesAsOf} onChange={(e) => setDraft((d) => ({ ...d, employeesAsOf: e.target.value }))} />
            </label>
            <label>
              Self-sustaining progress note (optional, stage-based)
              <textarea rows={2} maxLength={600} value={draft.selfSustainingProgress} onChange={(e) => setDraft((d) => ({ ...d, selfSustainingProgress: e.target.value }))} />
            </label>
            <label>
              Photo (approved library)
              <select value={draft.photoUrl} onChange={(e) => setDraft((d) => ({ ...d, photoUrl: e.target.value }))}>
                <option value="">No photo</option>
                {APPROVED_SLOT_PHOTO_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
              </select>
            </label>
            {draft.photoUrl && (
              <>
                <label>
                  Photo alt text (required when photo is selected)
                  <input required maxLength={300} value={draft.photoAlt} onChange={(e) => setDraft((d) => ({ ...d, photoAlt: e.target.value }))} />
                </label>
                <label>
                  Photo focal point
                  <select value={draft.photoFocal} onChange={(e) => setDraft((d) => ({ ...d, photoFocal: e.target.value }))}>
                    {FOCAL_POINT_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  </select>
                </label>
              </>
            )}
            <div className="admin-actions">
              <button type="submit" className="admin-primary" disabled={busy}>Save business</button>
              <button type="button" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
            </div>
          </form>

          <aside className="admin-panel" aria-label="Business live preview">
            <h3>Card &amp; profile preview</h3>
            <div style={{ border: '1px solid #d9d2be', borderTop: '3px solid #2e7d4f', borderRadius: 12, padding: '1rem', background: '#fffef9' }}>
              <span style={{ display: 'inline-block', padding: '0.2rem 0.65rem', borderRadius: 999, background: '#e3efe8', color: '#1b4d32', fontSize: '0.75rem', fontWeight: 700 }}>
                {stageLabel(draft.status)}
              </span>
              <h4 style={{ margin: '0.5rem 0 0.35rem' }}>{draft.name || 'Untitled business'}</h4>
              <p style={{ margin: '0 0 0.5rem' }}>{draft.summary || 'Add a plain summary to preview the card.'}</p>
              <p style={{ margin: 0, fontSize: '0.85rem', color: '#5b6575' }}>
                {draft.locationDescription || 'Honiara, Solomon Islands'}
                {draft.employeesCount !== '' ? ` · ${draft.employeesCount} employees` : ''}
                {draft.startDate ? ` · Started ${draft.startDate}` : ''}
              </p>
            </div>
            {draft.howItWorks && (
              <div style={{ marginTop: '1rem' }}>
                <h4>How it works</h4>
                <p>{draft.howItWorks}</p>
              </div>
            )}
          </aside>
        </div>
      )}

      {loading ? (
        <p role="status">Loading business profiles…</p>
      ) : (
        <div className="admin-rows">
          {items.map((item, idx) => (
            <div className="content-post-row" key={item.id ?? item.slug}>
              <div>
                <strong>{item.name}</strong>{' '}
                <span className="admin-badge">{stageLabel(item.status)}</span>{' '}
                <span className="admin-badge">
                  {item.archivedAt ? 'Archived' : item.approved && item.publishedAt ? 'Published' : 'Draft'}
                </span>
                <p>{item.summary}</p>
                <small>/businesses/{item.slug} · {item.locationDescription}</small>
              </div>
              {canEdit && (
                <div className="admin-actions">
                  <button type="button" disabled={busy} onClick={() => setDraft(businessToDraft(item))}>Edit</button>
                  {!item.archivedAt && (
                    <>
                      <button type="button" disabled={busy || idx === 0} onClick={() => runAction(item.id, 'reorder', { direction: 'up' })}>Move up</button>
                      <button type="button" disabled={busy || idx === items.length - 1} onClick={() => runAction(item.id, 'reorder', { direction: 'down' })}>Move down</button>
                      {item.approved && item.publishedAt ? (
                        <button type="button" disabled={busy} onClick={() => runAction(item.id, 'unpublish')}>Unpublish</button>
                      ) : (
                        <button type="button" className="admin-primary" disabled={busy} onClick={() => runAction(item.id, 'publish')}>Publish</button>
                      )}
                      <button type="button" className="admin-danger" disabled={busy} onClick={() => runAction(item.id, 'archive')}>Archive</button>
                    </>
                  )}
                  {item.archivedAt && (
                    <button type="button" disabled={busy} onClick={() => runAction(item.id, 'restore')}>Restore</button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
