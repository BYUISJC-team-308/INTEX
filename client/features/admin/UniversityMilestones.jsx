import { useEffect, useId, useState } from 'react';
import { staffJsonHeaders } from './staffRequests.js';

const statuses = { planned: 'Planned', in_progress: 'In progress', complete: 'Complete' };
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const money = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'SBD', currencyDisplay: 'code' });
const displayDate = (date) => dates.format(new Date(date + 'T00:00:00Z'));

function Milestone({ milestone, canRecordFunding, busy, submit }) {
  const path = '/' + milestone.id;
  return <details className="admin-detail admin-team-milestone">
    <summary>
      <span><strong>{milestone.title}</strong><small>Target {displayDate(milestone.targetDate)}</small></span>
      <span className="admin-pill">{statuses[milestone.status]}</span>
    </summary>
    <form key={milestone.revision} className="admin-form" onSubmit={(event) => submit(event, path + '/status', 'PATCH',
      'Milestone status saved.', { revision: milestone.revision })}>
      <label>Milestone status<select name="status" defaultValue={milestone.status}>
        {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <div className="admin-actions"><button disabled={busy}>Save status</button></div>
    </form>

    <section aria-label="Progress reports">
      <h4>Progress reports</h4>
      {milestone.reports.length ? <ul className="admin-milestone-history">
        {milestone.reports.map((report) => <li key={report.id}>
          <strong><time dateTime={report.reportedOn}>{displayDate(report.reportedOn)}</time></strong>
          <p className="admin-university-copy">{report.summary}</p>
        </li>)}
      </ul> : <p>No progress reports yet.</p>}
      <details>
        <summary>Add a progress report</summary>
        <form className="admin-form" onSubmit={(event) => submit(event, path + '/reports', 'POST', 'Progress report saved.')}>
          <label>Report date<input type="date" name="reportedOn" required /></label>
          <label>Progress summary<textarea name="summary" rows={3} maxLength={4000} required /></label>
          <div className="admin-actions"><button disabled={busy}>Save progress report</button></div>
        </form>
      </details>
    </section>

    <section aria-label="Funding releases">
      <h4>Funding releases</h4>
      {milestone.releases.length ? <ul className="admin-milestone-history">
        {milestone.releases.map((release) => <li key={release.id}>
          <strong>{money.format(release.amount)}</strong>
          <p><time dateTime={release.releasedOn}>{displayDate(release.releasedOn)}</time> · {release.reference}</p>
        </li>)}
      </ul> : <p>No funding releases yet.</p>}
      {canRecordFunding && <details>
        <summary>Record a funding release</summary>
        <form className="admin-form" onSubmit={(event) => submit(event, path + '/releases', 'POST', 'Funding release recorded.')}>
          <p>Record funds already released and use the accounting reference for the transaction.</p>
          <label>Release date<input type="date" name="releasedOn" required /></label>
          <label>Amount in Solomon Islands dollars (SBD)
            <input name="amount" inputMode="decimal" pattern="[0-9]{1,10}(\.[0-9]{1,2})?" required />
          </label>
          <label>Accounting reference<input name="reference" maxLength={120} required /></label>
          <div className="admin-actions"><button disabled={busy}>Save funding release</button></div>
        </form>
      </details>}
    </section>
  </details>;
}

export function UniversityMilestones({ endpoint, teamName, canRecordFunding, csrfToken }) {
  const panelId = useId();
  const [visible, setVisible] = useState(false);
  const [milestones, setMilestones] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [revision, refresh] = useState(0);

  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(endpoint, { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((result) => { if (!controller.signal.aborted) setMilestones(result.milestones); })
      .catch(() => { if (!controller.signal.aborted) setError('The milestones could not load.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [endpoint, revision, visible]);

  async function submit(event, path, method, success, extra = {}) {
    event.preventDefault();
    if (busy || loading) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(endpoint + path, {
        method, headers: staffJsonHeaders(csrfToken), body: JSON.stringify({ ...fields, ...extra }),
      });
      if (!response.ok) {
        const { error } = await response.json();
        if (error === 'milestone_changed') refresh((value) => value + 1);
        setNotice(error === 'milestone_changed' ? 'The status changed since you opened it. Check the latest status.'
          : error === 'funding_reference_or_milestone_unavailable' ? 'Check whether that accounting reference was already used for this milestone.'
          : 'The entry could not be saved. Check the details and your access.');
        return;
      }
      if (method === 'POST') form.reset();
      setNotice(success);
      refresh((value) => value + 1);
    } catch {
      setNotice('The connection was interrupted. Refresh milestones to check whether the entry saved.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="admin-team-milestones">
    <button type="button" aria-expanded={visible} aria-controls={panelId} disabled={busy}
      onClick={() => setVisible((value) => !value)}>{visible ? 'Hide milestones' : 'View milestones'}</button>
    <section id={panelId} hidden={!visible} aria-label={`Milestones for ${teamName}`}>
      <h4>Team milestones</h4>
      <p role="status">{error || notice || (loading ? 'Loading milestones…' : '')}</p>
      {error && <button type="button" onClick={() => refresh((value) => value + 1)}>Retry</button>}
      {milestones && <>
        <form className="admin-form" onSubmit={(event) => submit(event, '', 'POST', 'Milestone added.')}>
          <label>Milestone title<input name="title" maxLength={150} required /></label>
          <label>Target date<input type="date" name="targetDate" required /></label>
          <div className="admin-actions"><button disabled={busy || loading}>Add milestone</button></div>
        </form>
        <div className="admin-actions"><button type="button" disabled={busy || loading}
          onClick={() => { setNotice(''); refresh((value) => value + 1); }}>Refresh milestones</button></div>
        {!milestones.length && <p>No milestones yet.</p>}
        {milestones.map((milestone) => <Milestone key={milestone.id} milestone={milestone}
          canRecordFunding={canRecordFunding} busy={busy || loading} submit={submit} />)}
      </>}
    </section>
  </div>;
}
