import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import { useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';

export function AiNewsletterPanel({ csrfToken }) {
  const [periodLabel, setPeriodLabel] = useState('Recent approved field updates');
  const [draft, setDraft] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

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
        setNotice(data.manualFallback
          ? 'AI suggestion unavailable. Draft donor updates manually.'
          : (data.error || 'Request could not be completed.'));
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

  return (
    <section className="admin-panel" style={{ marginTop: '1rem' }}>
      <div className="admin-panel-heading">
        <h3>Donor Update &amp; Newsletter Drafter</h3>
      </div>
      <p>
        Admin-only AI assistant powered by Amazon Bedrock. Drafts supporter updates strictly from
        approved, consented field entries with linked sources, and blocks publication until an admin
        approves the exact revision.
      </p>
      {(busy || notice) && <p role="status">{busy ? 'Working on the donor update…' : notice}</p>}
      <div className="admin-form">
        <label>
          Period label
          <input value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} maxLength={80} />
        </label>
        <div className="admin-actions">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              const res = await callAi('/newsletter-draft', { periodLabel });
              if (res?.draft) {
                setDraft(res.draft);
                setText(res.draft.text);
              }
            }}
          >
            Generate donor update draft
          </button>
        </div>
      </div>

      {draft && (
        <div className="admin-detail" style={{ marginTop: '0.75rem' }}>
          <p>
            <strong>Draft (rev {draft.revision})</strong> · <span className="admin-pill">{draft.status}</span>
          </p>
          <textarea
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
          {draft.status !== 'published' && (
            <div className="admin-actions">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const res = await callAi(`/drafts/${draft.id}`, { text }, 'PATCH');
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
                  disabled={busy}
                  onClick={async () => {
                    const res = await callAi(`/drafts/${draft.id}/approve`, { confirmed: true });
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
                  disabled={busy}
                  onClick={async () => {
                    const res = await callAi(`/drafts/${draft.id}/publish`);
                    if (res?.published) setDraft((prev) => ({ ...prev, status: 'published' }));
                  }}
                >
                  Publish approved update
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
