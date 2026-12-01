import React, { useEffect, useState } from 'react';

export function FieldApp() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  return <section className="workspace field-workspace">
    <p className="eyebrow">For staff in the field</p><h1>Field app</h1>
    <p className="lead">A phone-first workspace for recording work where it happens.</p>
    <p className="connection-status" role="status"><span className={online ? 'status-dot online' : 'status-dot'} aria-hidden="true" />{online ? 'Connected' : 'Offline'}</p>
    <div className="notice">Field sign-in, local draft storage, and synchronization are being built. Please do not enter real field data yet.</div>
    <div className="card-grid">
      <article className="card"><h2>Record a visit</h2><p>Capture a project or business visit, dated metrics, location, and notes.</p></article>
      <article className="card"><h2>Attach evidence</h2><p>Add resized photos and record consent before a report can be reviewed.</p></article>
      <article className="card"><h2>Sync safely</h2><p>Keep drafts on the device without a signal and send them for staff review after reconnecting.</p></article>
    </div>
  </section>;
}
