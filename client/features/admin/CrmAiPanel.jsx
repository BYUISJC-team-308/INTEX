import { useEffect, useId, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';

const TYPES = ['donor', 'funder', 'university', 'business', 'volunteer/mentor', 'other'];
const VALUE_HINTS = ['amount-stated', 'in-kind', 'interest', 'not-applicable', 'unknown'];
const QUEUES = ['fundraising', 'partnerships', 'field', 'general', 'spam-review'];

export function CrmAiPanel({ inquiryId, aiConsent, canEdit, csrfToken, onSent }) {
  const [status, setStatus] = useState(null);
  const [state, setState] = useState({ triageProposals: [], replyDrafts: [] });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [draftEdits, setDraftEdits] = useState({});
  const [overrideOpen, setOverrideOpen] = useState(null);
  const [open, setOpen] = useState(false);
  const panelId = useId();

  async function load() {
    try {
      const [statusRes, inquiryRes] = await Promise.all([
        fetch('/api/admin/ai/status'),
        fetch(`/api/admin/ai/inquiries/${inquiryId}`),
      ]);
      if (!statusRes.ok || !inquiryRes.ok) throw new Error('AI assistance could not load.');
      setStatus(await statusRes.json());
      if (inquiryRes.ok) {
        const data = await inquiryRes.json();
        setState(data);
        const edits = {};
        for (const d of data.replyDrafts ?? []) edits[d.id] = d.text;
        setDraftEdits(edits);
      }
    } catch {
      setStatus(null);
      setNotice('AI assistance could not load. Use the contact’s reply controls to continue.');
    }
  }

  useEffect(() => {
    if (open) load();
  }, [inquiryId, open]);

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
          setNotice('This contact has no active AI-assistance consent for this inquiry.');
        } else {
          setNotice(data.error || 'Action could not be completed.');
        }
        return null;
      }
      await load();
      return data;
    } catch {
      setNotice('AI assistance could not connect. Try again or reply using your email app.');
      return null;
    } finally {
      setBusy(false);
    }
  }

  const latestTriage = state.triageProposals?.[0] ?? null;
  const latestDraft = state.replyDrafts?.[0] ?? null;
  const unsaved = Boolean(latestDraft && (draftEdits[latestDraft.id] ?? latestDraft.text) !== latestDraft.text);

  return (
    <>
      <div className="admin-actions">
        <button type="button" aria-expanded={open} aria-controls={panelId}
          onClick={() => setOpen((previous) => !previous)}>AI assistance</button>
      </div>
      <section className="crm-disclosure-body" id={panelId} aria-label="AI assistance" hidden={!open}>
        <dl className="crm-inquiry-facts" style={{ marginBottom: '0.75rem' }}>
          <div>
            <dt>Privacy &amp; Consent Guardrail</dt>
            <dd>Requires supporter AI-use opt-in and strips names, emails, messages, and photos before calling Amazon Bedrock.</dd>
          </div>
          <div>
            <dt>Inquiry Triage Assistant</dt>
            <dd>Suggests inquiry type, pillar, value level, spam flag, and staff queue. Staff can accept or override with a logged reason.</dd>
          </div>
          <div>
            <dt>Reply Draft Assistant</dt>
            <dd>Generates an editable first-reply draft from category labels only. Nothing sends until staff approve the exact revision.</dd>
          </div>
          <div>
            <dt>Manual Fallback Safeguard</dt>
            <dd>If Bedrock is unavailable or times out, manual CRM triage and reply controls stay fully usable.</dd>
          </div>
        </dl>
        {status && (!status.enabled || !status.providerConfigured) && (
          <p>AI generation is unavailable. You can still reply using your email app.</p>
        )}
        {status?.enabled && status.providerConfigured && !aiConsent && (
          <p>This inquiry has no active AI-assistance consent. Use the reply controls above.</p>
        )}
        {notice && <p role="status">{notice}</p>}

        {canEdit && aiConsent && status?.enabled && status.providerConfigured && (
          <div className="admin-actions">
            <button type="button" disabled={busy} onClick={() => postJson(`/inquiries/${inquiryId}/triage`)}>
              Suggest triage
            </button>
            <button type="button" disabled={busy} onClick={() => postJson(`/inquiries/${inquiryId}/reply-draft`)}>
              Draft reply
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
                  onClick={() => postJson(`/drafts/${latestDraft.id}`, { text: draftEdits[latestDraft.id] ?? latestDraft.text, revision: latestDraft.revision }, 'PATCH')}
                >
                  Save draft edits
                </button>
                {latestDraft.status === 'pending_review' && (
                  <button
                    type="button"
                    disabled={busy || unsaved}
                    onClick={() => postJson(`/drafts/${latestDraft.id}/approve`, { confirmed: true, revision: latestDraft.revision })}
                  >
                    Approve exact draft
                  </button>
                )}
                {latestDraft.status === 'approved' && (
                  <button
                    type="button"
                    className="admin-primary"
                    disabled={busy || unsaved}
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
      </section>
    </>
  );
}
