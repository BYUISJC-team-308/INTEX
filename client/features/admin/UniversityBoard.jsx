import { useEffect, useState } from 'react';
import { UniversityMilestones } from './UniversityMilestones.jsx';
import { UniversityRubricsAdmin } from './UniversityRubricsAdmin.jsx';
import { staffJsonHeaders } from './staffRequests.js';

const endpoint = '/api/admin/university/problems';
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'Pacific/Guadalcanal' });
const criteria = [
  ['projectFit', 'Fit with the project'],
  ['feasibility', 'Feasibility'],
  ['teamReadiness', 'Team readiness'],
  ['communityBenefit', 'Community benefit'],
];

function ApplicationReview({ problemId, item, canApprove, onUpdate, csrfToken }) {
  const [busy, setBusy] = useState(false);
  const [pendingChanges, setPendingChanges] = useState(false);
  const [notice, setNotice] = useState('');
  const { review } = item;
  const approved = Boolean(review?.approvedAt);

  async function save(action, method, scores = {}) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`${endpoint}/${problemId}/applications/${item.id}/${action}`, {
        method, headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify({ ...scores, revision: review?.revision ?? 0 }),
      });
      if (!response.ok) {
        setNotice(response.status === 409
          ? 'The saved review changed. Refresh the applications before trying again.'
          : 'The change could not be saved. Check your access and try again.');
        return;
      }
      onUpdate((await response.json()).review);
    } catch {
      setNotice('We could not connect. Refresh applications to check whether the change saved.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="admin-application-review">
    <p role="status"><strong>Demo rubric</strong> · {review ? `Saved score: ${review.total} / 20` : 'Awaiting score'}</p>
    {approved && <p>Approved on {date.format(new Date(review.approvedAt))}.</p>}
    {review && (!canApprove || approved) && <dl className="admin-application-scores">
      {criteria.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{review[key]} / 5</dd></div>)}
    </dl>}
    {canApprove && !approved && <form key={review?.revision} className="admin-form"
      onChange={() => setPendingChanges(true)} onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        save('score', 'PUT', Object.fromEntries(criteria.map(([key]) => [key, Number(values.get(key))])));
      }}>
      <p>Score each criterion from 1 (low) to 5 (high). Save the scores before approving.</p>
      <div className="admin-application-scores">
        {criteria.map(([key, label]) => <label key={key}>{label}
          <select name={key} defaultValue={review?.[key] ?? ''} required disabled={busy}>
            <option value="">Choose a score</option>
            {[1, 2, 3, 4, 5].map((score) => <option key={score}>{score}</option>)}
          </select>
        </label>)}
      </div>
      <div className="admin-actions">
        <button type="submit" disabled={busy || !pendingChanges}>Save scores</button>
        <button type="button" className="admin-primary" disabled={busy || !review || pendingChanges}
          onClick={() => {
            if (window.confirm(`Approve ${item.teamName} with a saved score of ${review.total} out of 20?`)) {
              save('approve', 'POST');
            }
          }}>Approve team</button>
      </div>
    </form>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}

const APPLICATION_STATUS_OPTIONS = [
  ['new', 'New'],
  ['under_review', 'Under review'],
  ['shortlisted', 'Shortlisted'],
  ['approved', 'Approved'],
  ['declined', 'Declined'],
  ['withdrawn', 'Withdrawn'],
];

