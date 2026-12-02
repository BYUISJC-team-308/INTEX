import { useEffect, useState } from 'react';

const endpoint = '/api/admin/reports';
const typeLabels = { visit: 'Project visit', 'people served': 'People served', 'business metrics': 'Business metrics', story: 'Story' };
const labels = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };
const dayInSolomonIslands = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Pacific/Guadalcanal', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

function ConsentForm({ report, busy, onRecord }) {
  const [minor, setMinor] = useState(false);
  return <details className="admin-detail">
    <summary>Record consent</summary>
    <form className="admin-form" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      onRecord({
        photoId: data.get('photo') ? Number(data.get('photo')) : null,
        person: data.get('person'), date: data.get('date'), minor,
        guardian: data.get('guardian') ?? '', guardianConsent: data.has('guardianConsent'),
        given: data.get('permission') === 'given',
      });
    }}>
      <label>Consent applies to<select name="photo">
        <option value="">Whole report or story</option>
        {report.photos.map((id) => <option key={id} value={id}>Photo #{id}</option>)}
      </select></label>
      <label>Person whose consent was requested<input name="person" required maxLength={120} /></label>
      <label>Consent date<input type="date" name="date" required defaultValue={dayInSolomonIslands()} max={dayInSolomonIslands()} /></label>
      <label>Permission<select name="permission"><option value="given">Granted</option><option value="denied">Denied</option></select></label>
      <label className="editor-check"><input type="checkbox" checked={minor} onChange={(event) => setMinor(event.target.checked)} /> Person is a child</label>
      {minor && <>
        <label>Guardian name<input name="guardian" maxLength={120} /></label>
        <label className="editor-check"><input type="checkbox" name="guardianConsent" /> Guardian gave permission</label>
      </>}
      <button type="submit" disabled={busy}>Save consent record</button>
    </form>
  </details>;
}

function ReportForm({ report, options, busy, onSave, onCancel }) {
  const [values, setValues] = useState(() => ({
    clientEntryId: report ? undefined : crypto.randomUUID(), revision: report?.revision,
    projectId: report?.projectId ?? '', type: report?.type ?? 'visit',
    date: report?.date ?? dayInSolomonIslands(), activity: report?.activity ?? '',
    cityKey: report?.cityKey ?? '', categoryIds: report?.categoryIds ?? [],
    note: report?.note ?? '', metrics: Object.fromEntries((report?.metrics ?? []).map(({ id, value }) => [id, value])),
  }));
  const [error, setError] = useState('');
  const update = (name, value) => setValues((current) => ({ ...current, [name]: value }));
  const city = options.cities.find(({ key }) => key === values.cityKey);
  const applicable = options.metrics.filter(({ types }) => types.includes(values.type));

  function submit(event) {
    event.preventDefault();
    if (!values.categoryIds.length) {
      setError('Choose at least one category.');
      return;
    }
    setError('');
    onSave({
      ...values,
      projectId: Number(values.projectId), cityKey: values.cityKey || null,
      metrics: applicable.filter(({ id }) => values.metrics[id] !== '' && values.metrics[id] != null)
        .map(({ id }) => ({ id, value: Number(values.metrics[id]) })),
    });
  }

  return <form className="admin-panel admin-form" onSubmit={submit}>
    <h3>{report ? 'Edit report' : 'Add field report'}</h3>
    <p>{report ? 'Saving sends this report back to Pending for review.' : 'New reports are saved as Pending under your staff account.'}</p>
    {error && <p role="alert">{error}</p>}
    <fieldset className="editor-form-fields" disabled={busy}>
      <label>Project or business
        <select required value={values.projectId} onChange={(event) => {
          const projectId = Number(event.target.value) || '';
          const pillarId = options.projects.find(({ id }) => id === projectId)?.pillarId;
          setValues((current) => ({
            ...current, projectId, categoryIds: current.categoryIds.length || !pillarId ? current.categoryIds : [pillarId],
          }));
        }}>
          <option value="">Choose a project</option>
          {options.projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label>Report type
        <select value={values.type} onChange={(event) => update('type', event.target.value)}>
          {options.types.map((type) => <option key={type} value={type}>{typeLabels[type]}</option>)}
        </select>
      </label>
      <label>Activity or installation
        <input required maxLength={160} value={values.activity} onChange={(event) => update('activity', event.target.value)} />
      </label>
      <label>Report date
        <input type="date" required value={values.date} onChange={(event) => update('date', event.target.value)} />
      </label>
      <label>City or town
        <select required={!report} value={values.cityKey} onChange={(event) => update('cityKey', event.target.value)}>
          <option value="">{report ? 'Keep recorded GPS coordinates' : 'Choose a city or town'}</option>
          {options.cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      {city && <p>City-center coordinates <strong>{city.latitude}, {city.longitude}</strong></p>}
      <fieldset className="editor-form-fields">
        <legend>Categories</legend>
        {options.categories.map(({ id, name }) => <label className="editor-check" key={id}>
          <input type="checkbox" checked={values.categoryIds.includes(id)} onChange={(event) => update('categoryIds',
            event.target.checked ? [...values.categoryIds, id] : values.categoryIds.filter((category) => category !== id))} /> {name}
        </label>)}
      </fieldset>
      {applicable.length > 0 && <fieldset className="editor-form-fields">
        <legend>Measurements (optional)</legend>
        {applicable.map(({ id, name, unit }) => <label key={id}>{name} ({unit})
          <input type="number" min="0" max="9999999999.99" step=".01" value={values.metrics[id] ?? ''}
            onChange={(event) => update('metrics', { ...values.metrics, [id]: event.target.value })} />
        </label>)}
      </fieldset>}
      <label>Notes
        <textarea rows="3" maxLength={4000} value={values.note} onChange={(event) => update('note', event.target.value)} />
      </label>
      <div className="admin-actions">
        <button className="admin-primary" type="submit">Save pending report</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </fieldset>
  </form>;
}

export function FieldReports({ samples }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [form, setForm] = useState(null);
  const [approval, setApproval] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const config = { signal: controller.signal };
    async function load() {
      try {
        const response = await fetch(endpoint, config);
        if (response.status === 503) return setData(null);
        if (response.status === 401) throw new Error('Sign in to see staff reports.');
        if (!response.ok) throw new Error('Field reports could not load.');
        const [queue, options] = await Promise.all([
          response.json(),
          fetch(endpoint + '/options', config).then((result) => {
            if (!result.ok) throw new Error('Report options could not load.');
            return result.json();
          }),
        ]);
        if (!controller.signal.aborted) setData({ queue, options });
      } catch (error) {
        if (!controller.signal.aborted) { setData(null); setMessage(error.message); }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [reload]);

  async function send(method, route, body, success) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(endpoint + route, {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      if (response.status === 409) {
        setApproval(null);
        setMessage('This report changed, or your staff account could not be matched. The list has been refreshed.');
        setLoading(true);
        setReload((value) => value + 1);
        return;
      }
      if (!response.ok) {
        setMessage(response.status === 400
          ? (route.includes('/consents') ? 'Check the consent details. A child needs permission from a named guardian.' : 'Check the report fields and try again.')
          : 'The change could not be saved.');
        return;
      }
      setForm(null);
      setApproval(null);
      setMessage(success);
      setLoading(true);
      setReload((value) => value + 1);
    } catch {
      setMessage('The change could not be confirmed. Refresh before trying again.');
    } finally {
      setBusy(false);
    }
  }

  const queue = data?.queue;
  const options = data?.options;
  return <>
    <div className="admin-section-heading admin-heading-with-action">
      <div><h2>Field Reports</h2>
        {!loading && !data && !message && <p>Shared field review is unavailable. These are sample reports.</p>}
      </div>
      {queue?.canAdd && !form && <button type="button" className="admin-primary" disabled={loading || busy || Boolean(approval)}
        onClick={() => { setForm({}); setMessage(''); }}>Add report</button>}
    </div>
    {message && <p role="status" className="admin-feedback">{message}</p>}
    {queue && form && <ReportForm key={form.report?.id ?? 'new'} report={form.report} options={options} busy={busy}
      onCancel={() => setForm(null)} onSave={(body) => send(form.report ? 'PATCH' : 'POST',
        form.report ? '/' + form.report.id : '', body, 'Report saved as Pending.')} />}
    {loading ? <p role="status">Loading field reports…</p> : queue ? <section className="admin-panel" aria-label="Staff field reports">
      <h3>Reports awaiting review <span className="admin-pill">{queue.pending}</span></h3>
      {!queue.reports.length && <p>No reports have been submitted yet.</p>}
      {queue.reports.map((report) => <details className="admin-detail" key={report.id}>
        <summary>
          <span><strong>{report.activity || report.project}</strong><small>{typeLabels[report.type]} · {report.date}</small></span>
          <span className={report.status === 'pending' ? 'admin-pill admin-pill-pending' : 'admin-pill'}>{labels[report.status]}</span>
        </summary>
        <p><strong>Project</strong> {report.project} · <strong>Recorded by</strong> {report.recorder}</p>
        <p><strong>Location</strong> {options.cities.find(({ key }) => key === report.cityKey)?.name ?? 'Field GPS'} · {Number(report.latitude)}, {Number(report.longitude)}</p>
        <p><strong>Categories</strong> {options.categories.filter(({ id }) => report.categoryIds.includes(id)).map(({ name }) => name).join(', ')}</p>
        <p>{report.note || 'No notes were recorded.'}</p>
        {report.metrics.length > 0 && <ul>{report.metrics.map(({ id, value }) => {
          const metric = options.metrics.find((item) => item.id === id);
          return <li key={id}>{metric?.name ?? 'Measurement'} {value} {metric?.unit}</li>;
        })}</ul>}
        <p><strong>Photos</strong> {report.photos.length
          ? report.photos.map((id) => 'Photo #' + id).join(', ') : 'No photos attached'}</p>
        <p><strong>Consent</strong> {report.consents.length ? '' : 'No consent records'}</p>
        {report.consents.length > 0 && <ul>{report.consents.map((item) => <li key={item.id}>
          {item.person}{item.minor && (' · Guardian ' + (item.guardian ?? 'unrecorded') +
            (item.guardianConsent ? ' (consent recorded)' : ' (consent missing)'))}
          {' · '}{item.photoId ? `Photo #${item.photoId}` : 'Whole report'}{' · '}
          {item.withdrawnAt ? 'Withdrawn' : item.given ? 'Consent recorded' : 'Consent missing'}
          {item.consentedAt && (' · ' + new Intl.DateTimeFormat('sv-SE', {
            timeZone: 'Pacific/Guadalcanal', year: 'numeric', month: '2-digit', day: '2-digit',
          }).format(new Date(item.consentedAt)))}
          {queue.canAdd && item.given && !item.withdrawnAt && <button type="button" disabled={busy} onClick={() => {
            if (window.confirm('Withdraw this consent and remove the associated report from public results?')) {
              send('POST', `/${report.id}/consents/${item.id}/withdraw`, {}, 'Consent withdrawn.');
            }
          }}>Withdraw consent</button>}
        </li>)}</ul>}
        {queue.canAdd && report.status === 'pending' && !form && !approval && <ConsentForm report={report} busy={busy}
          onRecord={(body) => send('POST', `/${report.id}/consents`, body, 'Consent recorded.')} />}
        {queue.canReview && <div className="admin-actions">
          {report.status === 'pending' && <>
            <button type="button" disabled={busy || Boolean(form) || Boolean(approval)} onClick={() => {
              setApproval({ id: report.id, summary: '' });
              setMessage('');
            }}>Approve report</button>
            <button type="button" disabled={busy || Boolean(form) || Boolean(approval)} onClick={() => send('POST', `/${report.id}/review`,
              { decision: 'rejected', revision: report.revision }, 'Report rejected.')}>Reject report</button>
          </>}
          <button type="button" disabled={busy || Boolean(form) || Boolean(approval)} onClick={() => { setForm({ report }); setMessage(''); }}>Edit report</button>
          <button type="button" disabled={busy || Boolean(form) || Boolean(approval)} className="admin-danger" onClick={() => {
            if (window.confirm('Delete this report? It will be removed from the queue and public results.')) {
              send('DELETE', '/' + report.id, { revision: report.revision }, 'Report deleted.');
            }
          }}>Delete report</button>
        </div>}
        {queue.canReview && approval?.id === report.id && <form className="admin-form" onSubmit={(event) => {
          event.preventDefault();
          send('POST', `/${report.id}/review`, {
            decision: 'approved', revision: report.revision, publicMapSummary: approval.summary,
          }, 'Report approved.');
        }}>
          {report.cityKey ? <label>Public map summary (optional)
            <textarea rows="2" maxLength={240} value={approval.summary}
              onChange={(event) => setApproval({ id: report.id, summary: event.target.value })}
              placeholder="Installed a rainwater tank for the community center." />
            <small>Describe the work without names or addresses. If left blank, the map shows the report type.</small>
          </label> : <p>Choose a city in Edit report if this activity should appear on the public map.</p>}
          <div className="admin-actions">
            <button type="submit" className="admin-primary" disabled={busy}>Confirm approval</button>
            <button type="button" disabled={busy} onClick={() => setApproval(null)}>Cancel</button>
          </div>
        </form>}
      </details>)}
    </section> : !message && <section className="admin-panel" aria-label="Sample field reports">
      {samples.map((report) => <details className="admin-detail" key={report.id}>
        <summary><span><strong>{report.title}</strong><small>{report.location} · {report.date}</small></span>
          <span className="admin-pill">{report.status}</span></summary>
        <p>{report.notes}</p>
      </details>)}
    </section>}
  </>;
}
