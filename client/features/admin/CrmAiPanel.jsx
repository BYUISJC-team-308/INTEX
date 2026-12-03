import { useEffect, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';

const TYPES = ['donor', 'funder', 'university', 'business', 'volunteer/mentor', 'other'];
const VALUE_HINTS = ['amount-stated', 'in-kind', 'interest', 'not-applicable', 'unknown'];
const QUEUES = ['fundraising', 'partnerships', 'field', 'general', 'spam-review'];

export function CrmAiPanel({ inquiryId, canEdit, csrfToken, onSent }) {
  const [status, setStatus] = useState(null);
  const [state, setState] = useState({ triageProposals: [], replyDrafts: [] });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [draftEdits, setDraftEdits] = useState({});
  const [overrideOpen, setOverrideOpen] = useState(null);

  async function load() {
    try {
      const [statusRes, inquiryRes] = await Promise.all([
        fetch('/api/admin/ai/status'),
        fetch(`/api/admin/ai/inquiries/${inquiryId}`),
      ]);
      if (statusRes.ok) setStatus(await statusRes.json());
      if (inquiryRes.ok) {
        const data = await inquiryRes.json();
        setState(data);
        const edits = {};
        for (const d of data.replyDrafts ?? []) edits[d.id] = d.text;
        setDraftEdits(edits);
      }
    } catch {
      setNotice('AI suggestion unavailable.');
    }
  }

  useEffect(() => {
    load();
  }, [inquiryId]);

  async function postJson(path, body = {}, method = 'POST') {
    setBusy(true);
    setNotice('');
    try {
      const res = await fetch(`/api/admin/ai${path}`, {
        method,
        headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.manualFallback || data.error === 'ai_unavailable' || data.error === 'ai_timeout') {
          setNotice('AI suggestion unavailable. Continue with the manual CRM workflow.');
        } else if (data.error === 'ai_consent_required') {
          setNotice('AI assistance blocked: inquiry lacks active AI-use consent (S13).');
        } else {
          setNotice(data.error || 'Action could not be completed.');
        }
        return null;
      }
      await load();
      return data;
    } finally {
      setBusy(false);
    }
  }

  const latestTriage = state.triageProposals?.[0] ?? null;
  const latestDraft = state.replyDrafts?.[0] ?? null;

  return (
    <details className="crm-disclosure">
      <summary>
        <strong>AI assistance (S13/C4/C6/C7)</strong>
        <small>{status?.enabled ? 'Opt-in active' : 'Manual fallback'}</small>
      </summary>
      <div className="crm-disclosure-body">
        {!status?.enabled && (
          <p>AI suggestion unavailable in this environment. Use the manual CRM controls above.</p>
        )}
        {notice && <p role="status">{notice}</p>}

        {canEdit && status?.enabled && (
          <div className="admin-actions">
            <button type="button" disabled={busy} onClick={() => postJson(`/inquiries/${inquiryId}/triage`)}>
              Suggest triage (C4)
            </button>
            <button type="button" disabled={busy} onClick={() => postJson(`/inquiries/${inquiryId}/reply-draft`)}>
              Draft reply (C6)
            </button>
          </div>
        )}

        {latestTriage && (
          <div className="admin-detail" style={{ marginTop: '0.75rem' }}>
            <p>
              <strong>Triage suggestion ({latestTriage.status}):</strong>{' '}
              Type <code>{latestTriage.overrideType ?? latestTriage.suggestedType}</code> ·{' '}
              Queue <code>{latestTriage.overrideOwnerQueue ?? latestTriage.suggestedOwnerQueue}</code> ·{' '}
              Value <code>{latestTriage.overrideValueHint ?? latestTriage.suggestedValueHint}</code> ·{' '}
              Spam <code>{String(latestTriage.overrideSpam ?? latestTriage.suggestedSpam)}</code>
            </p>
            {canEdit && latestTriage.status === 'pending_review' && (
              <div className="admin-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => postJson(`/triage/${latestTriage.id}/review`, { status: 'accepted' })}
                >
                  Accept triage
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setOverrideOpen(overrideOpen === latestTriage.id ? null : latestTriage.id)}
                >
                  Override triage
                </button>
              </div>
            )}
            {overrideOpen === latestTriage.id && (
              <form
                className="admin-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const ok = await postJson(`/triage/${latestTriage.id}/review`, {
                    status: 'overridden',
                    type: fd.get('type'),
                    valueHint: fd.get('valueHint'),
                    ownerQueue: fd.get('ownerQueue'),
                    spam: fd.get('spam') === 'true',
                    reason: fd.get('reason'),
                  });
                  if (ok) setOverrideOpen(null);
                }}
              >
                <label>Type
                  <select name="type" defaultValue={latestTriage.suggestedType}>
                    {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>
                <label>Value hint
                  <select name="valueHint" defaultValue={latestTriage.suggestedValueHint}>
                    {VALUE_HINTS.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
                <label>Owner queue
                  <select name="ownerQueue" defaultValue={latestTriage.suggestedOwnerQueue}>
                    {QUEUES.map((q) => <option key={q} value={q}>{q}</option>)}
                  </select>
                </label>
                <label>Spam flag
                  <select name="spam" defaultValue={String(latestTriage.suggestedSpam)}>
                    <option value="false">false</option>
                    <option value="true">true</option>
                  </select>
                </label>
                <label>Override reason
                  <input name="reason" maxLength={500} placeholder="Why did you adjust the suggestion?" />
                </label>
                <div className="admin-actions">
                  <button type="submit" className="admin-primary" disabled={busy}>Save override</button>
                </div>
              </form>
            )}
          </div>
        )}

        {latestDraft && (
          <div className="admin-detail" style={{ marginTop: '0.75rem' }}>
            <p>
              <strong>Reply draft (rev {latestDraft.revision})</strong> ·{' '}
              <span className="admin-pill">{latestDraft.status}</span>
            </p>
            <textarea
              rows={4}
              maxLength={8000}
              value={draftEdits[latestDraft.id] ?? latestDraft.text}
              disabled={!canEdit || busy || latestDraft.status === 'sent'}
              onChange={(e) => setDraftEdits((prev) => ({ ...prev, [latestDraft.id]: e.target.value }))}
            />
            {canEdit && latestDraft.status !== 'sent' && (
              <div className="admin-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => postJson(`/drafts/${latestDraft.id}`, { text: draftEdits[latestDraft.id] ?? latestDraft.text }, 'PATCH')}
                >
                  Save draft edits
                </button>
                {latestDraft.status === 'pending_review' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => postJson(`/drafts/${latestDraft.id}/approve`, { confirmed: true })}
                  >
                    Approve exact draft (C7)
                  </button>
                )}
                {latestDraft.status === 'approved' && (
                  <button
                    type="button"
                    className="admin-primary"
                    disabled={busy}
                    onClick={async () => {
                      const res = await postJson(`/drafts/${latestDraft.id}/send`);
                      if (res?.sent && onSent) onSent();
                    }}
                  >
                    Send approved reply
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
