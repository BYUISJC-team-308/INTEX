import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import { metrics as fieldMetrics } from '../../../server/lib/report-fields.mjs';
import { useEffect, useState } from 'react';
import { readSamplePhoto } from './sampleWebsite.js';
import { staffJsonHeaders } from './staffRequests.js';
import { QueueNotification } from './QueueNotification.jsx';
import { staffDate, staffDateTime } from './staffDates.js';

const endpoint = '/api/admin/reports';
const typeLabels = { visit: 'Visit', 'people served': 'People served', 'business metrics': 'Business metrics', story: 'Story' };
const labels = { pending: 'Pending', approved: 'Approved', rejected: 'Denied' };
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

function ReportForm({ report, initialDraft, options, busy, onSave, onCancel, onAttach }) {
  const [values, setValues] = useState(() => ({
    clientEntryId: report ? undefined : crypto.randomUUID(),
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
      ...values, revision: report?.revision,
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
      {report?.status === 'pending' && <label className="admin-photo-upload">Attach a photo
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onAttach} />
      </label>}
      <div className="admin-actions">
        <button className="admin-primary" type="submit">Save pending report</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </fieldset>
  </form>;
}

const mobileMeasurements = Object.fromEntries(Object.entries(fieldMetrics).map(([key, { label }]) => [key, label]));

function ReportCard({ id, title, subtitle, status, children }) {
  return <details id={id} className="admin-report-card">
    <summary>
      <span className="admin-report-title"><strong>{title}</strong><small>{subtitle}</small></span>
      <span className={status === 'pending' ? 'admin-pill admin-pill-pending' : 'admin-pill'}>{labels[status] ?? status}</span>
    </summary>
    <div className="admin-report-body">{children}</div>
  </details>;
}

function ReportFact({ label, children }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

function ReportNotes({ children }) {
  return <p className="admin-report-notes">{children || 'No notes were recorded.'}</p>;
}

function ReportPhoto({ label, src }) {
  const [failed, setFailed] = useState(false);
  return <figure className="admin-report-photo">
    {failed ? <p role="status">This photo could not be loaded.</p> : (
      <img src={src} loading="lazy" alt={label} onError={() => setFailed(true)} />
    )}
    <figcaption>
      {failed ? <button type="button" onClick={() => setFailed(false)}>Retry {label.toLowerCase()}</button> : (
        <AdminNavigationButton to={src} newTab>Open {label.toLowerCase()} at full size</AdminNavigationButton>
      )}
    </figcaption>
  </figure>;
}

function MobileEvidence({ reportId, photoCount, consent, story, slots = [], canReview, expectsPhotos }) {
  if (!photoCount && !story) return null;
  const missing = Math.max(0, photoCount - slots.length);
  return <>
    <p><strong>{photoCount ? 'Photo consent' : 'Story consent'}</strong> {consent ? 'Confirmed by field staff' : 'Not recorded'}</p>
    {photoCount > 0 && <section className="admin-report-evidence" aria-label="Submitted photos">
      <h4>Submitted photos</h4>
      <p>{slots.length} of {photoCount} received.</p>
      {missing > 0 && <p>{expectsPhotos ? 'Waiting for Field Notes to finish uploading the photos.'
        : 'Field Notes sent the photo count, but some photo files are missing.'}
        {' '}Ask the submitter to reopen Field Notes on the original device while connected, then refresh reports.</p>}
      {!consent && <p>Photo consent is required to display these photos.</p>}
      {canReview && consent && slots.length > 0 && <div className="admin-report-photos">
        {slots.map((position) => <ReportPhoto key={position} label={'Photo ' + position}
          src={endpoint + '/mobile/' + encodeURIComponent(reportId) + '/photos/' + position} />)}
      </div>}
    </section>}
  </>;
}

function ReportReviewActions({ disabled, waitingForPhotos = false, onReview }) {
  return <>
    <button type="button" className="admin-primary" disabled={disabled || waitingForPhotos} onClick={() => onReview('approved')}>Approve report</button>
    <button type="button" disabled={disabled} onClick={() => onReview('rejected')}>Deny report</button>
  </>;
}

function ConflictVersionCard({ heading, project, community, visitDate, pillar, otherPillar, entryType, notes, peopleServed, employees, hours, revenue }) {
  return <div className="admin-detail" style={{ padding: '0.75rem' }}>
    <p><strong>{heading}</strong></p>
    <p><strong>Project</strong> {project} · <strong>Community</strong> {community}</p>
    <p><strong>Visit date</strong> {visitDate} · <strong>Type</strong> {entryType} · <strong>Pillar</strong> {pillar}</p>
    {pillar === 'Other' && otherPillar && <p><strong>Other pillar</strong> {otherPillar}</p>}
    {notes && <p><strong>Notes</strong> {notes}</p>}
    {peopleServed && <p><strong>People served</strong> {peopleServed}</p>}
    {employees && <p><strong>Employees</strong> {employees}</p>}
    {hours && <p><strong>Hours</strong> {hours}</p>}
    {revenue && <p><strong>Revenue</strong> {revenue}</p>}
  </div>;
}

function MobileConflictQueue({ conflicts, canReview, disabled, onResolve }) {
  if (!conflicts?.length) return null;

  return <section className="admin-panel" aria-labelledby="mobile-conflict-heading">
    <h3 id="mobile-conflict-heading">Offline edit conflicts ({conflicts.length})</h3>
    <p>Two offline versions were synced with the same report ID. Review both versions and choose which one to keep.</p>
    {conflicts.map((conflict) => <details className="admin-detail" key={conflict.conflictId} open>
      <summary>
        <span><strong>{conflict.existingProject}</strong><small>Report ID: {conflict.reportId} · {staffDateTime.format(new Date(conflict.receivedAt))}</small></span>
        <span className="admin-pill admin-pill-pending">Needs resolution</span>
      </summary>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(15rem, 1fr))', gap: '0.75rem', marginTop: '0.75rem' }}>
        <ConflictVersionCard
          heading="Existing version in queue"
          project={conflict.existingProject}
          community={conflict.existingCommunity}
          visitDate={conflict.existingVisitDate}
          pillar={conflict.existingPillar}
          otherPillar={conflict.existingOtherPillar}
          entryType={conflict.existingEntryType}
          notes={conflict.existingNotes}
          peopleServed={conflict.existingPeopleServed}
          employees={conflict.existingEmployees}
          hours={conflict.existingHours}
          revenue={conflict.existingRevenue}
        />
        <ConflictVersionCard
          heading="Incoming offline version"
          project={conflict.incomingProject}
          community={conflict.incomingCommunity}
          visitDate={conflict.incomingVisitDate}
          pillar={conflict.incomingPillar}
          otherPillar={conflict.incomingOtherPillar}
          entryType={conflict.incomingEntryType}
          notes={conflict.incomingNotes}
          peopleServed={conflict.incomingPeopleServed}
          employees={conflict.incomingEmployees}
          hours={conflict.incomingHours}
          revenue={conflict.incomingRevenue}
        />
      </div>
      {canReview && <div className="admin-actions" style={{ marginTop: '0.75rem' }}>
        <button type="button" disabled={disabled} onClick={() => onResolve(conflict.conflictId, 'keep_existing')}>Keep existing version</button>
        <button className="admin-primary" type="button" disabled={disabled} onClick={() => onResolve(conflict.conflictId, 'use_incoming')}>Use incoming version</button>
      </div>}
    </details>)}
  </section>;
}

function MobileReportQueue({ page, offset, loading, onPage, canReview, disabled, onReview, past }) {
  if (page === null) return <p role="status">Field Notes reports could not load. Refresh to try again.</p>;
  if (!page || (!page.reports.length && !offset)) return null;

  return <section className="admin-panel" aria-labelledby="mobile-report-heading">
    <h3 id="mobile-report-heading">{past ? 'Field Notes review history' : 'Reports from Field Notes'}</h3>
    {page.reports.map((report) => <ReportCard key={report.id} title={report.project} status={report.status}
      subtitle={<>{report.entryType} · <time dateTime={report.visitDate}>{staffDate.format(new Date(report.visitDate))}</time>
        {report.photoCount > 0 && ` · ${report.mobilePhotos.length}/${report.photoCount} photos received`}</>}>
      <ReportNotes>{report.notes}</ReportNotes>
      <dl className="admin-report-facts" aria-label="Report details">
        <ReportFact label="Community / location">{report.community}</ReportFact>
        <ReportFact label="Impact pillar">{report.pillar}{report.otherPillar && ' · ' + report.otherPillar}</ReportFact>
        {Object.entries(mobileMeasurements).map(([key, label]) => report[key] && <ReportFact key={key} label={label}>{report[key]}</ReportFact>)}
      </dl>
      <MobileEvidence reportId={report.id} slots={report.mobilePhotos} canReview={canReview}
        photoCount={report.photoCount} consent={report.consent} story={report.entryType === 'Story'} expectsPhotos={report.expectsPhotos} />
      {report.status === 'approved' && <p>This report is approved for staff records only.</p>}
      {report.denialReason && <p><strong>Reason for denial</strong> {report.denialReason}</p>}
      <details className="crm-disclosure admin-report-metadata">
        <summary>Submission details</summary>
        <div className="crm-disclosure-body">
          <p><strong>Field Notes report ID</strong> {report.id}</p>
          <p><strong>Synced</strong> {staffDateTime.format(new Date(report.receivedAt))} (Solomon Islands time)</p>
          {Number.isFinite(report.coordinates?.latitude) && Number.isFinite(report.coordinates?.longitude) &&
            <p><strong>Submitted GPS</strong> {report.coordinates.latitude.toFixed(5)}, {report.coordinates.longitude.toFixed(5)}</p>}
        </div>
      </details>
      {!past && canReview && <div className="admin-actions admin-report-actions">
        <ReportReviewActions disabled={disabled} waitingForPhotos={report.expectsPhotos && report.mobilePhotos.length < report.photoCount} onReview={(decision) => onReview(report.id, decision)} />
      </div>}
    </ReportCard>)}
    {(offset > 0 || page.next !== null) && <div className="admin-actions">
      <button type="button" disabled={disabled || loading || offset === 0} onClick={() => onPage(Math.max(0, offset - 25))}>Previous mobile reports</button>
      <button type="button" disabled={disabled || loading || page.next === null} onClick={() => onPage(page.next)}>More mobile reports</button>
    </div>}
  </section>;
}

export function FieldReports({ samples, initialDraft, onPost, csrfToken, preview = false }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [form, setForm] = useState(initialDraft ? {} : null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [view, setView] = useState('pending');
  const [sort, setSort] = useState('recent');
  const [offset, setOffset] = useState(0);
  const [mobileOffset, setMobileOffset] = useState(0);
  const [mobileQueue, setMobileQueue] = useState();
  const [mobileConflicts, setMobileConflicts] = useState([]);
  const [mobileLoading, setMobileLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [wholeQueue, setWholeQueue] = useState(null);

  useEffect(() => {
    if (preview) {
      setLoading(false);
      return undefined;
    }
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
  }, [preview, reload, view, sort, offset]);

  useEffect(() => {
    if (preview) {
      setMobileQueue(null);
      setMobileConflicts([]);
      setMobileLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setMobileLoading(true);
    fetch(endpoint + '/mobile?' + new URLSearchParams({ offset: mobileOffset, view }), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Mobile report queue unavailable');
        return response.json();
      })
      .then((page) => { if (!controller.signal.aborted) setMobileQueue(page); })
      .catch(() => { if (!controller.signal.aborted) setMobileQueue(null); })
      .finally(() => { if (!controller.signal.aborted) setMobileLoading(false); });
    if (view === 'pending') {
      fetch(endpoint + '/mobile/conflicts', { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : { conflicts: [] }))
        .then((result) => { if (!controller.signal.aborted) setMobileConflicts(result.conflicts ?? []); })
        .catch(() => { if (!controller.signal.aborted) setMobileConflicts([]); });
    } else {
      setMobileConflicts([]);
    }
    return () => controller.abort();
  }, [preview, mobileOffset, reload, view]);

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

  async function send(method, route, body, success, moveToPast = false) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(endpoint + route, {
        method, headers: staffJsonHeaders(csrfToken), body: JSON.stringify(body),
      });
      if (response.status === 409) {
        setSelected([]);
        setWholeQueue(null);
        const conflict = await response.json().catch(() => ({}));
        setMessage(conflict.error === 'photos_still_syncing'
          ? 'Photos are still syncing. Refresh the reports when the upload finishes.'
          : 'This report changed, or your staff account could not be matched. The list has been refreshed.');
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
      if (moveToPast) changeList('past');
      setForm(null);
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
  const showMobileQueue = Boolean(queue || mobileQueue?.reports?.length);
  const canReviewMobile = mobileQueue?.canReview ?? queue?.canReview;
  const emptyMessages = {
    pending: 'No web reports are waiting for review.',
    past: 'No past reports yet.',
    approved: 'No approved reports yet.',
    rejected: 'No denied reports yet.',
  };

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
    if (!file || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const photo = await readSamplePhoto(file);
      const response = await fetch(`${endpoint}/${report.id}/photos`, {
        method: 'POST', headers: staffJsonHeaders(csrfToken),
        body: JSON.stringify({ image: photo.src, revision: report.revision }),
      });
      if (response.status === 409) throw new Error('The report changed. Reopen the editor before attaching a photo.');
      if (!response.ok) throw new Error('The photo could not be attached.');
      const { revision } = await response.json();
      setForm({ report: { ...report, revision } });
      setSelected([]);
      setWholeQueue(null);
      setMessage('Photo attached to the report.');
      setReload((value) => value + 1);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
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
      {queue?.canAdd && !form && <button type="button" className="admin-primary" disabled={loading || busy}
        onClick={() => { setForm({}); setMessage(''); }}>Add report</button>}
    </div>
    <div className="admin-subnav" aria-label="Report queues">
      <QueueNotification count={queue || mobileQueue ? (queue?.pending ?? 0) + (mobileQueue?.pending ?? 0) : undefined} aria-pressed={view === 'pending'} disabled={view === 'pending' || busy || Boolean(form)}
        onClick={() => changeList('pending')}>Reports awaiting review</QueueNotification>
      <button type="button" aria-pressed={!isPending} disabled={!isPending || busy || Boolean(form)}
        onClick={() => changeList('past')}>Past reports</button>
      {showMobileQueue && <button type="button" disabled={busy || loading || mobileLoading || Boolean(form)}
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
      onAttach={(event) => attach(event, form.report)}
      onCancel={() => setForm(null)} onSave={(body) => send(form.report ? 'PATCH' : 'POST',
        form.report ? '/' + form.report.id : '', body, 'Report saved as Pending.')} />}
    {isPending && <MobileConflictQueue conflicts={mobileConflicts} canReview={canReviewMobile}
      disabled={busy || loading || Boolean(form)}
      onResolve={(conflictId, choice) => send('POST', `/mobile/conflicts/${conflictId}/resolve`,
        { choice }, choice === 'use_incoming' ? 'Updated report with incoming offline version.' : 'Kept existing report version.')} />}
    {showMobileQueue && <MobileReportQueue page={mobileQueue} offset={mobileOffset}
      loading={mobileLoading} onPage={setMobileOffset} canReview={canReviewMobile}
      disabled={busy || mobileLoading || Boolean(form)} past={!isPending}
      onReview={(id, decision) => send('POST', '/mobile/' + encodeURIComponent(id) + '/review',
        { decision }, decision === 'approved' ? 'Report approved.' : 'Report denied.', true)} />}
    {loading ? <p role="status">Loading field reports…</p> : queue ? <section className="admin-panel" aria-label="Staff field reports">
      <div className="admin-panel-heading">
        <h3>{isPending ? 'Reports awaiting review' : 'Past reports'}</h3>
        {!isPending && <div className="admin-actions">
          <label>Review status <select value={view} disabled={busy || Boolean(form)}
            onChange={(event) => changeList(event.target.value, sort)}>
            <option value="past">All past reports</option>
            <option value="approved">Approved</option>
            <option value="rejected">Denied</option>
          </select></label>
          <label>Sort by <select value={sort} disabled={busy || Boolean(form)} onChange={(event) => changeList(view, event.target.value)}>
            <option value="recent">Most recent</option><option value="name">Project title</option><option value="location">Location</option>
            <option value="date">Report date</option><option value="creator">Creator</option>
          </select></label>
        </div>}
      </div>
      {view === 'pending' && queue.canReview && queue.reports.length > 0 && <div className="admin-actions admin-bulk">
        <label><input type="checkbox" checked={queue.reports.every(({ id }) => selected.includes(id))} disabled={busy || Boolean(form)}
          onChange={(event) => { setWholeQueue(null); setSelected(event.target.checked ? queue.reports.map(({ id }) => id) : []); }} />
          {queue.next !== null || offset ? 'Select all on this page' : 'Select all matched and staff reports'}</label>
        {queue.pending > 50 && !wholeQueue && <button type="button" disabled={busy || Boolean(form)}
          onClick={selectQueue}>Select all {queue.pending} pending reports</button>}
        <button className="admin-primary" type="button" disabled={!selectedCount || busy || Boolean(form)} onClick={() => {
          const items = wholeQueue ?? queue.reports.filter(({ id }) => selected.includes(id)).map(({ id, revision }) => ({ id, revision }));
          send('POST', '/review-batch', { reports: items }, `${selectedCount} reports approved.`, true);
        }}>Approve selected ({selectedCount})</button>
      </div>}
      {!queue.reports.length && (isPending || (!mobileLoading && !mobileQueue?.reports?.length)) && <p>{emptyMessages[view]}</p>}
      {queue.reports.map((report) => <div className="admin-report-row" key={report.id}>
        {view === 'pending' && queue.canReview && <input className="admin-report-checkbox" type="checkbox"
          aria-label={`Select ${report.title} (report ${report.id})`} disabled={busy || Boolean(form)}
          checked={selected.includes(report.id)} onChange={(event) => {
            if (wholeQueue) setWholeQueue(event.target.checked ? [...wholeQueue, { id: report.id, revision: report.revision }]
              : wholeQueue.filter(({ id }) => id !== report.id));
            setSelected(event.target.checked ? [...selected, report.id] : selected.filter((id) => id !== report.id));
          }} />}
        <ReportCard id={'staff-report-' + report.id} title={report.title} status={report.status}
          subtitle={<>{typeLabels[report.type]} · <time dateTime={report.date}>{staffDate.format(new Date(report.date))}</time></>}>
        <ReportNotes>{report.note}</ReportNotes>
        <dl className="admin-report-facts" aria-label="Report details">
          <ReportFact label="Project">{report.project}</ReportFact>
          <ReportFact label="Recorded by">{report.recorder}</ReportFact>
          <ReportFact label="Location">{location(report) ?? 'Field GPS'}</ReportFact>
          <ReportFact label="Categories">{options.categories.filter(({ id }) => report.categoryIds.includes(id)).map(({ name }) => name).join(', ')}</ReportFact>
          {report.activity && <ReportFact label="Activity or installation">{report.activity}</ReportFact>}
          {report.metrics.map(({ id, value }) => {
            const metric = options.metrics.find((item) => item.id === id);
            return <ReportFact key={id} label={metric?.name ?? 'Measurement'}>{value} {metric?.unit}</ReportFact>;
          })}
        </dl>
        {report.mobileSource && <MobileEvidence reportId={report.mobileReportId} slots={report.mobilePhotos} canReview={queue.canReview} photoCount={report.mobilePhotoCount} consent={report.mobileConsent}
          expectsPhotos={report.mobileExpectsPhotos}
          story={report.type === 'story'} />}
        {(!report.mobilePhotoCount || report.photos.length > 0) && <p><strong>Photos</strong> {report.photos.length
          ? report.photos.map((id) => 'Photo #' + id).join(', ') : 'No photos attached'}</p>}
        {report.viewablePhotos?.length > 0 && <section className="admin-report-evidence" aria-label="Attached photos">
          <h4>Attached photos</h4>
          <div className="admin-report-photos">{report.viewablePhotos.map((id, index) =>
            <ReportPhoto key={id} src={`${endpoint}/${report.id}/photos/${id}`} label={`Attachment ${index + 1}`} />)}</div>
        </section>}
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
        {queue.canAdd && report.status === 'pending' && !form && <ConsentForm report={report} busy={busy}
          onRecord={(body) => send('POST', `/${report.id}/consents`, body, 'Consent recorded.')} />}
        <details className="crm-disclosure admin-report-metadata">
          <summary>Submission details</summary>
          <div className="crm-disclosure-body">
            {report.submittedAt && <p><strong>Submitted</strong>{' '}
              <time dateTime={report.submittedAt}>{staffDateTime.format(new Date(report.submittedAt))}</time> Solomon Islands time</p>}
            <p><strong>Report coordinates</strong> {Number(report.latitude)}, {Number(report.longitude)}</p>
            {report.mobileSource && <p><strong>Field Notes submission</strong> {report.mobileReportId}<br />
              {report.mobileSource.project} · {report.mobileSource.community} · {report.mobileSource.pillar}
              {report.submittedOtherPillar ? ' · ' + report.submittedOtherPillar : ''}
              {Number.isFinite(report.submittedCoordinates?.latitude) && Number.isFinite(report.submittedCoordinates?.longitude) &&
                <><br />Submitted GPS {report.submittedCoordinates.latitude.toFixed(5)}, {report.submittedCoordinates.longitude.toFixed(5)}</>}
            </p>}
          </div>
        </details>
        {queue.canReview && <div className="admin-actions admin-report-actions">
          {report.status === 'approved' && <button type="button" disabled={busy || Boolean(form)}
            onClick={() => makePost(report)}>Draft website post</button>}
          {report.status === 'pending' && <ReportReviewActions disabled={busy || Boolean(form)}
            onReview={(decision) => send('POST', `/${report.id}/review`, { decision, revision: report.revision },
              decision === 'approved' ? 'Report approved.' : 'Report denied.', true)} />}
          <button type="button" disabled={busy || Boolean(form)} onClick={() => { setForm({ report }); setMessage(''); }}>Edit report</button>
          <button type="button" disabled={busy || Boolean(form)} className="admin-danger" onClick={() => {
            if (window.confirm('Delete this report? It will be removed from the queue and public results.')) {
              send('DELETE', '/' + report.id, { revision: report.revision }, 'Report deleted.');
            }
          }}>Delete report</button>
        </div>}
      </ReportCard></div>)}
      {(offset > 0 || queue.next !== null) && <div className="admin-actions admin-pagination">
        <button type="button" disabled={!offset || busy || Boolean(form)} onClick={() => changeList(view, sort, offset - 50)}>Previous</button>
        <button type="button" disabled={queue.next === null || busy || Boolean(form)} onClick={() => changeList(view, sort, queue.next)}>Next</button>
      </div>}
    </section> : !message && samples && <section className="admin-panel" aria-label="Sample field reports">
      {samples.map((report) => <ReportCard key={report.id} title={report.title} status={report.status}
        subtitle={`${report.location} · ${report.date}`}>
        <ReportNotes>{report.notes}</ReportNotes>
      </ReportCard>)}
    </section>}
  </>;
}
