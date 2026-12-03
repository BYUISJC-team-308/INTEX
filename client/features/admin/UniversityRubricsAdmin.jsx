import React, { useEffect, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';
import { DEFAULT_REVIEW_RUBRIC } from '../../../server/lib/admin-catalog-stores.js';

const EMPTY_CRITERION = { name: '', description: '', maxPoints: 5, weight: 1 };

export function UniversityRubricsAdmin({ canEdit = true, csrfToken, onRubricsChanged }) {
  const [rubrics, setRubrics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState(null);
  const [localMode, setLocalMode] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/university/rubrics', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      const list = Array.isArray(data.rubrics) ? data.rubrics : [];
      setRubrics(list);
      onRubricsChanged?.(list);
      setLocalMode(false);
    } catch {
      const fallback = [structuredClone(DEFAULT_REVIEW_RUBRIC)];
      setRubrics(fallback);
      onRubricsChanged?.(fallback);
      setLocalMode(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function saveDraft(event) {
    event.preventDefault();
    if (!canEdit || busy || !draft) return;
    setBusy(true);
    setNotice('');
    try {
      if (localMode) {
        const saved = { ...draft, id: draft.id || Date.now(), archivedAt: null };
        const next = draft.id ? rubrics.map((r) => (r.id === draft.id ? saved : r)) : [...rubrics, saved];
        setRubrics(next);
        onRubricsChanged?.(next);
        setDraft(null);
        setNotice('Saved rubric in preview mode.');
        return;
      }
      const url = draft.id ? `/api/admin/university/rubrics/${draft.id}` : '/api/admin/university/rubrics';
      const method = draft.id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.message || 'Could not save rubric. Check name and criteria.');
        return;
      }
      setDraft(null);
      setNotice(draft.id ? 'Rubric updated.' : 'Rubric created.');
      await load();
    } catch {
      setNotice('Network error while saving rubric.');
    } finally {
      setBusy(false);
    }
  }

  async function runAction(id, action) {
    if (!canEdit || busy) return;
    setBusy(true);
    setNotice('');
    try {
      if (localMode) {
        if (action === 'duplicate') {
          const src = rubrics.find((r) => r.id === id);
          if (src) setRubrics((prev) => [...prev, { ...structuredClone(src), id: Date.now(), name: `${src.name} (Copy)`, isDefault: false }]);
        } else if (action === 'archive') {
          setRubrics((prev) => prev.map((r) => (r.id === id ? { ...r, archivedAt: new Date().toISOString(), isDefault: false } : r)));
        }
        return;
      }
      const res = await fetch(`/api/admin/university/rubrics/${id}/${action}`, {
        method: 'POST',
        headers: staffJsonHeaders(csrfToken),
        body: '{}',
      });
      if (!res.ok) {
        setNotice('Could not complete rubric action.');
        return;
      }
      await load();
      setNotice(`Rubric ${action}d.`);
    } catch {
      setNotice('Could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  function updateCriterion(index, patch) {
    setDraft((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c, idx) => (idx === index ? { ...c, ...patch } : c)),
    }));
  }

  return (
    <section className="admin-panel" aria-labelledby="admin-rubrics-heading">
      <div className="admin-panel-heading">
        <div>
          <h3 id="admin-rubrics-heading">Review rubrics</h3>
          <p>Create, edit, duplicate, and archive scoring rubrics to attach to open university projects.</p>
        </div>
        {canEdit && !draft && (
          <button
            type="button"
            className="admin-primary"
            onClick={() => setDraft({
              id: null,
              name: '',
              description: '',
              isDefault: false,
              criteria: [{ ...EMPTY_CRITERION }],
            })}
          >
            New rubric
          </button>
        )}
      </div>

      {notice && <p className="admin-feedback" role="status">{notice}</p>}

      {draft && (
        <form className="admin-form" onSubmit={saveDraft}>
          <h4>{draft.id ? 'Edit rubric' : 'Create rubric'}</h4>
          <label>
            Rubric name (required)
            <input required maxLength={120} value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
          </label>
          <label>
            Description (optional)
            <textarea rows={2} maxLength={600} value={draft.description || ''} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} />
          </label>
          <label className="editor-check">
            <input type="checkbox" checked={Boolean(draft.isDefault)} onChange={(e) => setDraft((d) => ({ ...d, isDefault: e.target.checked }))} />
            Set as default rubric for new projects
          </label>

          <fieldset className="editor-permissions">
            <legend>Criteria</legend>
            {draft.criteria.map((criterion, idx) => (
              <div key={idx} style={{ borderBottom: '1px solid #d9d2be', paddingBottom: '0.75rem', marginBottom: '0.75rem' }}>
                <label>
                  Criterion name
                  <input required maxLength={120} value={criterion.name} onChange={(e) => updateCriterion(idx, { name: e.target.value })} />
                </label>
                <label>
                  Description
                  <input required maxLength={500} value={criterion.description} onChange={(e) => updateCriterion(idx, { description: e.target.value })} />
                </label>
                <div className="admin-two-column">
                  <label>
                    Max points
                    <input type="number" min="1" max="100" required value={criterion.maxPoints} onChange={(e) => updateCriterion(idx, { maxPoints: Number(e.target.value) })} />
                  </label>
                  <label>
                    Weight
                    <input type="number" min="0.1" max="100" step="0.1" required value={criterion.weight} onChange={(e) => updateCriterion(idx, { weight: Number(e.target.value) })} />
                  </label>
                </div>
                {draft.criteria.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, criteria: d.criteria.filter((_, i) => i !== idx) }))}
                  >
                    Remove criterion
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, criteria: [...d.criteria, { ...EMPTY_CRITERION }] }))}
            >
              Add criterion
            </button>
          </fieldset>

          <div className="admin-actions">
            <button type="submit" className="admin-primary" disabled={busy}>Save rubric</button>
            <button type="button" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <p role="status">Loading rubrics…</p>
      ) : (
        <div className="admin-rows">
          {rubrics.map((rubric) => (
            <div className="content-post-row" key={rubric.id}>
              <div>
                <strong>{rubric.name}</strong>{' '}
                {rubric.isDefault && <span className="admin-badge">Default</span>}{' '}
                {rubric.archivedAt && <span className="admin-badge">Archived</span>}
                {rubric.description && <p>{rubric.description}</p>}
                <small>
                  {rubric.criteria?.length || 0} criteria:{' '}
                  {(rubric.criteria || []).map((c) => `${c.name} (${c.maxPoints} pts, ×${c.weight})`).join(' · ')}
                </small>
              </div>
              {canEdit && !rubric.archivedAt && (
                <div className="admin-actions">
                  <button type="button" disabled={busy} onClick={() => setDraft(structuredClone(rubric))}>Edit</button>
                  <button type="button" disabled={busy} onClick={() => runAction(rubric.id, 'duplicate')}>Duplicate</button>
                  <button type="button" className="admin-danger" disabled={busy} onClick={() => runAction(rubric.id, 'archive')}>Archive</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
