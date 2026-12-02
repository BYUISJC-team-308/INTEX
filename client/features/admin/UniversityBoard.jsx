import { useEffect, useState } from 'react';

const endpoint = '/api/admin/university/problems';
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'Pacific/Guadalcanal' });

function ApplicationQueue({ problemId }) {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function load() {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const before = state?.next ? '?before=' + state.next : '';
      const response = await fetch(`${endpoint}/${problemId}/applications${before}`);
      if (!response.ok) throw new Error();
      const page = await response.json();
      setState({ applications: [...(state?.applications ?? []), ...page.applications], next: page.next });
    } catch {
      setNotice('The applications could not load. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    {(!state || state.next) && <button type="button" disabled={busy} onClick={load}>
      {busy ? 'Loading…' : state ? 'Load more applications' : 'View applications'}
    </button>}
    {notice && <p role="status">{notice}</p>}
    {state && !state.applications.length && <p>No applications received.</p>}
    {state?.applications.map((item) => <details className="admin-detail" key={item.id}>
      <summary><span><strong>{item.teamName}</strong><small>{date.format(new Date(item.receivedAt))}</small></span></summary>
      <p>{item.contactName} · {item.email}</p>
      <p className="admin-university-copy">{item.proposal}</p>
    </details>)}
  </>;
}

export function UniversityBoard() {
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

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
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value),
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
    <div className="admin-section-heading"><h2>University Projects</h2><p>Draft problems, manage applications, and review student proposals.</p></div>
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
          <div className="admin-actions">
            {board.canPublish && problem.status === 'draft' && <button type="button" className="admin-primary" disabled={busy}
              onClick={() => save('PATCH', `/${problem.id}/status`, { status: 'open' }, 'Project published.')}>Publish project</button>}
            {board.canPublish && problem.status === 'open' && <button type="button" disabled={busy}
              onClick={() => {
                if (window.confirm('Close this project to new applications?')) {
                  save('PATCH', `/${problem.id}/status`, { status: 'closed' }, 'Applications closed.');
                }
              }}>Close applications</button>}
            {problem.status !== 'draft' && <ApplicationQueue problemId={problem.id} />}
          </div>
        </article>)}
      </div>
    </>}
  </>;
}
