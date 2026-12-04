import { inquiryLabels } from '../public/inquiryLabels.js';
import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import { useEffect, useState } from 'react';
import { QueueNotification } from './QueueNotification.jsx';
import { staffDate as dueDate } from './staffDates.js';

const views = [
  ['mine', 'My inquiries'],
  ['unassigned', 'Unassigned'],
  ['overdue', 'Overdue'],
];

export function CrmFollowUps() {
  const [query, setQuery] = useState({ view: 'all', offset: 0 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [awaiting, setAwaiting] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { view, offset } = query;
    const params = new URLSearchParams({ view });
    if (offset) params.set('offset', offset);
    fetch('/api/admin/crm/inquiries/follow-up?' + params, { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 503) throw new Error('The shared CRM is unavailable.');
        if (!response.ok) throw new Error('The follow-up queue could not load.');
        const data = await response.json();
        if (!controller.signal.aborted) {
          setResult(data);
          setAwaiting(data.awaiting);
        }
      })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [query]);

  const { view, offset } = query;
  function load(nextView, nextOffset = 0) {
    setResult(null);
    setError('');
    setQuery({ view: nextView, offset: nextOffset });
  }

  return <section className="admin-panel admin-directory" aria-labelledby="crm-follow-up-heading">
    <h3 id="crm-follow-up-heading">Follow-up queue</h3>
    <div className="admin-subnav" role="group" aria-label="Follow-up queue filters">
      <QueueNotification count={awaiting} countLabel="unanswered" aria-pressed={view === 'all'}
        onClick={() => load('all')}>All awaiting reply</QueueNotification>
      {views.map(([id, label]) => <button type="button" key={id} aria-pressed={view === id}
        onClick={() => load(id)}>{label}</button>)}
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
