import { metrics as fieldMetrics } from '../../../server/lib/report-fields.mjs';
import { useEffect, useState } from 'react';
import { readSamplePhoto } from './sampleWebsite.js';
import { staffJsonHeaders } from './staffRequests.js';
import { QueueNotification } from './QueueNotification.jsx';
import { staffDate, staffDateTime } from './staffDates.js';

const endpoint = '/api/admin/reports';
const typeLabels = { visit: 'Visit', 'people served': 'People served', 'business metrics': 'Business metrics', story: 'Story' };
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

function ReportForm({ report, initialDraft, options, busy, onSave, onCancel }) {
  const [values, setValues] = useState(() => ({
    clientEntryId: report ? undefined : crypto.randomUUID(), revision: report?.revision,
    projectId: report?.projectId ?? '', type: report?.type ?? 'visit',
    date: report?.date ?? dayInSolomonIslands(), activity: report?.activity ?? initialDraft?.activity ?? '',
    cityKey: report?.cityKey ?? '', categoryIds: report?.categoryIds ?? [],
    note: report?.note ?? initialDraft?.note ?? '', metrics: Object.fromEntries((report?.metrics ?? []).map(({ id, value }) => [id, value])),
  }));
  const [error, setError] = useState('');
  const update = (name, value) => setValues((current) => ({ ...current, [name]: value }));
  const city = options.cities.find(({ key }) => key === values.cityKey);
  const applicable = options.metrics.filter(({ types }) => types.includes(values.type));

  function submit(event) {
    event.preventDefault();
    if (!values.categoryIds.length) {
      setError('Choose at least one impact pillar.');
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
      <label>Community / location
        <select required={!report} value={values.cityKey} onChange={(event) => update('cityKey', event.target.value)}>
          <option value="">{report ? 'Keep recorded GPS coordinates' : 'Choose a city or town'}</option>
          {options.cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      {city && <p>City-center coordinates <strong>{city.latitude}, {city.longitude}</strong></p>}
      <label>Date of visit
        <input type="date" required value={values.date} onChange={(event) => update('date', event.target.value)} />
      </label>
      <fieldset className="editor-form-fields">
        <legend>Impact pillars</legend>
        {options.categories.map(({ id, name }) => <label className="editor-check" key={id}>
          <input type="checkbox" checked={values.categoryIds.includes(id)} onChange={(event) => update('categoryIds',
            event.target.checked ? [...values.categoryIds, id] : values.categoryIds.filter((category) => category !== id))} /> {name}
        </label>)}
      </fieldset>
      <label>Entry type
        <select value={values.type} onChange={(event) => update('type', event.target.value)}>
          {options.types.map((type) => <option key={type} value={type}>{typeLabels[type]}</option>)}
        </select>
      </label>
      <label>Activity or installation (optional)
        <input maxLength={160} value={values.activity} onChange={(event) => update('activity', event.target.value)} />
      </label>
      {applicable.length > 0 && <fieldset className="editor-form-fields">
        <legend>Measurements (optional)</legend>
        {applicable.map(({ id, name, unit }) => <label key={id}>{name} ({unit})
          <input type="number" min="0" max="9999999999.99" step=".01" value={values.metrics[id] ?? ''}
            onChange={(event) => update('metrics', { ...values.metrics, [id]: event.target.value })} />
        </label>)}
      </fieldset>}
      <label>Visit notes
        <textarea rows="3" maxLength={4000} value={values.note} onChange={(event) => update('note', event.target.value)} />
      </label>
      <div className="admin-actions">
        <button className="admin-primary" type="submit">Save pending report</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </fieldset>
  </form>;
}

const mobileMeasurements = Object.fromEntries(Object.entries(fieldMetrics).map(([key, { label }]) => [key, label]));

function MobileEvidence({ photoCount, consent, story }) {
  if (!photoCount && !story) return null;
  return <>
    <p><strong>{photoCount ? 'Photo consent' : 'Story consent'}</strong> {consent ? 'Confirmed by field staff' : 'Not recorded'}</p>
    {photoCount > 0 && <p><strong>Photo files</strong> {photoCount} {photoCount === 1 ? 'photo' : 'photos'} not uploaded. Publishing photos requires separate permission.</p>}
  </>;
}

function MobileReportActions({ report, options, disabled, onReview }) {
  const [decision, setDecision] = useState(null);
  const hasConsent = !(report.photoCount || report.entryType === 'Story') || report.consent;
  const uniqueMatch = (items, value, key) => {
    const matches = items.filter(({ name }) => name.toLowerCase() === value.toLowerCase());
    return matches.length === 1 ? matches[0][key] : '';
  };

  return <>
    {!decision && <div className="admin-actions">
      <button type="button" disabled={disabled || !options || !hasConsent} onClick={() => setDecision('approved')}>Approve report</button>
      <button type="button" disabled={disabled} onClick={() => setDecision('rejected')}>Deny report</button>
    </div>}
    {!hasConsent && <p>Confirm the missing consent with the submitter before approving this report.</p>}
    {decision && <form className="admin-form" onSubmit={(event) => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      const body = decision === 'approved' ? {
        projectId: Number(values.get('project')), cityKey: values.get('city'), pillarId: Number(values.get('pillar')),
        publicMapSummary: values.get('summary') ?? '',
      } : { reason: values.get('reason') };
      onReview(report.id, { decision, ...body });
    }}>
      {decision === 'rejected' ? <label>Reason for denial
        <textarea name="reason" rows="2" maxLength={500} required disabled={disabled} />
      </label> : <>
        <p>Match the submitted project, community and impact pillar before approving.</p>
        <label>Project or business<select name="project" required disabled={disabled}
          defaultValue={uniqueMatch(options.projects, report.project, 'id')}>
          <option value="">Choose a project</option>
          {options.projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <label>City or town<select name="city" required disabled={disabled}
          defaultValue={uniqueMatch(options.cities, report.community, 'key')}>
          <option value="">Choose a city or town</option>
          {options.cities.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
        </select></label>
        <label>Impact pillar<select name="pillar" required disabled={disabled}
          defaultValue={uniqueMatch(options.categories, report.pillar, 'id')}>
          <option value="">Choose an impact pillar</option>
          {options.categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        {report.entryType !== 'Story' && <label>Public map summary (optional)
          <textarea name="summary" rows="2" maxLength={240} disabled={disabled} />
          <small>Describe the work without names or addresses. If left blank, the map shows the report type.</small>
        </label>}
      </>}
      <div className="admin-actions">
        <button type="submit" className="admin-primary" disabled={disabled}>{decision === 'approved' ? 'Confirm approval' : 'Confirm denial'}</button>
        <button type="button" disabled={disabled} onClick={() => setDecision(null)}>Cancel</button>
      </div>
    </form>}
  </>;
}

function MobileReportQueue({ page, offset, loading, onPage, options, canReview, disabled, onReview, past }) {
  if (page === null) return <p role="status">Field Notes reports could not load. Refresh to try again.</p>;
  if (!page || (!page.reports.length && !offset)) return null;

  return <section className="admin-panel" aria-labelledby="mobile-report-heading">
    <h3 id="mobile-report-heading">{past ? 'Denied Field Notes reports' : 'Reports from Field Notes'}</h3>
    {page.reports.map((report) => <details className="admin-detail" key={report.id}>
      <summary>
        <span><strong>{report.project}</strong><small>{report.entryType} · {report.visitDate}</small></span>
        <span className={past ? 'admin-pill' : 'admin-pill admin-pill-pending'}>{past ? 'Denied' : 'Pending'}</span>
      </summary>
      <p><strong>Field Notes report ID</strong> {report.id}</p>
      <p><strong>Community / location</strong> {report.community} · <strong>Impact pillar</strong> {report.pillar}{report.otherPillar ? ' · ' + report.otherPillar : ''}</p>
      {Number.isFinite(report.coordinates?.latitude) && Number.isFinite(report.coordinates?.longitude) &&
        <p><strong>Submitted GPS</strong> {report.coordinates.latitude.toFixed(5)}, {report.coordinates.longitude.toFixed(5)}</p>}
      <p><strong>Synced</strong> {staffDateTime.format(new Date(report.receivedAt))} (Solomon Islands time)</p>
      {report.notes && <p><strong>Visit notes</strong> {report.notes}</p>}
      {Object.entries(mobileMeasurements).map(([key, label]) => report[key] && <p key={key}><strong>{label}</strong> {report[key]}</p>)}
      <MobileEvidence photoCount={report.photoCount} consent={report.consent} story={report.entryType === 'Story'} />
      {report.denialReason && <p><strong>Reason for denial</strong> {report.denialReason}</p>}
      {!past && canReview && <MobileReportActions report={report} options={options} disabled={disabled} onReview={onReview} />}
    </details>)}
    {(offset > 0 || page.next !== null) && <div className="admin-actions">
      <button type="button" disabled={loading || offset === 0} onClick={() => onPage(Math.max(0, offset - 25))}>Previous mobile reports</button>
      <button type="button" disabled={loading || page.next === null} onClick={() => onPage(page.next)}>More mobile reports</button>
    </div>}
  </section>;
}

export function FieldReports({ samples, initialDraft, onPost, csrfToken }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [form, setForm] = useState(initialDraft ? {} : null);
  const [approval, setApproval] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [view, setView] = useState('pending');
  const [sort, setSort] = useState('recent');
  const [offset, setOffset] = useState(0);
  const [mobileOffset, setMobileOffset] = useState(0);
  const [mobileQueue, setMobileQueue] = useState();
  const [mobileLoading, setMobileLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [wholeQueue, setWholeQueue] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const config = { signal: controller.signal };
    async function load() {
      try {
        const response = await fetch(endpoint + '?' + new URLSearchParams({ view, sort, offset }), config);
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
  }, [reload, view, sort, offset]);

  useEffect(() => {
    const controller = new AbortController();
    setMobileLoading(true);
    const mobileView = view === 'pending' ? 'pending' : 'rejected';
    fetch(endpoint + '/mobile?' + new URLSearchParams({ offset: mobileOffset, view: mobileView }), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Mobile report queue unavailable');
        return response.json();
      })
      .then((page) => { if (!controller.signal.aborted) setMobileQueue(page); })
      .catch(() => { if (!controller.signal.aborted) setMobileQueue(null); })
      .finally(() => { if (!controller.signal.aborted) setMobileLoading(false); });
    return () => controller.abort();
  }, [mobileOffset, reload, view]);

  function changeList(nextView, nextSort = 'recent', nextOffset = 0) {
    setLoading(true);
    setSelected([]);
    setWholeQueue(null);
    setView(nextView);
    setSort(nextSort);
    setOffset(nextOffset);
    if (nextView !== view) {
      setMobileQueue(undefined);
      setMobileOffset(0);
    }
  }

  async function send(method, route, body, success, mobileReview = false) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(endpoint + route, {
        method, headers: staffJsonHeaders(csrfToken), body: JSON.stringify(body),
      });
      if (response.status === 409) {
        setApproval(null);
        setSelected([]);
        setWholeQueue(null);
        setMessage('This report changed, or your staff account could not be matched. The list has been refreshed.');
        setLoading(true);
        setReload((value) => value + 1);
        return;
      }
      if (!response.ok) {
        if (mobileReview && response.status === 422) {
          const { field } = await response.json();
          setMessage(field
            ? `${mobileMeasurements[field] ?? 'A measurement'} could not be carried into this report type. Check the value with the submitter.`
            : 'Confirm the missing consent with the submitter before approving this report.');
          return;
        }
        if (mobileReview && body.decision === 'rejected' && response.status === 400) {
          setMessage('Enter a reason for denying this report.');
          return;
        }
        setMessage(response.status === 400
          ? (route.includes('/consents') ? 'Check the consent details. A child needs permission from a named guardian.' : 'Check the report fields and try again.')
          : 'The change could not be saved.');
        return;
      }
      if (mobileReview) changeList('past');
      setForm(null);
      setApproval(null);
      setSelected([]);
      setWholeQueue(null);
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
  const isPending = view === 'pending';
  const location = (report) => options.cities.find(({ key }) => key === report.cityKey)?.name;
  const selectedCount = wholeQueue?.length ?? selected.length;
  const showMobileQueue = view !== 'approved' && Boolean(queue || mobileQueue?.reports?.length);
  const emptyMessage = isPending ? 'No web reports are waiting for review.'
    : view === 'past' ? 'No past reports yet.' : `No ${view} reports yet.`;

  async function selectQueue() {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(endpoint + '/pending-selection');
      if (!response.ok) throw new Error(response.status === 422 ? 'There are too many reports to select at once. Review them page by page.'
        : 'The pending reports could not be selected.');
      const { reports } = await response.json();
      setWholeQueue(reports);
      setSelected(reports.map(({ id }) => id));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function attach(event, report) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      const photo = await readSamplePhoto(file);
      await send('POST', `/${report.id}/photos`, { image: photo.src }, 'Photo attached to the report.');
    } catch (error) {
      setMessage(error.message);
    }
  }

  function makePost(report) {
      const eligible = (records) => records.length > 0
        && records.every((item) => item.given && !item.withdrawnAt && (!item.minor || item.guardianConsent));
      const photos = eligible(report.consents.filter((item) => !item.photoId)) ? (report.viewablePhotos ?? [])
        .filter((id) => eligible(report.consents.filter((item) => item.photoId === id))) : [];
      const images = photos.map((id) => ({
        id: crypto.randomUUID(), src: `${endpoint}/${report.id}/photos/${id}?forPost=1`, alt: '', consent: [],
      }));
      onPost({
        title: report.activity || report.project, body: [
          report.publicSummary || report.activity || report.project, report.date,
        ].filter(Boolean).join('\n'), location: location(report), images, consent: [], sourceReportId: report.id,
      });
  }

  return <>
    <div className="admin-section-heading admin-heading-with-action">
      <div><h2>Field Reports</h2>
        {!loading && !data && !message && <p>Shared field review is unavailable.{samples && ' These are sample reports.'}</p>}
      </div>
      {queue?.canAdd && !form && <button type="button" className="admin-primary" disabled={loading || busy || Boolean(approval)}
        onClick={() => { setForm({}); setMessage(''); }}>Add report</button>}
    </div>
    <div className="admin-subnav" aria-label="Report queues">
      <QueueNotification count={queue || mobileQueue ? (queue?.pending ?? 0) + (mobileQueue?.pending ?? 0) : undefined} aria-pressed={view === 'pending'} disabled={view === 'pending' || Boolean(form || approval)}
        onClick={() => changeList('pending')}>Reports awaiting review</QueueNotification>
      <button type="button" aria-pressed={!isPending} disabled={!isPending || Boolean(form || approval)}
        onClick={() => changeList('past')}>Past reports</button>
      {showMobileQueue && <button type="button" disabled={busy || loading || mobileLoading || Boolean(form || approval)}
        onClick={() => {
          setLoading(true);
          setSelected([]);
          setWholeQueue(null);
          setOffset(0);
          setMobileOffset(0);
          setReload((value) => value + 1);
        }}>Refresh reports</button>}
    </div>
    {message && <p role="status" className="admin-feedback">{message}</p>}
    {queue && form && <ReportForm key={form.report?.id ?? 'new'} report={form.report}
      initialDraft={form.report ? null : initialDraft} options={options} busy={busy}
      onCancel={() => setForm(null)} onSave={(body) => send(form.report ? 'PATCH' : 'POST',
        form.report ? '/' + form.report.id : '', body, 'Report saved as Pending.')} />}
    {showMobileQueue && <MobileReportQueue page={mobileQueue} offset={mobileOffset}
      loading={mobileLoading} onPage={setMobileOffset} options={options} canReview={queue?.canReview}
      disabled={busy || loading || Boolean(form || approval)} past={!isPending}
      onReview={(id, body) => send('POST', '/mobile/' + encodeURIComponent(id) + '/review',
        body, body.decision === 'approved' ? 'Report approved.' : 'Report denied.', true)} />}
    {loading ? <p role="status">Loading field reports…</p> : queue ? <section className="admin-panel" aria-label="Staff field reports">
      <div className="admin-panel-heading">
        <h3>{isPending ? 'Reports awaiting review' : 'Past reports'}</h3>
        {!isPending && <div className="admin-actions">
          <label>Review status <select value={view} disabled={busy || Boolean(form)}
            onChange={(event) => changeList(event.target.value, sort)}>
            <option value="past">All past reports</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select></label>
          <label>Sort by <select value={sort} disabled={busy || Boolean(form)} onChange={(event) => changeList(view, event.target.value)}>
            <option value="recent">Most recent</option><option value="name">Name</option><option value="location">Location</option>
            <option value="date">Report date</option><option value="creator">Creator</option>
          </select></label>
        </div>}
      </div>
      {view === 'pending' && queue.canReview && queue.reports.length > 0 && <div className="admin-actions admin-bulk">
        <label><input type="checkbox" checked={queue.reports.every(({ id }) => selected.includes(id))} disabled={busy || Boolean(form || approval)}
          onChange={(event) => { setWholeQueue(null); setSelected(event.target.checked ? queue.reports.map(({ id }) => id) : []); }} />
          {queue.next !== null || offset ? 'Select all on this page' : 'Select all matched and staff reports'}</label>
        {queue.pending > 50 && !wholeQueue && <button type="button" disabled={busy || Boolean(form || approval)}
          onClick={selectQueue}>Select all {queue.pending} pending reports</button>}
        <button className="admin-primary" type="button" disabled={!selectedCount || busy || Boolean(form || approval)} onClick={() => {
          if (!window.confirm(`Approve ${selectedCount} selected reports? Check any public summaries individually first.`)) return;
          const items = wholeQueue ?? queue.reports.filter(({ id }) => selected.includes(id)).map(({ id, revision }) => ({ id, revision }));
          send('POST', '/review-batch', { reports: items }, `${selectedCount} reports approved.`);
        }}>Approve selected ({selectedCount})</button>
      </div>}
      {!queue.reports.length && (isPending || !showMobileQueue || !mobileQueue?.reports?.length) && <p>{emptyMessage}</p>}
      {queue.reports.map((report) => <div className="admin-report-row" key={report.id}>
        {view === 'pending' && queue.canReview && <input className="admin-report-checkbox" type="checkbox"
          aria-label={`Select ${report.activity || report.project} (report ${report.id})`} disabled={busy || Boolean(form || approval)}
          checked={selected.includes(report.id)} onChange={(event) => {
            if (wholeQueue) setWholeQueue(event.target.checked ? [...wholeQueue, { id: report.id, revision: report.revision }]
              : wholeQueue.filter(({ id }) => id !== report.id));
            setSelected(event.target.checked ? [...selected, report.id] : selected.filter((id) => id !== report.id));
          }} />}
        <details className="admin-detail" id={'staff-report-' + report.id}>
        <summary>
          <span><strong>{report.activity || report.project}</strong><small>{typeLabels[report.type]} · <time dateTime={report.date}>{staffDate.format(new Date(report.date))}</time></small></span>
          <span className={report.status === 'pending' ? 'admin-pill admin-pill-pending' : 'admin-pill'}>{labels[report.status]}</span>
        </summary>
        <p><strong>Project</strong> {report.project} · <strong>Recorded by</strong> {report.recorder}</p>
        {report.submittedAt && <p><strong>Submitted</strong>{' '}
          <time dateTime={report.submittedAt}>{staffDateTime.format(new Date(report.submittedAt))}</time> Solomon Islands time</p>}
        {report.mobileSource && <p><strong>Field Notes submission</strong> {report.mobileReportId}<br />
          {report.mobileSource.project} · {report.mobileSource.community} · {report.mobileSource.pillar}
          {report.submittedOtherPillar ? ' · ' + report.submittedOtherPillar : ''}
          {Number.isFinite(report.submittedCoordinates?.latitude) && Number.isFinite(report.submittedCoordinates?.longitude) &&
            <><br />Submitted GPS {report.submittedCoordinates.latitude.toFixed(5)}, {report.submittedCoordinates.longitude.toFixed(5)}</>}
        </p>}
        {report.mobileSource && <MobileEvidence photoCount={report.mobilePhotoCount} consent={report.mobileConsent}
          story={report.type === 'story'} />}
        <p><strong>Location</strong> {location(report) ?? 'Field GPS'} · {Number(report.latitude)}, {Number(report.longitude)}</p>
        <p><strong>Categories</strong> {options.categories.filter(({ id }) => report.categoryIds.includes(id)).map(({ name }) => name).join(', ')}</p>
        <p>{report.note || 'No notes were recorded.'}</p>
        {report.metrics.length > 0 && <ul>{report.metrics.map(({ id, value }) => {
          const metric = options.metrics.find((item) => item.id === id);
          return <li key={id}>{metric?.name ?? 'Measurement'} {value} {metric?.unit}</li>;
        })}</ul>}
        <p><strong>Photos</strong> {report.photos.length
          ? report.photos.map((id) => 'Photo #' + id).join(', ') : 'No photos attached'}</p>
        {report.viewablePhotos?.length > 0 && <div className="admin-report-photos">{report.viewablePhotos.map((id) =>
          <img key={id} src={`${endpoint}/${report.id}/photos/${id}`} loading="lazy" alt={`Attachment ${id}`} />)}</div>}
        {queue.canAdd && report.status === 'pending' && <label className="admin-photo-upload">Attach a photo
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => attach(event, report)} /></label>}
        <p><strong>{report.mobileSource ? 'Publication consent' : 'Consent'}</strong> {report.consents.length ? '' : 'No consent records'}</p>
        {report.consents.length > 0 && <ul>{report.consents.map((item) => <li key={item.id}>
          {item.person}{item.minor && (' · Guardian ' + (item.guardian ?? 'unrecorded') +
            (item.guardianConsent ? ' (consent recorded)' : ' (consent missing)'))}
          {' · '}{item.photoId ? `Photo #${item.photoId}` : 'Whole report'}{' · '}
          {item.withdrawnAt ? 'Withdrawn' : item.given ? 'Consent recorded' : 'Consent missing'}
          {item.consentedAt && (' · ' + staffDate.format(new Date(item.consentedAt)))}
          {queue.canAdd && item.given && !item.withdrawnAt && <button type="button" disabled={busy} onClick={() => {
            if (window.confirm('Withdraw this consent and remove the associated report from public results?')) {
              send('POST', `/${report.id}/consents/${item.id}/withdraw`, {}, 'Consent withdrawn.');
            }
          }}>Withdraw consent</button>}
        </li>)}</ul>}
        {queue.canAdd && report.status === 'pending' && !form && !approval && <ConsentForm report={report} busy={busy}
          onRecord={(body) => send('POST', `/${report.id}/consents`, body, 'Consent recorded.')} />}
        {queue.canReview && <div className="admin-actions">
          {report.status === 'approved' && <button type="button" disabled={busy || Boolean(form || approval)}
            onClick={() => makePost(report)}>Draft website post</button>}
          {report.status === 'pending' && <>
            <button type="button" disabled={busy || Boolean(form) || Boolean(approval)} onClick={() => {
              setApproval({ id: report.id, summary: '' });
              setMessage('');
            }}>Approve report</button>
            <button type="button" disabled={busy || Boolean(form) || Boolean(approval)} onClick={() => {
              if (window.confirm('Reject this report? It will move to Past reports and stay out of public results.')) {
                send('POST', `/${report.id}/review`, { decision: 'rejected', revision: report.revision }, 'Report rejected.');
              }
            }}>Reject report</button>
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
      </details></div>)}
      {(offset > 0 || queue.next !== null) && <div className="admin-actions admin-pagination">
        <button type="button" disabled={!offset || Boolean(form || approval)} onClick={() => changeList(view, sort, offset - 50)}>Previous</button>
        <button type="button" disabled={queue.next === null || Boolean(form || approval)} onClick={() => changeList(view, sort, queue.next)}>Next</button>
      </div>}
    </section> : !message && samples && <section className="admin-panel" aria-label="Sample field reports">
      {samples.map((report) => <details className="admin-detail" key={report.id}>
        <summary><span><strong>{report.title}</strong><small>{report.location} · {report.date}</small></span>
          <span className="admin-pill">{report.status}</span></summary>
        <p>{report.notes}</p>
      </details>)}
    </section>}
  </>;
}
