import React, { useEffect, useState } from 'react';
import { publicContent } from '../public/publicContent.js';
import { publicRoutes } from '../public/publicRoutes.js';
import { canEditWebsite, consentComplete, readSamplePhoto } from './sampleWebsite.js';
import { HomepagePosts } from './HomepagePosts.jsx';
import { ContentHistory } from './ContentHistory.jsx';
import { isPreviewLink, loadContentPreview, nextContentVersion, previewKey, restoredContentVersion, saveContentPreview } from './contentPreviewStore.js';
import './website-content.css';

const groupNames = {
  'home-hero': 'Hero', 'home-intro': 'Who we are', 'home-metrics': 'Impact in numbers',
  'home-pillars': 'Where we focus', 'job-first': 'A job first, then a business',
  'who-we-serve': 'Who we serve', 'closing-callout': 'Closing call to action',
  about: 'Page introduction', 'mission-goals': 'Mission and goals', context: 'Solomon Islands context',
  founders: 'How SR&C began', transparency: 'Transparency', 'about-focus': 'Our focus',
  work: 'Page introduction', education: 'Education', water: 'Clean water and shelter',
  jobs: 'Job creation and pilot businesses', contact: 'Contact and inquiry status',
  intro: 'Navigation accessibility', header: 'Header', footer: 'Footer', identity: 'Mission statement',
  'impact-map': 'Impact map',
};
const pageChoices = { ...publicRoutes, shared: { label: 'Header, footer & mission' } };

function EditPhoto({ field, value, permission, change, onWithdraw }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function choose(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPending(true);
    setError('');
    try {
      const { src } = await readSamplePhoto(file);
      change(src, { person: '', giver: '', date: '', isMinor: false, guardianConfirmed: false });
    } catch (problem) {
      setError(problem.message);
    } finally {
      setPending(false);
    }
  }
  const setPermission = (name, next) => change(value, { ...permission, [name]: next });
  return <fieldset className="content-photo-fields" disabled={pending}>
    <legend>{field.label}</legend>
    {value && <img src={value} alt="Selected sample" />}
    <label>Replace with a sample photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} /></label>
    {pending && <p role="status">Preparing photo…</p>}
    {error && <p role="alert">{error}</p>}
    {permission && value && <>
      <label>Person shown or photo owner<input value={permission.person} onChange={(e) => setPermission('person', e.target.value)} /></label>
      <label>{permission.isMinor ? 'Guardian who gave permission' : 'Who gave permission'}
        <input value={permission.giver} onChange={(e) => setPermission('giver', e.target.value)} /></label>
      <label>Date permission was given<input type="date" value={permission.date} onInput={(e) => setPermission('date', e.currentTarget.value)} /></label>
      <label className="editor-check"><input type="checkbox" checked={permission.isMinor}
        onChange={(e) => change(value, { ...permission, isMinor: e.target.checked, guardianConfirmed: false })} /> Includes a child</label>
      {permission.isMinor && <label className="editor-check"><input type="checkbox" checked={permission.guardianConfirmed}
        onChange={(e) => setPermission('guardianConfirmed', e.target.checked)} /> Guardian consent recorded</label>}
    </>}
    {value && <button type="button" onClick={() => change(field.value, null)}>Restore original photo slot</button>}
    {onWithdraw && <button type="button" className="admin-danger" onClick={onWithdraw}>Withdraw photo consent</button>}
  </fieldset>;
}