function ApplicationDetails({ problemId, applicationId, canApprove, csrfToken }) {
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function loadDetail() {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`${endpoint}/${problemId}/applications/${applicationId}`);
      if (!response.ok) throw new Error();
      const payload = await response.json();
      setDetail(payload.application);
    } catch {
      setNotice('Extended application details are not available for this database yet.');
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(event) {
    event.preventDefault();
    if (busy) return;
    const formData = new FormData(event.currentTarget);
    const status = String(formData.get('status') || '');
    const reason = String(formData.get('reason') || '').trim();
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`${endpoint}/${problemId}/applications/${applicationId}/status`, {
        method: 'PATCH',
        headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify({ status, reason: reason || undefined }),
      });
      if (!response.ok) {
        setNotice('Could not update application status. Check your access and try again.');
        return;
      }
      const updated = await response.json();
      setDetail((prev) => (prev ? { ...prev, status: updated.status } : prev));
      setNotice(`Application status updated to ${updated.status}.`);
    } catch {
      setNotice('Could not connect to update status.');
    } finally {
      setBusy(false);
    }
  }

  if (!detail) {
    return (
      <div className="admin-actions">
        <button type="button" disabled={busy} onClick={loadDetail}>
          {busy ? 'Loading details…' : 'View full application details'}
        </button>
        {notice && <p role="status">{notice}</p>}
      </div>
    );
  }

  return (
    <div className="admin-application-review">
      <p><strong>Status:</strong> {detail.status}</p>
      {detail.universityProgram && <p><strong>University &amp; program:</strong> {detail.universityProgram}</p>}
      {detail.advisorCourse && <p><strong>Advisor / course:</strong> {detail.advisorCourse}</p>}
      {detail.members?.length > 0 && (
        <p>
          <strong>Team members:</strong>{' '}
          {detail.members.map((m) => (m.role ? `${m.name} (${m.role})` : m.name)).join(', ')}
        </p>
      )}
      {detail.timeline && <p><strong>Timeline &amp; milestones:</strong> {detail.timeline}</p>}
      {detail.fundingRequest && <p><strong>Funding request:</strong> {detail.fundingRequest}</p>}
      {detail.localFit && <p><strong>Low-cost phone / low-data fit:</strong> {detail.localFit}</p>}
      {canApprove && (
        <form className="admin-form" onSubmit={changeStatus}>
          <label>
            Update status
            <select name="status" defaultValue={detail.status} disabled={busy}>
              {APPLICATION_STATUS_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Reason (optional)
            <input name="reason" maxLength={500} disabled={busy} />
          </label>
          <div className="admin-actions">
            <button type="submit" disabled={busy}>Save status</button>
          </div>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}

function ApplicationQueue({ problemId, canApprove, csrfToken }) {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function load(refresh = false) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const before = !refresh && state?.next ? '?before=' + state.next : '';
      const response = await fetch(`${endpoint}/${problemId}/applications${before}`);
      if (!response.ok) throw new Error();
      const page = await response.json();
      setState({ applications: [...(refresh ? [] : state?.applications ?? []), ...page.applications], next: page.next });
    } catch {
      setNotice('The applications could not load. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    {(!state || state.next) && <button type="button" disabled={busy} onClick={() => load()}>
      {busy ? 'Loading…' : state ? 'Load more applications' : 'View applications'}
    </button>}
    {state && <button type="button" disabled={busy} onClick={() => load(true)}>Refresh applications</button>}
    {notice && <p role="status">{notice}</p>}
    {state && !state.applications.length && <p>No applications received.</p>}
    {state?.applications.map((item) => <details className="admin-detail" key={item.id}>
      <summary>
        <span><strong>{item.teamName}</strong><small>{date.format(new Date(item.receivedAt))}</small></span>
        <span className="admin-pill">{item.review?.approvedAt ? 'Approved' : item.review ? 'Scored' : 'Submitted'}</span>
      </summary>
      <p>{item.contactName} · {item.email}</p>
      <p className="admin-university-copy">{item.proposal}</p>
      <ApplicationDetails problemId={problemId} applicationId={item.id} canApprove={canApprove} csrfToken={csrfToken} />
      <ApplicationReview key={item.review?.revision ?? 0} problemId={problemId} item={item} canApprove={canApprove} csrfToken={csrfToken}
        onUpdate={(review) => setState((current) => ({
          ...current, applications: current.applications.map((old) => old.id === item.id ? { ...old, review } : old),
        }))} />
      {item.review?.approvedAt && <UniversityMilestones
        endpoint={`${endpoint}/${problemId}/applications/${item.id}/milestones`} teamName={item.teamName}
        canRecordFunding={canApprove} csrfToken={csrfToken} />}
    </details>)}
  </>;
}

export function UniversityBoard({ role, csrfToken, onEditPage }) {
  const [board, setBoard] = useState(null);
  const [tab, setTab] = useState('problems');
  const [rubrics, setRubrics] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const canEdit = role === 'admin' || role === 'editor';

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error([401, 403, 503].includes(response.status)
          ? 'University projects require verified staff access.' : 'The project board could not load.');
        return response.json();
      })
      .then((result) => {
        if (!controller.signal.aborted) {
          setError('');
          setBoard(result);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setBoard(null);
          setError(error.message);
        }
      });
    return () => controller.abort();
  }, [revision]);

  async function save(method, path, value, success, form) {
    if (busy) return;
    setNotice('');
    setBusy(true);
    try {
      const response = await fetch(endpoint + path, {
        method, headers: staffJsonHeaders(csrfToken), body: JSON.stringify(value),
      });
      if (!response.ok) {
        setNotice(response.status === 409 ? 'The board or staff account changed. Check the current list and try again.'
          : 'The change could not be saved. Check your access and the details, then try again.');
        if (response.status === 409) setRevision((value) => value + 1);
        return;
      }
      form?.reset();
      setNotice(success);
      setRevision((value) => value + 1);
    } catch {
      setNotice('We could not connect. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="admin-section-heading">
      <h2>University Projects</h2>
      <p>Manage open problems, attach review rubrics, and review student proposals.</p>
    </div>
    <nav className="crm-views" aria-label="University management views">
      <button type="button" className="crm-button" aria-pressed={tab === 'problems'} onClick={() => setTab('problems')}>
        Open problems &amp; applications
      </button>
      <button type="button" className="crm-button" aria-pressed={tab === 'rubrics'} onClick={() => setTab('rubrics')}>
        Review rubrics
      </button>
      {onEditPage && <button type="button" className="crm-button" onClick={onEditPage}>Edit university page</button>}
    </nav>

    {tab === 'rubrics' && (
      <UniversityRubricsAdmin canEdit={canEdit} csrfToken={csrfToken} onRubricsChanged={setRubrics} />
    )}

    {tab === 'problems' && <>
      <p role="status">{error || notice || (!board ? 'Loading university projects…' : '')}</p>
      {board && <>
        <form className="admin-panel admin-form" onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          save('POST', '', Object.fromEntries(new FormData(form)), 'Draft saved for admin review.', form);
        }}>
          <h3>Draft a problem</h3>
          <label>Problem title<input name="title" maxLength={150} required /></label>
          <label>What help is needed?<textarea name="description" rows={4} maxLength={4000} required /></label>
          <div className="admin-actions"><button className="admin-primary" disabled={busy}>Save project draft</button></div>
        </form>
        {!board.problems.length && <p>No projects yet.</p>}
        <div className="admin-university-projects">
          {board.problems.map((problem) => <article className="admin-panel" key={problem.id}>
            <div className="admin-panel-heading"><h3>{problem.title}</h3><span className="admin-pill">{problem.status}</span></div>
            <p className="admin-university-copy">{problem.description}</p>
            {canEdit && rubrics.length > 0 && (
              <form
                className="admin-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  const rawId = String(data.get('rubricId') || '');
                  save('PUT', `/${problem.id}/rubric`, {
                    rubricId: rawId ? Number(rawId) : null,
                    showRubricPublicly: data.get('showRubricPublicly') === 'on',
                  }, 'Rubric attachment saved.');
                }}
              >
                <label>
                  Attached review rubric
                  <select name="rubricId" defaultValue={problem.rubricId ?? ''}>
                    <option value="">Default / none</option>
                    {rubrics.filter((r) => !r.archivedAt).map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </label>
                <label className="editor-check">
                  <input type="checkbox" name="showRubricPublicly" defaultChecked={Boolean(problem.showRubricPublicly)} />
                  Show rubric criteria publicly under &ldquo;How we review applications&rdquo;
                </label>
                <div className="admin-actions">
                  <button type="submit" disabled={busy}>Save rubric settings</button>
                </div>
              </form>
            )}
            <div className="admin-actions">
              {board.canPublish && problem.status === 'draft' && <button type="button" className="admin-primary" disabled={busy}
                onClick={() => save('PATCH', `/${problem.id}/status`, { status: 'open' }, 'Project published.')}>Publish project</button>}
              {board.canPublish && problem.status === 'open' && <button type="button" disabled={busy}
                onClick={() => {
                  if (window.confirm('Close this project to new applications?')) {
                    save('PATCH', `/${problem.id}/status`, { status: 'closed' }, 'Applications closed.');
                  }
                }}>Close applications</button>}
              {problem.status !== 'draft' && <ApplicationQueue problemId={problem.id} canApprove={board.canPublish} csrfToken={csrfToken} />}
            </div>
          </article>)}
        </div>
      </>}
    </>}
  </>;
}
