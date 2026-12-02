import React, { useRef, useState } from 'react';
import { AdminApp } from './AdminApp.jsx';

export default function AdminPreview() {
  const [role, setRole] = useState('admin');
  const currentRole = useRef('admin');

  function changeRole(event) {
    currentRole.current = event.target.value;
    setRole(currentRole.current);
  }

  const previewControls = (
    <section className="admin-preview-notice" aria-labelledby="admin-preview-title">
      <h2 id="admin-preview-title">Admin preview</h2>
      <p>Use fictional data in this preview. Website Content edits stay in this browser.</p>
      <label>Preview role
        <select value={role} onChange={changeRole}>
          <option value="editor">Staff editor</option>
          <option value="admin">Admin</option>
        </select>
      </label>
    </section>
  );

  return <AdminApp role={role} preview previewControls={previewControls}
    refreshAccount={async () => ({ role: currentRole.current })} />;
}