export function WebsiteContent({ role, refreshAccount }) {
  const [page, setPage] = useState('home');
  const [section, setSection] = useState('home-hero');
  const [mode, setMode] = useState('edit');
  const [saved, setSaved] = useState(loadContentPreview);
  const [working, setWorking] = useState({});
  const [permissions, setPermissions] = useState({});
  const [withdrawnPhotos, setWithdrawnPhotos] = useState([]);
  const [postEditing, setPostEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const canEdit = canEditWebsite(role);
  const groups = publicContent[page];
  const fields = groups[section];
  const pending = Object.keys(working).length > 0;
  const editing = pending || postEditing;
  const previewUrl = '/admin/content-preview?page=' + (page === 'shared' ? 'home' : page);
  const pageLabel = pageChoices[page].label;

  useEffect(() => {
    function sync(event) {
      if (!pending && (event.key === previewKey || event.key === null)) setSaved(loadContentPreview());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [pending]);

  function discardChanges() {
    setWorking({});
    setPermissions({});
    setWithdrawnPhotos([]);
    setSaved(loadContentPreview());
    setNotice('');
  }

  async function restore(versionId, expectedCurrentId) {
    if (!canEdit || saving || editing) return false;
    setSaving(true);
    try {
      const account = await refreshAccount();
      if (!canEditWebsite(account?.role)) return false;
      const latest = loadContentPreview();
      const restored = restoredContentVersion(latest, versionId, expectedCurrentId, account.role);
      if (!restored) {
        setSaved(latest);
        setNotice('The history changed in another tab. Review the latest versions before restoring.');
        return false;
      }
      setSaved(saveContentPreview(restored));
      setNotice('Version restored. The previous current version is still in history.');
      return true;
    } catch {
      setNotice('The version could not be restored. Your current preview is still saved.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  function selectPage(next) {
    setPage(next);
    setSection(next === 'shared' ? 'identity' : Object.keys(publicContent[next])[0]);
    if (mode === 'posts') setMode('edit');
    setNotice('');
  }

  async function save(event) {
    event.preventDefault();
    if (!pending || saving || !canEdit) return;
    setSaving(true);
    try {
      const verified = await refreshAccount();
      if (!canEditWebsite(verified?.role)) {
        setNotice('Choose the Admin preview role to save changes.');
        return;
      }
      const latest = loadContentPreview();
      const changes = { ...latest.changes };
      const photoPermissions = { ...latest.photoPermissions };
      const labels = [];
      for (const field of fields) {
        if (!Object.hasOwn(working, field.id)) continue;
        if (latest.changes[field.id] !== saved.changes[field.id]
          || JSON.stringify(latest.photoPermissions?.[field.id]) !== JSON.stringify(saved.photoPermissions?.[field.id])) {
          setNotice('This section changed in another tab. Discard your unsaved changes to reload it.');
          return;
        }
        const value = working[field.id];
        if (/heading|headline/i.test(field.label) && !value.trim()) {
          setNotice('Enter a heading so visitors can navigate this section.');
          return;
        }
        if (field.kind === 'link' && !isPreviewLink(value)) {
          setNotice('Use a site path such as /about or an HTTPS address.');
          return;
        }
        if (field.kind === 'photo') {
          const permission = permissions[field.id] ?? photoPermissions[field.id];
          if (value && value !== field.value && !consentComplete(permission ? [permission] : [])) {
            setNotice('Record photo permission and the date before saving this photo.');
            return;
          }
          if (value === field.value) delete photoPermissions[field.id];
          else photoPermissions[field.id] = permission;
        }
        if (value === field.value) delete changes[field.id];
        else changes[field.id] = value;
        if (changes[field.id] !== latest.changes[field.id] ||
          JSON.stringify(photoPermissions[field.id]) !== JSON.stringify(latest.photoPermissions?.[field.id])) labels.push(field.label);
      }
      const next = { ...latest, changes, photoPermissions };
      const updated = nextContentVersion(latest, next, {
        label: withdrawnPhotos.length ? 'Withdrew photo consent' : 'Saved page changes',
        scope: pageLabel + ' · ' + (groupNames[section] ?? section),
        detail: [...new Set(labels)].join(', '),
        role: verified.role,
      }, { withdrawal: withdrawnPhotos.length ? { photoSources: withdrawnPhotos } : undefined });
      setSaved(updated === latest ? latest : saveContentPreview(updated));
      setWorking({});
      setPermissions({});
      setWithdrawnPhotos([]);
      setNotice(updated === latest ? 'No changes to save.' : 'Saved to this browser’s preview.');
    } catch {
      setNotice('The preview could not save. Try again or choose a smaller photo.');
    } finally {
      setSaving(false);
    }
  }

  return <div className="site-editor">
    <div className="admin-section-heading admin-heading-with-action">
      <div><h2>Website Content</h2><p>Edit the same pages visitors see. Sample changes stay in this browser.</p></div>
      <a className="content-preview-link" href={previewUrl} target="_blank" rel="noreferrer">Open page preview ↗</a>
    </div>
    <nav className="editor-toolbar content-page-tabs" aria-label="Public pages">
      {Object.entries(pageChoices).map(([key, { label }]) =>
        <button type="button" key={key} aria-pressed={page === key} disabled={editing || saving}
          onClick={() => selectPage(key)}>{label}</button>)}
    </nav>
    {!canEdit && <p className="admin-feedback">Choose <strong>Admin</strong> under Preview role to edit page content.</p>}
    <div className="content-mode admin-actions">
      <button type="button" aria-pressed={mode === 'edit'} disabled={postEditing || saving} onClick={() => setMode('edit')}>Edit content</button>
      <button type="button" aria-pressed={mode === 'preview'} disabled={editing || saving} onClick={() => setMode('preview')}>View page preview</button>
      {page === 'home' && <button type="button" aria-pressed={mode === 'posts'} disabled={pending || saving} onClick={() => setMode('posts')}>Homepage posts</button>}
      <button type="button" aria-pressed={mode === 'history'} disabled={editing || saving} onClick={() => {
        setSaved(loadContentPreview());
        setNotice('');
        setMode('history');
      }}>Version history</button>
    </div>
    {pending && <p>Save or discard your changes before switching sections.</p>}
    {notice && <p role="status" className="admin-feedback">{notice}</p>}
    {mode === 'preview' && <iframe key={previewUrl} className="content-page-preview" title={pageChoices[page].label + ' page preview'} src={previewUrl} />}
    {mode === 'posts' && <HomepagePosts canEdit={canEdit} refreshAccount={refreshAccount} onEditing={setPostEditing} />}
    {mode === 'history' && <ContentHistory saved={saved} previewUrl={previewUrl} pageLabel={pageLabel}
      canEdit={canEdit} busy={saving} onRestore={restore} />}
    {mode === 'edit' && <form className="admin-panel admin-form content-fields" onSubmit={save}>
      <label>Page section
        <select value={section} disabled={pending || saving} onChange={(event) => { setSection(event.target.value); setNotice(''); }}>
          {Object.keys(groups).map((key) => <option key={key} value={key}>{groupNames[key] ?? key}</option>)}
        </select>
      </label>
      <h3>{groupNames[section] ?? section}</h3>
      <fieldset className="editor-form-fields" disabled={!canEdit || saving}>
        {fields.map((field) => {
          const value = working[field.id] ?? saved.changes[field.id] ?? field.value;
          const update = (next) => setWorking((changes) => ({ ...changes, [field.id]: next }));
          return field.kind === 'photo'
            ? <EditPhoto key={field.id} field={field} value={value} permission={permissions[field.id] ?? saved.photoPermissions?.[field.id]}
                change={(src, permission) => { update(src); setPermissions((all) => ({ ...all, [field.id]: permission })); }}
                onWithdraw={value !== field.value && value === saved.changes[field.id] ? () => {
                  update(field.value);
                  setPermissions((all) => ({ ...all, [field.id]: null }));
                  setWithdrawnPhotos((photos) => [...photos, value]);
                  setNotice('Save changes to remove this photo from the preview and every saved version.');
                } : undefined} />
            : <label key={field.id}>{field.label}
                {field.value.length > 90 && field.kind !== 'link'
                  ? <textarea rows={3} value={value} onChange={(event) => update(event.target.value)} />
                  : <input value={value} onChange={(event) => update(event.target.value)} />}
              </label>;
        })}
      </fieldset>
      {canEdit && <div className="admin-actions">
        <button type="submit" className="admin-primary" disabled={!pending || saving}>Save changes</button>
        {pending && <button type="button" disabled={saving} onClick={discardChanges}>Discard changes</button>}
      </div>}
    </form>}
  </div>;
}
