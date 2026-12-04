import { inquiryLabels } from '../public/inquiryLabels.js';
import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import { useEffect, useState } from 'react';
import { staffDate as dueDate } from './staffDates.js';

const views = [
  ['mine', 'My inquiries'],
  ['unassigned', 'Unassigned'],
  ['overdue', 'Overdue'],
];

export function CrmFollowUps() {
  const [query, setQuery] = useState({ view: 'all', offset: 0, types: [] });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { view, offset, types } = query;
    const params = new URLSearchParams({ view });
    if (offset) params.set('offset', offset);
    for (const type of types) params.append('type', type);
    fetch('/api/admin/crm/inquiries/follow-up?' + params, { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 503) throw new Error('The shared CRM is unavailable.');
        if (!response.ok) throw new Error('The follow-up queue could not load.');
        const data = await response.json();
        if (!controller.signal.aborted) {
          setResult(data);
        }
      })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [query]);

  const { view, offset, types } = query;
  function load(nextView, nextOffset = 0, nextTypes = types) {
    setResult(null);
    setError('');
    setQuery({ view: nextView, offset: nextOffset, types: nextTypes });
  }

  return <section className="admin-panel admin-directory" aria-labelledby="crm-follow-up-heading">
    <h3 id="crm-follow-up-heading">Follow-up queue</h3>
    <div className="admin-subnav" role="group" aria-label="Follow-up queue filters">
      <button type="button" aria-pressed={view === 'all'} onClick={() => load('all')}>All awaiting reply</button>
      {views.map(([id, label]) => <button type="button" key={id} aria-pressed={view === id}
        onClick={() => load(id)}>{label}</button>)}
      <button type="button" aria-expanded={filtersOpen} aria-controls="crm-follow-up-types"
        onClick={() => setFiltersOpen(!filtersOpen)}>Filters{types.length ? ` (${types.length})` : ''}</button>
    </div>
    <div id="crm-follow-up-types" className="crm-filters" hidden={!filtersOpen}>
      <fieldset className="crm-status-choices">
        <legend>Inquiry type</legend>
        <div className="crm-status-options">
          {Object.entries(inquiryLabels).map(([type, label]) => <label key={type}>
            <input type="checkbox" checked={types.includes(type)}
              onChange={(event) => load(view, 0, event.target.checked ? [...types, type] : types.filter((value) => value !== type))} />
            <span>{label}</span>
          </label>)}
        </div>
      </fieldset>
      {types.length > 0 && <button type="button" onClick={() => load(view, 0, [])}>Clear inquiry filters</button>}
    </div>
    {error && <p role="alert">{error} <button type="button" onClick={() => load(view, offset)}>Try again</button></p>}
    {!result && !error && <p role="status">Loading inquiries…</p>}
    {result?.inquiries.length === 0 && <p>No inquiries in this view.</p>}
    <ul className="admin-rows crm-follow-up-rows">
      {result?.inquiries.map((inquiry) => <li key={inquiry.id}>
        <AdminNavigationButton className="admin-inquiry-link" to={`#crm/${inquiry.contactId}/${inquiry.id}`}>
          <span><strong>{inquiry.name}</strong><small>{inquiryLabels[inquiry.type] ?? inquiry.type} · {inquiry.owner ?? 'Unassigned'}</small></span>
          <span><span className={`admin-pill${inquiry.overdue ? ' crm-overdue' : ''}`}>
            {inquiry.overdue ? 'Overdue' : 'Awaiting reply'}
          </span><small>Due <time dateTime={inquiry.dueAt}>{dueDate.format(new Date(inquiry.dueAt))}</time> Solomon Islands time</small></span>
        </AdminNavigationButton>
      </li>)}
    </ul>
    {result && (offset > 0 || result.next !== null) && <div className="admin-actions admin-pagination">
      <button type="button" disabled={!offset} onClick={() => load(view, offset - 25)}>Previous</button>
      <button type="button" disabled={result.next === null} onClick={() => load(view, result.next)}>Next</button>
    </div>}
  </section>;
}
