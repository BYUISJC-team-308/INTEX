import { useEffect, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';

function ResultForm({ result, options, busy, save, close }) {
  const [mode, setMode] = useState(result?.id && result.manualValue === null ? 'automatic' : 'manual');
  const automaticUnavailable = mode === 'automatic' && !options;
  return <form className="admin-form admin-okr-form" onSubmit={(event) => {
    event.preventDefault();
    if (automaticUnavailable) return;
    save(Object.fromEntries(new FormData(event.currentTarget)), result);
  }}>
    <h4>{result?.id ? 'Edit key result' : 'Add a key result'}</h4>
    <div className="editor-fields">
      <label>Objective<input name="objective" defaultValue={result?.objective} maxLength={150} required /></label>
      <label>Key result<input name="title" defaultValue={result?.title} maxLength={150} required /></label>
      <label>Target<input type="number" name="target" min="0.01" step="0.01" defaultValue={result?.target} required /></label>
      <label>Tracking method<select name="mode" value={mode} onChange={(event) => setMode(event.target.value)}>
        <option value="manual">Enter progress manually</option><option value="automatic" disabled={!options}>Use approved field reports</option>
      </select></label>
      {mode === 'manual' ? <label>Current progress<input name="manualValue" type="number" min="0" step="0.01"
        defaultValue={result?.manualValue ?? '0'} required /></label> : options && <>
        <label>Measure<select name="metricId" defaultValue={result?.metricId ?? ''}><option value="">Count approved reports</option>
          {options.metrics.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Project<select name="projectId" defaultValue={result?.projectId ?? ''}><option value="">All projects</option>
          {options.projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Start date<input name="startsOn" type="date" defaultValue={result?.startsOn} required /></label>
        <label>End date<input name="endsOn" type="date" defaultValue={result?.endsOn} required /></label>
      </>}
    </div>
    {automaticUnavailable && <p role="status">Approved field report options are unavailable. Try again before saving automatic progress.</p>}
    <div className="admin-actions"><button className="admin-primary" disabled={busy || automaticUnavailable}>Save key result</button>
      <button type="button" disabled={busy} onClick={close}>Cancel</button></div>
  </form>;
}

export function KeyResults({ canManage, csrfToken }) {
  const [results, setResults] = useState();
  const [options, setOptions] = useState();
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin/okrs', { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((data) => { if (!controller.signal.aborted) setResults(data.results); })
      .catch(() => { if (!controller.signal.aborted) setResults(null); });
    if (canManage) {
      fetch('/api/admin/reports/options', { signal: controller.signal })
        .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
        .then((data) => { if (!controller.signal.aborted) setOptions(data); })
        .catch(() => { if (!controller.signal.aborted) setOptions(null); });
    }
    return () => controller.abort();
  }, [canManage, reload]);

  async function save(fields, result) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/admin/okrs' + (result?.id ? '/' + result.id : ''), {
        method: result?.id ? 'PUT' : 'POST', headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify({ ...fields, revision: result?.revision }),
      });
      if (response.status === 409) throw new Error('This key result changed. Close the form and reopen it to edit the latest version.');
      if (!response.ok) throw new Error('Check the target, progress, and date range.');
      setEditing(null);
      setMessage('Key result saved.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
      setReload((value) => value + 1);
    }
  }

  const groups = Object.groupBy(results ?? [], ({ objective }) => objective);
  return <section className="admin-panel admin-okra" aria-labelledby="okr-title">
    <div className="admin-panel-heading"><div><h3 id="okr-title">Objectives &amp; key results</h3>
      <p>Track progress manually or from verified reports.</p></div>
      {canManage && results && !editing && <button className="admin-primary" type="button" onClick={() => setEditing({})}>Add key result</button>}
    </div>
    {(message || results === undefined) && <p role="status">{message || 'Loading key results…'}</p>}
    {results === null && <p role="status">Shared key results are unavailable.</p>}
    {canManage && results && options === null && <p role="status">
      Approved field report options are unavailable. You can still track progress manually.{' '}
      <button type="button" onClick={() => setReload((value) => value + 1)}>Retry report options</button>
    </p>}
    {canManage && results && editing && <ResultForm key={editing.id ?? 'new'} result={editing} options={options} busy={busy}
      save={save} close={() => setEditing(null)} />}
    {results?.length === 0 && !editing && <p>No key results yet.</p>}
    {Object.entries(groups).map(([objective, items]) => <section className="admin-okr-group" key={objective}>
      <h4>{objective}</h4>
      <div className="admin-two-column">{items.map((item) => <article className="admin-key-result" key={item.id}>
        <div className="admin-panel-heading"><strong>{item.title}</strong><span>{Number(item.progress)} / {Number(item.target)}</span></div>
        <progress aria-label={item.title} value={Math.min(Number(item.progress), Number(item.target))} max={item.target} />
        <small>{item.manualValue !== null ? 'Manually tracked'
          : [item.metricName ?? 'Approved report count', item.projectName, item.startsOn + ' to ' + item.endsOn].filter(Boolean).join(' · ')}</small>
        {canManage && !editing && <button type="button" onClick={() => setEditing(item)}>Edit key result</button>}
      </article>)}</div>
    </section>)}
  </section>;
}
