import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import { useId, useState } from 'react';

export function WorkspaceHelper({ isAdmin, onReport, onPost, onCrm }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [task, setTask] = useState('');

  function answer(event) {
    event.preventDefault();
    const value = question.trim().toLowerCase();
    if (!value) return;
    if (/okr|target|goal/.test(value)) setReply('Overview shows objectives and key results. Admins can enter progress or choose an approved report measurement, project, and date range.');
    else if (/field|report|photo/.test(value)) setReply('Add a field report under Field Reports. A draft enters the review queue, where you can attach a private photo. Admins can review reports and turn an approved report into a draft post.');
    else if (/crm|contact|inquir/.test(value)) setReply('Open CRM to find a contact, review inquiries, and track follow-up. The CRM guide below takes you there. Admins can export the directory.');
    else if (/website|post|draft|publish/.test(value)) setReply(isAdmin
      ? 'Website Content opens to post drafts awaiting review. Choose a public page to edit it, then use View page preview to check your work.'
      : 'Website Content opens to your homepage post drafts. An admin reviews a saved draft before it can appear in the preview.');
    else setReply('I can explain field reports, website posts, CRM contacts, and OKRs. Choose a task below to get started.');
  }

  return <aside className="workspace-helper" aria-label="Workspace helper">
    {open && <section className="workspace-helper-panel" id={panelId} aria-labelledby={panelId + '-title'}>
      <div className="admin-panel-heading"><h3 id={panelId + '-title'}>Workspace helper</h3>
        <button type="button" aria-label="Close helper" onClick={() => setOpen(false)}>Close</button></div>
      <p>Get a quick walkthrough or prepare a draft.</p>
      <form className="admin-form" onSubmit={answer}>
        <label>Ask about the workspace<input value={question} maxLength={240} onChange={(event) => setQuestion(event.target.value)}
          placeholder="How do I review a field report?" /></label>
        <button type="submit">Ask</button>
      </form>
      {reply && <p role="status">{reply}</p>}
      <div className="admin-actions">
        <button type="button" onClick={() => setTask('report')}>Prepare a report</button>
        <button type="button" onClick={() => setTask('post')}>Prepare a post</button>
        <button type="button" onClick={() => { onCrm(); setOpen(false); }}>Prepare a CRM note</button>
        {isAdmin && <AdminNavigationButton to="#website-content" onClick={() => setOpen(false)}>Open the website editor</AdminNavigationButton>}
      </div>
      {task && <form className="admin-form" key={task} onSubmit={(event) => {
        event.preventDefault();
        const input = new FormData(event.currentTarget);
        const title = input.get('title').trim();
        const details = input.get('details').trim();
        if (!title) return;
        if (task === 'report') onReport({ activity: title, note: details });
        else onPost({ title, body: details, images: [], consent: [] });
        setTask('');
        setOpen(false);
      }}>
        <label>{task === 'report' ? 'Activity' : 'Post title'}<input name="title" maxLength={150} required /></label>
        <label>Details<textarea name="details" maxLength={4000} rows={3} /></label>
        <button className="admin-primary">Open draft form</button>
      </form>}
    </section>}
    <button type="button" aria-expanded={open} aria-controls={open ? panelId : undefined}
      className="workspace-helper-trigger" onClick={() => setOpen((value) => !value)}>
      <span aria-hidden="true">?</span> Help
    </button>
  </aside>;
}
