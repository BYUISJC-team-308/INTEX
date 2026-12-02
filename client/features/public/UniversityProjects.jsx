import { useEffect, useState } from 'react';

const endpoint = '/api/public/university/problems';

function TeamApplication({ problem }) {
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (sending || sent) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setSending(true);
    setNotice('');
    try {
      const response = await fetch(`${endpoint}/${problem.id}/applications`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
      });
      if (!response.ok) {
        const message = response.status === 404 ? 'This project is no longer accepting applications.'
          : response.status === 400 ? 'Check that all fields are filled in and the email is valid.'
          : 'We could not send the application. Your entries are still here. Please try again.';
        setNotice(message);
        return;
      }
      setSent(true);
      setNotice('Application received. Our team will use your email to follow up.');
    } catch {
      setNotice('We could not connect. Your entries are still here. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return <details className="src-university-application">
    <summary>Apply as a team</summary>
    <p role="status">{notice}</p>
    {!sent && <form className="src-form" onSubmit={submit}>
      <div className="src-field"><label>Team or university name<input name="teamName" maxLength={150} required /></label></div>
      <div className="src-field"><label>Team contact name<input name="contactName" autoComplete="name" maxLength={150} required /></label></div>
      <div className="src-field"><label>Team contact email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label></div>
      <div className="src-field"><label>How your team would help<textarea name="proposal" rows={4} maxLength={4000} required /></label></div>
      <div className="src-honeypot" aria-hidden="true">
        <label>Leave empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <p className="src-muted src-small">SRCA staff will see the application and contact details. Please leave out sensitive personal information.</p>
      <button type="submit" className="src-btn src-btn--primary" disabled={sending}>{sending ? 'Sending…' : 'Send application'}</button>
    </form>}
  </details>;
}

export function UniversityProjects() {
  const [board, setBoard] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result?.available) setBoard(result.problems);
        else setUnavailable(true);
      })
      .catch(() => { if (!controller.signal.aborted) setUnavailable(true); });
    return () => controller.abort();
  }, []);

  return <section id="university-projects" className="src-section" aria-labelledby="university-heading">
    <div className="src-wrap">
      <h2 id="university-heading">University projects</h2>
      {board?.length > 0 && <p className="src-body">Student teams can apply to help solve one of these community problems.</p>}
      {board?.length === 0 && <p>There are no open projects right now.</p>}
      {unavailable && <p>Online applications are currently unavailable.</p>}
      {!board && !unavailable && <p role="status">Loading university projects…</p>}
      <div className="src-university-projects">
        {board?.map((problem) => <article className="src-card" key={problem.id}>
          <h3>{problem.title}</h3>
          <p className="src-university-copy">{problem.description}</p>
          <TeamApplication problem={problem} />
        </article>)}
      </div>
    </div>
  </section>;
}
