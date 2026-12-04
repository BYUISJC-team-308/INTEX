import { useEffect } from 'react';
import { AdminApp } from './AdminApp.jsx';
import { judgeDemoAvailable } from './judgeDemo.js';

export default function JudgePreview() {
  useEffect(() => {
    document.title = 'Temporary judge demo | Solomon Rise & Care';
  }, []);

  if (!judgeDemoAvailable()) {
    return <section className="admin-home admin-panel" aria-labelledby="demo-expired-title">
      <h1 id="demo-expired-title">Demo access has expired</h1>
      <p>This temporary fictional-data workspace closed automatically after the presentation window.</p>
      <a href="/">Return to the public website</a>
    </section>;
  }

  const previewControls = <section className="admin-preview-notice" aria-labelledby="judge-demo-title">
    <h2 id="judge-demo-title">Temporary judge demo</h2>
    <p>Read-only fictional data. No production staff, CRM, or field-report records are loaded.</p>
  </section>;

  return <AdminApp role="viewer" actor="temporary-judge-demo" preview previewControls={previewControls}
    refreshAccount={async () => ({ role: 'viewer' })} />;
}
