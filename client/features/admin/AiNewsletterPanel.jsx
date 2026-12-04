import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import { useEffect, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';

export function AiNewsletterPanel({ csrfToken }) {
  const [periodLabel, setPeriodLabel] = useState('Recent approved field updates');
  const [draft, setDraft] = useState(null);
  const [text, setText] = useState('');
  const [ready, setReady] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [status, latest] = await Promise.all([
          fetch('/api/admin/ai/status', { signal: controller.signal }),
          fetch('/api/admin/ai/newsletter-drafts/latest', { signal: controller.signal }),
        ]);
        if (status.ok) {
          const data = await status.json();
          if (!controller.signal.aborted) setAiAvailable(data.enabled && data.providerConfigured);
        }
        if (!latest.ok) throw new Error();
        const { draft } = await latest.json();
        if (!controller.signal.aborted) {
          setDraft(draft);
          setText(draft?.text ?? '');
        }
      } catch {
        if (!controller.signal.aborted) setNotice('Saved donor updates could not load. You can try starting a new draft.');
      } finally {
        if (!controller.signal.aborted) setReady(true);
      }
    }
    load();
    return () => controller.abort();
  }, []);

  async function callAi(path, body = {}, method = 'POST') {
    if (busy) return null;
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
        const messages = {
          approved_sources_required: 'No approved field summaries are eligible for a donor update yet.',
          draft_revision_changed: 'Someone updated this draft. Copy your edits before reloading the latest version.',
          invalid_period_label: 'Enter a period label of up to 80 characters.',
          approval_required: 'Approve the current revision before finalizing it.',
        };
        setNotice(data.manualFallback
          ? 'AI generation is unavailable. Choose Start from approved summaries to keep drafting.'
          : messages[data.error] ?? 'The donor update could not be saved. Try again.');
        return null;
      }
      return data;
    } catch {
      setNotice('Could not reach the donor update service. Try again.');
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function startDraft(template) {
    const res = await callAi('/newsletter-draft', { periodLabel, template });
    if (res?.draft) {
      setDraft(res.draft);
      setText(res.draft.text);
    }
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Draft text copied.');
    } catch {
      setNotice('Select the draft text to copy it manually.');
    }
  }

  const unsaved = Boolean(draft && text !== draft.text);

  return (
    <section className="admin-panel" style={{ marginTop: '1rem' }}>
      <div className="admin-panel-heading">
        <h3>Donor Update &amp; Newsletter Drafter</h3>
      </div>
      <p>
        Start with approved field summaries, then edit and review the exact revision before sharing it.
        {ready && !aiAvailable && ' AI generation is currently unavailable.'}
      </p>
      {(busy || notice) && <p role="status">{busy ? 'Working on the donor update…' : notice}</p>}
      <div className="admin-form">
        <label>
          Period label
          <input value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} maxLength={80} />
        </label>
        <div className="admin-actions">
          <button type="button" disabled={!ready || busy || unsaved} onClick={() => startDraft(true)}>
            Start from approved summaries
          </button>
          {aiAvailable && <button type="button" disabled={!ready || busy || unsaved} onClick={() => startDraft(false)}>
            Generate with AI
          </button>}
        </div>
      </div>

      {draft && (
        <div className="admin-detail" style={{ marginTop: '0.75rem' }}>
          <p>
            <strong>{draft.source === 'template' ? 'Summary draft' : 'AI draft'} (rev {draft.revision})</strong>{' '}
            <span className="admin-pill">{draft.status === 'published' ? 'Finalized' : draft.status === 'approved' ? 'Approved' : 'Awaiting review'}</span>
          </p>
          <textarea
            aria-label="Donor update draft"
            rows={5}
            maxLength={8000}
            value={text}
            disabled={busy || draft.status === 'published'}
            onChange={(e) => setText(e.target.value)}
          />
          {draft.sourceLinks?.length > 0 && (
            <p>
              <strong>Linked approved sources:</strong>{' '}
              {draft.sourceLinks.map((src) => (
                <AdminNavigationButton key={src.id} to={src.sourceUrl} style={{ marginRight: '0.75rem' }}>{src.title}</AdminNavigationButton>
              ))}
            </p>
          )}
          <button type="button" disabled={busy} onClick={copyDraft}>Copy update text</button>
          {draft.status !== 'published' && (
            <div className="admin-actions">
              <button
                type="button"
                disabled={busy || !unsaved || !text.trim()}
                onClick={async () => {
                  const res = await callAi(`/drafts/${draft.id}`, { text, revision: draft.revision }, 'PATCH');
                  if (res?.draft) {
                    setDraft(res.draft);
                    setText(res.draft.text);
                  }
                }}
              >
                Save edits
              </button>
              {draft.status === 'pending_review' && (
                <button
                  type="button"
                  disabled={busy || unsaved}
                  onClick={async () => {
                    const res = await callAi(`/drafts/${draft.id}/approve`, { confirmed: true, revision: draft.revision });
                    if (res?.draft) setDraft(res.draft);
                  }}
                >
                  Approve exact update
                </button>
              )}
              {draft.status === 'approved' && (
                <button
                  type="button"
                  className="admin-primary"
                  disabled={busy || unsaved}
                  onClick={async () => {
                    const res = await callAi(`/drafts/${draft.id}/publish`, { revision: draft.revision });
                    if (res?.published) setDraft((prev) => ({ ...prev, status: 'published' }));
                  }}
                >
                  Finalize approved update
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
