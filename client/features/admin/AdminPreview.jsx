import React, { useRef, useState } from 'react';
import { AdminApp } from './AdminApp.jsx';

export default function AdminPreview() {
  const [role, setRole] = useState('editor');
  const currentRole = useRef('editor');

  function changeRole(event) {
    currentRole.current = event.target.value;
    setRole(currentRole.current);
  }

  return <>
    <section className="section admin-preview-notice" aria-labelledby="admin-preview-title">
      <h2 id="admin-preview-title">Admin preview</h2>
      <p>Try the workflow with sample data. Changes are saved only in this browser. Use fictional text, photos, and consent records.</p>
      <label>Preview role
        <select value={role} onChange={changeRole}>
          <option value="editor">Staff editor</option>
          <option value="admin">Admin</option>
        </select>
      </label>
    </section>
    <AdminApp role={role} refreshAccount={async () => ({ role: currentRole.current })} />
  </>;
}
