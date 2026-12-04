import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { businessProfileNames, editablePublicContent, homeIntroBody, homeIntroBodyId, supportsCopyFormatting } from '../public/publicContent.js';
import { publicRoutes } from '../public/publicRoutes.js';
import { canEditWebsite, canPublishWebsite, readSamplePhoto } from './sampleWebsite.js';
import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import { HomepagePosts } from './HomepagePosts.jsx';
import { QueueNotification } from './QueueNotification.jsx';
import { ContentHistory } from './ContentHistory.jsx';
import { PageDraftQueue } from './PageDraftQueue.jsx';
import { UniversityBoard } from './UniversityBoard.jsx';
import { UniversityPreview } from './UniversityPreview.jsx';
import { mergeDraftChanges, namedPageDraftIssue } from '../../../server/lib/website-drafts.js';
import { listPageDrafts, loadContentPreview, nextContentVersion, previewKey, restoredContentVersion, reviewLocalPageDrafts, saveContentPreview } from './contentPreviewStore.js';
import { staffJsonHeaders } from './staffRequests.js';
import { PHOTO_LIBRARY } from '../../../server/lib/photo-library.js';
import './website-content.css';

const groupNames = {
  meta: 'Page title & search description',
  banner: 'Page header backdrop',
  'home-hero': 'Homepage opening section', 'home-intro': 'Who we are', 'home-metrics': 'Program baseline and results copy',
  'home-pillars': 'Three ways we help families', 'home-band': 'Wide photo band', 'job-first': 'A job first, then a business',
  'who-we-serve': 'Who we serve', teasers: 'Businesses & university links', 'closing-callout': 'Closing call to action',
  'about-title-card': 'About title card', about: 'Who runs the work', 'mission-goals': 'Mission and goals', context: 'Solomon Islands context',
  founders: 'Our people & founders', updates: 'Recent updates heading', transparency: 'How needs are found', 'about-focus': 'Our focus',
  work: 'What we do introduction', education: 'Education', water: 'Clean water and shelter',
  jobs: 'Job creation', 'business-profiles': 'Business profiles',
  'businesses-intro': 'Businesses introduction', 'university-intro': 'University board & deadlines',
  availability: 'Available and unavailable records',
  'updates-intro': 'Updates introduction',
  contact: 'Contact intro & named contact', form: 'Contact form labels',
  paths: 'Ways to connect (Get involved)',
  money: 'Where funds go summary',
  docs: 'Annual reports & governance documents',
  policy: 'Privacy policy text & contact',
  'credits-intro': 'Photo credits introduction',
  intro: 'Page introduction & accessibility', header: 'Header', footer: 'Footer', identity: 'Mission statement & organization',
  'impact-map': 'Impact map & Honiara base pin', 'university-projects': 'University projects on About',
  ...businessProfileNames,
};
const pageChoices = { ...publicRoutes, shared: { label: 'Header, footer & mission' } };

const sectionDestinations = [
  { path: '/about#education', label: 'Education' },
  { path: '/about#water-shelter', label: 'Clean water and shelter' },
  { path: '/about#jobs', label: 'Job creation' },
  { path: '/#impact-map', label: 'Impact map' },
];

function LinkDestination({ field, value, onChange }) {
  const destinations = [...Object.values(publicRoutes), ...sectionDestinations].map((destination) =>
    destination.path === publicRoutes.contact.path && field.value.startsWith('/contact?')
      ? { ...destination, path: field.value }
      : destination.path === publicRoutes.work.path && field.value === '/about#sr-work'
        ? { ...destination, path: field.value }
        : destination
  );

  return <label>{field.label}
    <select data-editor-field={field.id} value={value} onChange={(event) => onChange(event.target.value)}>
      {!destinations.some(({ path }) => path === value) &&
        <option value={value}>{value ? 'Current destination (' + value + ')' : 'Choose a page or section'}</option>}
      {destinations.map(({ path, label }) => <option value={path} key={path}>{label}</option>)}
    </select>
  </label>;
}

const previewSources = {
  reports: { message: 'This information comes from approved field reports.', button: 'Open Field Reports', to: '#field-reports' },
  posts: { message: 'This content comes from a published website post.', button: 'Open Edit posts' },
  updates: { message: 'This entry comes from the published Updates archive.' },
  university: { message: 'This entry comes from the University Projects board.', button: 'Open University Projects', to: '#website-content/university' },
  credits: { message: 'These attribution and license details come from the site’s image credits records.' },
  businesses: { message: 'These details come from the published business profile. Click its summary to edit the summary copy.' },
};

function PageEditorPreview({ url, section, label, working, openPreview, previewDisabled, onSelectSection, openPosts }) {
  const frame = useRef(null);
  const [ready, setReady] = useState(false);
  const [source, setSource] = useState(null);
  useEffect(() => {
    function receive(event) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'content-editor-ready') setReady(true);
      if (event.data?.type === 'content-editor-select-section') {
        setSource(null);
        onSelectSection(event.data.page, event.data.section, event.data.fieldId);
      }
      if (event.data?.type === 'content-editor-managed' && Object.hasOwn(previewSources, event.data.source)) {
        setSource(previewSources[event.data.source]);
      }
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [onSelectSection]);
  useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage({
      type: 'content-editor-preview', section, working,
    }, window.location.origin);
  }, [ready, section, working]);

  return <div className="editor-live-preview">
    <div className="editor-preview-title">
      <div><strong>Editing preview</strong><span>{label}</span></div>
      <button type="button" disabled={previewDisabled} onClick={openPreview}>View page preview</button>
    </div>
    <p className="editor-preview-instruction" role="status">
      {source?.message ?? 'Click text or an image in the preview to find its editing controls.'}
    </p>
    {source?.button && <div className="editor-preview-source">
      {source.to
        ? <AdminNavigationButton to={source.to} disabled={previewDisabled}>{source.button}</AdminNavigationButton>
        : <button type="button" onClick={openPosts} disabled={previewDisabled}>{source.button}</button>}
    </div>}
    <iframe ref={frame} title={label + ' editing preview'} className="content-page-preview"
      src={url + '&live=1'} />
  </div>;
}

function EditPhoto({ field, value, permission, change, onWithdraw }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function choose(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPending(true);
    setError('');
    try {
      const { src } = await readSamplePhoto(file, 135_000);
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
    {value && <img src={value} alt="Selected photo" />}
    <label>Upload replacement image<input type="file" data-editor-field={field.id} accept="image/jpeg,image/png,image/webp" onChange={choose} /></label>
    {pending && <p role="status">Preparing photo…</p>}
    {error && <p role="alert">{error}</p>}
    {permission && value && <>
      <label>Person shown or photo owner<input maxLength={200} value={permission.person} onChange={(e) => setPermission('person', e.target.value)} /></label>
      <label>{permission.isMinor ? 'Guardian who gave permission' : 'Who gave permission'}
        <input maxLength={200} value={permission.giver} onChange={(e) => setPermission('giver', e.target.value)} /></label>
      <label>Date permission was given<input type="date" value={permission.date} onInput={(e) => setPermission('date', e.currentTarget.value)} /></label>
      <label className="editor-check"><input type="checkbox" checked={permission.isMinor}
        onChange={(e) => change(value, { ...permission, isMinor: e.target.checked, guardianConfirmed: false })} /> Includes a child</label>
      {permission.isMinor && <label className="editor-check"><input type="checkbox" checked={permission.guardianConfirmed}
        onChange={(e) => setPermission('guardianConfirmed', e.target.checked)} /> Guardian consent recorded</label>}
    </>}
    {value !== field.value && <button type="button" onClick={() => change(field.value, null)}>Use default image</button>}
    {onWithdraw && <button type="button" className="admin-danger" onClick={onWithdraw}>Withdraw photo consent</button>}
  </fieldset>;
}

function FormattedCopyField({ field, value, onChange }) {
  const box = useRef(null);
  const selection = useRef(null);
  const menu = useRef(null);
  const [menuPosition, setMenuPosition] = useState(null);

  useEffect(() => {
    if (!selection.current) return;
    box.current.focus({ preventScroll: true });
    box.current.setSelectionRange(...selection.current);
    selection.current = null;
  }, [value]);

  useEffect(() => {
    if (!menuPosition) return;
    menu.current.querySelector('button')?.focus({ preventScroll: true });
    const closeOutside = (event) => {
      if (!menu.current?.contains(event.target)) setMenuPosition(null);
    };
    const close = () => setMenuPosition(null);
    document.addEventListener('pointerdown', closeOutside);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [menuPosition]);

  function openMenu(event) {
    event.preventDefault();
    const bounds = box.current.getBoundingClientRect();
    const x = event.clientX || bounds.left + 8;
    const y = event.clientY || bounds.top + 8;
    setMenuPosition({
      left: Math.max(8, Math.min(x, window.innerWidth - 184)),
      top: Math.max(8, y - (field.kind === 'richtext' ? 150 : 80)),
    });
  }

  function format(mark, prefix) {
    const { selectionStart: start, selectionEnd: end } = box.current;
    const text = value.slice(start, end);
    const insertion = prefix
      ? (text || 'List item').split('\n').filter((line) => line.trim()).map((line, index) => prefix(index) + line).join('\n')
      : mark + text + mark;
    const blockStart = prefix && start > 0 ? '\n\n' : '';
    const blockEnd = prefix && end < value.length ? '\n\n' : '';
    selection.current = prefix ? [start + blockStart.length, start + blockStart.length + insertion.length]
      : [start + mark.length, end + mark.length];
    setMenuPosition(null);
    onChange(value.slice(0, start) + blockStart + insertion + blockEnd + value.slice(end));
  }

  return <div className="editor-formatted-copy">
    <label>{field.label}
      <textarea ref={box} data-editor-field={field.id} rows={field.kind === 'richtext' ? 13 : 4}
        value={value} onChange={(event) => onChange(event.target.value)} onContextMenu={openMenu}
        onKeyDown={(event) => {
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) openMenu(event);
        }} aria-haspopup="menu" aria-keyshortcuts="Shift+F10" title="Right-click for formatting" />
      {field.hint && <small className="admin-hint">{field.hint}</small>}
    </label>
    {menuPosition && createPortal(<div ref={menu} className="editor-copy-menu" style={menuPosition} role="menu"
      aria-label={field.label + ' formatting'} onKeyDown={(event) => {
        if (event.key === 'Escape' || event.key === 'Tab') {
          if (event.key === 'Escape') event.preventDefault();
          setMenuPosition(null);
          box.current.focus({ preventScroll: true });
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const options = Array.from(menu.current.querySelectorAll('button'));
          const step = event.key === 'ArrowDown' ? 1 : -1;
          options[(options.indexOf(event.target) + step + options.length) % options.length].focus();
        }
      }}>
      <button role="menuitem" type="button" onClick={() => format('**')}><strong>Bold</strong></button>
      <button role="menuitem" type="button" onClick={() => format('*')}><em>Italic</em></button>
      {field.kind === 'richtext' && <>
        <button role="menuitem" type="button" onClick={() => format('', () => '- ')}>Bulleted list</button>
        <button role="menuitem" type="button" onClick={() => format('', (index) => (index + 1) + '. ')}>Numbered list</button>
      </>}
    </div>, document.body)}
  </div>;
}

export function WebsiteContent({ role, actor, refreshAccount, initialPost, csrfToken, allowLocalPagePreview = false,
  universityProjects = false, universityPreview = false, allowUniversityBoard = true }) {
  const [page, setPage] = useState('home');
  const [section, setSection] = useState('home-hero');
  const [previewLocation, setPreviewLocation] = useState({ page: 'home', section: 'home-hero' });
  const [editorMode, setEditorMode] = useState(initialPost || !canPublishWebsite(role) ? 'make-post' : 'edit');
  const [saved, setSaved] = useState(loadContentPreview);
  const [working, setWorking] = useState({});
  const [permissions, setPermissions] = useState({});
  const [postEditing, setPostEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [namingDraft, setNamingDraft] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [shared, setShared] = useState(null);
  const [checkingShared, setCheckingShared] = useState(true);
  const [localPagePreview, setLocalPagePreview] = useState(false);
  const [sharedPosts, setSharedPosts] = useState(undefined);
  const [storyError, setStoryError] = useState('');
  const [previewSelection, setPreviewSelection] = useState(null);
  const editorHeading = useRef(null);
  const editorForm = useRef(null);
  const canPublish = canPublishWebsite(role);
  const canOpenUniversity = universityPreview || (allowUniversityBoard && canEditWebsite(role));
  const mode = universityProjects ? 'university' : editorMode;
  const postMode = ['make-post', 'edit-posts', 'posts-review'].includes(mode) ? mode : null;
  const canEdit = canPublish && (Boolean(shared) || localPagePreview);
  const groups = editablePublicContent[page];
  const fields = groups[section];
  const canSaveNamedDraft = localPagePreview || Array.isArray(shared?.namedDrafts);
  const pending = Object.keys(working).length > 0;
  const sharedVersions = shared?.versions?.length ? shared.versions : null;
  const editing = pending || postEditing;
  const previewProfile = previewLocation.page === 'businesses' && Object.hasOwn(businessProfileNames, previewLocation.section)
    ? previewLocation.section : null;
  const previewUrl = '/admin/content-preview?page=' + previewLocation.page
    + (previewProfile ? '&profile=' + previewProfile : '')
    + (shared ? '&shared=1&revision=' + shared.revision : '');
  const legacyDraft = shared ? Object.fromEntries(Object.entries(shared.drafts).map(([id, value]) => [id, { value }]))
    : saved.pageDraft;
  const currentChanges = shared?.changes ?? saved.changes;
  const drafts = listPageDrafts(shared ? shared.namedDrafts : saved.pageDrafts, legacyDraft);
  const pageLabel = pageChoices[page].label;
  const postDraftCount = (sharedPosts === null ? saved.posts : sharedPosts ?? []).filter((item) => item.draft).length;

  function setMode(next) {
    setEditorMode(next);
    if (universityProjects) window.location.hash = 'website-content';
  }

  useEffect(() => {
    if (!previewSelection) return;
    const { fieldId } = previewSelection;
    const field = fieldId && editorForm.current?.querySelector(`[data-editor-field="${CSS.escape(fieldId)}"]`);
    const target = field || editorHeading.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: field ? 'center' : 'nearest' });
  }, [previewSelection]);

  function selectFromPreview(nextPage, nextSection, fieldId) {
    if (!Object.hasOwn(editablePublicContent, nextPage)
      || !Object.hasOwn(editablePublicContent[nextPage], nextSection)
      || saving || checkingShared) return;
    if (pending && (nextPage !== page || nextSection !== section)) {
      setNotice('Save or discard your changes before opening another section from the preview.');
      return;
    }
    setPage(nextPage);
    setSection(nextSection);
    setNotice('');
    const targetField = editablePublicContent[nextPage][nextSection].find(({ id }) => id === fieldId);
    setPreviewSelection({ fieldId: targetField?.id });
  }

  async function readStories(signal) {
    if (allowLocalPagePreview) {
      if (!signal?.aborted) {
        setSharedPosts(null);
        setStoryError('');
      }
      return;
    }
    const response = await fetch('/api/admin/stories', { signal, cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    const storageDisabled = response.status === 503 && data.error === 'story_storage_not_configured';
    if (response.ok && Array.isArray(data.stories)) {
      if (!signal?.aborted) setSharedPosts(data.stories);
    } else {
      throw new Error(storageDisabled ? 'Shared story publishing is disabled on this site.'
        : 'Shared stories are unavailable. Refresh to try again.');
    }
    if (!signal?.aborted) setStoryError('');
  }

  useEffect(() => {
    if (!canEditWebsite(role)) return;
    const controller = new AbortController();
    function refresh() {
      readStories(controller.signal).catch((error) => {
        if (!controller.signal.aborted) {
          setSharedPosts(undefined);
          setStoryError(error.message);
        }
      });
    }
    refresh();
    window.addEventListener('focus', refresh);
    return () => { controller.abort(); window.removeEventListener('focus', refresh); };
  }, [role, allowLocalPagePreview]);

  const postWorkspace = {
    role, actor, refreshAccount, onEditing: setPostEditing, sharedPosts, storyError,
    refreshStories: readStories, onSaved: setSaved, csrfToken,
  };

  useEffect(() => {
    setShared(null);
    setLocalPagePreview(false);
    setCheckingShared(true);
    if (!canPublish) return;
    if (allowLocalPagePreview) {
      setLocalPagePreview(true);
      setCheckingShared(false);
      return;
    }
    const controller = new AbortController();
    async function load() {
      const response = await fetch('/api/admin/site-content', { signal: controller.signal, cache: 'no-store' });
      const content = await response.json();
      if (controller.signal.aborted) return;
      if (response.ok && Number.isInteger(content.revision) && content.drafts && content.changes) setShared(content);
      if (allowLocalPagePreview && response.status === 503 && content.error === 'staff_auth_not_configured') {
        setLocalPagePreview(true);
      }
    }
    load().catch(() => {}).finally(() => {
      if (!controller.signal.aborted) setCheckingShared(false);
    });
    return () => controller.abort();
  }, [canPublish, allowLocalPagePreview]);

  async function reloadShared() {
    const response = await fetch('/api/admin/site-content', { cache: 'no-store' });
    if (!response.ok) throw new Error('The shared content could not be loaded.');
    setShared(await response.json());
  }

  async function writeShared(method, path, data, token) {
    const response = await fetch('/api/admin/site-content' + path, {
      method, headers: staffJsonHeaders(token ?? csrfToken), body: JSON.stringify({ revision: shared.revision, ...data }),
    });
    if (response.status === 409) {
      await reloadShared();
      throw new Error('Another admin changed the saved drafts. Check the updated drafts before trying again.');
    }
    if (!response.ok) throw new Error('The shared content could not be saved. Check the fields and your permissions.');
    await reloadShared();
  }

  useEffect(() => {
    function sync(event) {
      if (event.key !== previewKey && event.key !== null) return;
      const latest = loadContentPreview();
      setSaved((current) => pending ? { ...current, posts: latest.posts } : latest);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [pending]);

  useEffect(() => {
    if (!pending) return;
    function warnBeforeLeaving(event) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [pending]);

  function discardChanges() {
    setWorking({});
    setPermissions({});
    setNamingDraft(false);
    setDraftName('');
    setSaved(loadContentPreview());
    setNotice('');
    if (shared) reloadShared().catch((error) => setNotice(error.message));
  }

  async function restore(versionId, expectedCurrentId) {
    if (!canPublish || saving || editing || drafts.length) return false;
    setSaving(true);
    try {
      const account = await refreshAccount();
      if (!canPublishWebsite(account?.role)) return false;
      if (shared) {
        await writeShared('POST', '/restore', { versionId }, account.csrfToken);
        setNotice('Version restored to the public site. The previous publication is still in history.');
        return true;
      }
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
    } catch (error) {
      setNotice(shared ? error.message : 'The version could not be restored. Your current preview is still saved.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  function selectPage(next) {
    const nextSection = next === 'shared' ? 'identity' : Object.keys(editablePublicContent[next])[0];
    setPage(next);
    setSection(nextSection);
    setPreviewLocation({ page: next, section: nextSection });
    setNotice('');
  }

  async function save(event) {
    event.preventDefault();
    if (!pending || saving || !canEdit || checkingShared || !canSaveNamedDraft) return;
    if (!namingDraft) {
      setNamingDraft(true);
      return;
    }
    const submission = {
      name: draftName.trim(), page, section,
      changes: Object.fromEntries(Object.entries(working).map(([id, value]) => [id, {
        value, ...(permissions[id] && { permission: permissions[id] }),
      }])),
    };
    const issue = namedPageDraftIssue(submission);
    if (issue) { setNotice(issue); return; }
    setSaving(true);
    try {
      const account = await refreshAccount();
      if (!canPublishWebsite(account?.role)) {
        setNotice('An admin account is required to save page edits.');
        return;
      }
      if (shared) await writeShared('POST', '/drafts', submission, account.csrfToken);
      else {
        const latest = loadContentPreview();
        if (Object.keys(working).some((id) => latest.changes[id] !== saved.changes[id])) {
          setNotice('This section changed in another tab. Discard your unsaved changes to reload it.');
          return;
        }
        setSaved(saveContentPreview({ ...latest, pageDrafts: [
          ...(latest.pageDrafts ?? []), { ...submission, id: crypto.randomUUID() },
        ] }));
      }
      setWorking({});
      setPermissions({});
      setNamingDraft(false);
      setDraftName('');
      setMode('review');
      setNotice('Draft saved. Open it below to review or preview the changes.');
    } catch (error) {
      setNotice(shared ? error.message : 'The preview could not save. Try again or choose a smaller photo.');
    } finally {
      setSaving(false);
    }
  }

  async function reviewDrafts(selected, approve) {
    if (!canEdit || saving || editing || !selected.length) return false;
    if (approve && !mergeDraftChanges(selected)) {
      setNotice('The selected drafts give the same field different values. Review and approve them separately.');
      return false;
    }
    setSaving(true);
    try {
      const account = await refreshAccount();
      if (!canPublishWebsite(account?.role)) return false;
      const ids = selected.map(({ id }) => id);
      if (shared) await writeShared('POST', '/review-drafts', { ids, approve }, account.csrfToken);
      else {
        const latest = loadContentPreview();
        const current = listPageDrafts(latest.pageDrafts, latest.pageDraft);
        if (selected.some((item) => JSON.stringify(current.find(({ id }) => id === item.id)) !== JSON.stringify(item))) {
          setSaved(latest);
          setNotice('Drafts changed in another tab. Review the updated list before continuing.');
          return false;
        }
        const next = reviewLocalPageDrafts(latest, ids, approve, account.role);
        if (!next) throw new Error('The selected drafts could not be reviewed.');
        setSaved(saveContentPreview(next));
      }
      setNotice(approve ? (shared ? 'Selected drafts published to the public site.' : 'Selected drafts applied to this browser’s preview.')
        : 'Selected drafts discarded.');
      return true;
    } catch (error) {
      setNotice(error.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function withdrawPhoto(field, source) {
    if (!canEdit || saving || editing ||
      !window.confirm(shared
        ? 'Withdraw this photo from the public site, pending drafts, and version history?'
        : 'Withdraw this photo from the browser preview, pending drafts, and version history?')) return;
    setSaving(true);
    try {
      const account = await refreshAccount();
      if (!canPublishWebsite(account?.role)) return;
      if (shared) {
        await writeShared('POST', '/photos/withdraw', { fieldId: field.id, value: source }, account.csrfToken);
        setNotice('Photo withdrawn from published pages, drafts, and version history.');
        return;
      }
      const latest = loadContentPreview();
      if (latest.changes[field.id] !== source) {
        setSaved(latest);
        setNotice('This photo changed in another tab. Review the latest version before withdrawing it.');
        return;
      }
      setSaved(saveContentPreview(nextContentVersion(latest, latest, {
        label: 'Withdrew photo consent', scope: pageLabel, detail: field.label, role: account.role,
      }, { withdrawal: { photoSources: [source] } })));
      setNotice('Photo withdrawn from the preview, drafts, and version history.');
    } catch {
      setNotice('The photo could not be withdrawn. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return <div className="site-editor">
    <div className="admin-section-heading admin-heading-with-action">
      <div><h2>Website Content</h2><p>{canPublish
        ? 'Edit website pages, review posts, and manage university projects.'
        : canOpenUniversity ? 'Draft posts and manage university projects.' : 'Draft posts for an admin to review.'}</p></div>
    </div>
    <div className="editor-toolbar content-mode" role="group" aria-label="Content tools">
      {canPublish && <>
      <button type="button" aria-pressed={mode === 'edit'} disabled={postEditing || saving} onClick={() => setMode('edit')}>Edit content</button>
      <QueueNotification count={drafts.length} countLabel="saved drafts" aria-pressed={mode === 'review'}
        disabled={!canEdit || editing || saving} onClick={() => {
        setSaved(loadContentPreview());
        setNotice('');
        setMode('review');
      }}>Page drafts</QueueNotification>
      {(localPagePreview || sharedVersions) && <button type="button" aria-pressed={mode === 'history'} disabled={editing || saving} onClick={() => {
        setSaved(loadContentPreview());
        setNotice('');
        setMode('history');
      }}>Version history</button>}
      </>}
      {canEditWebsite(role) && <>
        <button type="button" aria-pressed={postMode === 'make-post'} disabled={editing || saving}
          onClick={() => setMode('make-post')}>Make a post</button>
        <button type="button" aria-pressed={postMode === 'edit-posts'} disabled={editing || saving}
          onClick={() => setMode('edit-posts')}>Edit posts</button>
      </>}
      {canPublish &&
      <QueueNotification count={postDraftCount} aria-pressed={mode === 'posts-review'} disabled={editing || saving}
        onClick={() => setMode('posts-review')}>Review post drafts</QueueNotification>}
      {canOpenUniversity && <button type="button" aria-pressed={universityProjects} disabled={editing || saving}
        onClick={() => { setNotice(''); window.location.hash = 'website-content/university'; }}>University Projects</button>}
    </div>
    <section className="content-edit-board" aria-label="Editor workspace">
    {universityProjects && (universityPreview ? <UniversityPreview /> : canOpenUniversity ? (
      <UniversityBoard role={role} csrfToken={csrfToken} onEditPage={canEdit ? () => {
        selectPage('university');
        setMode('edit');
      } : undefined} />
    ) : <p>University Projects is available to staff editors and admins with shared access.</p>)}
    {canPublish && mode === 'edit' && !canEdit && <p role="status">{checkingShared
      ? 'Checking page content storage…'
      : 'Shared page editing is unavailable. Refresh to try again.'}</p>}
    {canEdit && (mode === 'edit' || mode === 'preview') && <nav className="editor-toolbar content-page-tabs" aria-label="Public pages">
      {Object.entries(pageChoices).map(([key, { label }]) =>
        <button type="button" key={key} aria-pressed={previewLocation.page === key} disabled={editing || saving || checkingShared}
          onClick={() => selectPage(key)}>{label}</button>)}
    </nav>}
    {localPagePreview && ['edit', 'preview', 'review'].includes(mode) &&
      <p className="admin-feedback">Public page publishing is unavailable. Page edits stay in this browser’s preview.</p>}
    {pending && <p>Save or discard your changes before switching sections.</p>}
    {notice && <p role="status" className="admin-feedback">{notice}</p>}
    {canEdit && mode === 'preview' && <div className="editor-full-preview">
      <div className="editor-preview-title">
        <div><strong>Page preview</strong><span>{pageChoices[previewLocation.page].label}</span></div>
        <button type="button" onClick={() => setMode('edit')}>Back to editing</button>
      </div>
      <iframe key={previewUrl} className="content-page-preview" title={pageChoices[previewLocation.page].label + ' page preview'} src={previewUrl} />
    </div>}
    {canEdit && mode === 'review' && <PageDraftQueue drafts={drafts} currentChanges={currentChanges}
      pageChoices={pageChoices} groupNames={groupNames} busy={saving} shared={Boolean(shared)} onReview={reviewDrafts} />}
    {postMode && <HomepagePosts key={postMode} {...postWorkspace}
      initialPost={postMode === 'make-post' ? initialPost : null} creating={postMode === 'make-post'}
      onCreationClosed={() => setMode('edit-posts')} reviewOnly={canPublish && postMode === 'posts-review'} />}
    {(localPagePreview || sharedVersions) && mode === 'history' && <ContentHistory saved={saved} versions={sharedVersions} previewUrl={previewUrl} pageLabel={pageLabel}
      canEdit={canPublish && !drafts.length} busy={saving} onRestore={restore} />}
    {mode === 'history' && canPublish && drafts.length > 0 && <p>Publish or discard page drafts before restoring a version.</p>}
    {canEdit && mode === 'edit' && <div className="content-editor-workspace">
      <PageEditorPreview key={previewUrl} url={previewUrl} section={previewLocation.section}
        label={groupNames[section] ?? section} working={working}
        previewDisabled={editing || saving || checkingShared} openPreview={() => setMode('preview')}
        onSelectSection={selectFromPreview} openPosts={() => setMode('edit-posts')} />
      <form ref={editorForm} className="admin-panel admin-form content-fields" onSubmit={save}>
      <label>Page section
        <select value={section} disabled={pending || saving} onChange={(event) => {
          const nextSection = event.target.value;
          setSection(nextSection);
          if (previewLocation.page === page) setPreviewLocation({ page, section: nextSection });
          setNotice('');
        }}>
          {Object.keys(groups).map((key) => <option key={key} value={key}>{groupNames[key] ?? key}</option>)}
        </select>
      </label>
      <h3 ref={editorHeading} tabIndex={-1}>Edit {groupNames[section] ?? section}</h3>
      {(section === 'updates' || page === 'updates') && (
        <p className="admin-feedback">
          Use <button type="button" onClick={() => setMode('edit-posts')} disabled={editing || saving}>Edit posts</button>{' '}
          to update published blog posts.
        </p>
      )}
      <fieldset className="editor-form-fields" disabled={!canEdit || saving || checkingShared}>
        {fields.map((field) => {
          const value = working[field.id] ?? (field.id === homeIntroBodyId
            ? homeIntroBody(currentChanges)
            : currentChanges[field.id] ?? field.value);
          const update = (next) => setWorking((changes) => ({ ...changes, [field.id]: next }));
          if (supportsCopyFormatting(field)) return <FormattedCopyField key={field.id} field={field} value={value} onChange={update} />;
          if (field.kind === 'link') return <LinkDestination key={field.id} field={field} value={value} onChange={update} />;
          if (Array.isArray(field.options) && field.options.length > 0) {
            return <label key={field.id}>{field.label}
              <select data-editor-field={field.id} value={value} onChange={(event) => update(event.target.value)}>
                {!field.options.some((opt) => opt.value === value) && value && (
                  <option value={value}>Current value ({value})</option>
                )}
                {field.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              {field.hint && <small className="admin-hint">{field.hint}</small>}
            </label>;
          }
          return field.kind === 'photo'
            ? <EditPhoto key={field.id} field={field} value={value} permission={Object.hasOwn(permissions, field.id) ? permissions[field.id]
                : saved.photoPermissions?.[field.id]}
                change={(src, permission) => { update(src); setPermissions((all) => ({ ...all, [field.id]: permission })); }}
                onWithdraw={canEdit && !editing && value.startsWith('data:image/jpeg;') && value === currentChanges[field.id]
                  ? () => withdrawPhoto(field, value) : undefined} />
            : <label key={field.id}>{field.label}
                {field.kind === 'multiline' || field.value.length > 90
                  ? <textarea data-editor-field={field.id} rows={3} value={value} onChange={(event) => update(event.target.value)} />
                  : <input data-editor-field={field.id} type={field.kind === 'count' ? 'number' : field.kind === 'date' ? 'date' : 'text'}
                      min={field.kind === 'count' ? 0 : undefined} max={field.kind === 'date' ? '9999-12-31' : undefined}
                      value={value} onChange={(event) => update(event.target.value)} />}
                {field.hint && <small className="admin-hint">{field.hint}</small>}
              </label>;
        })}
      </fieldset>
      {shared && !canSaveNamedDraft && <p role="status">Named drafts and uploads need the latest website database update.</p>}
      {namingDraft && <label>Draft name
        <input autoFocus required maxLength={100} value={draftName} onChange={(event) => setDraftName(event.target.value)}
          placeholder="Example: Homepage headline refresh" />
      </label>}
      {canEdit && <div className="admin-actions">
        <button type="submit" className="admin-primary" disabled={!pending || saving || checkingShared || !canSaveNamedDraft}>Save draft</button>
        {pending && <button type="button" disabled={saving} onClick={discardChanges}>Discard changes</button>}
      </div>}
      </form>
    </div>}
    </section>
    <details className="admin-panel" style={{ marginTop: '1rem' }}>
      <summary><strong>Photo library &amp; consent status ({PHOTO_LIBRARY.length} photos)</strong></summary>
      <p style={{ marginTop: '0.5rem' }}>
        Photos showing identifiable children stay blocked from public pages until guardian consent is recorded.
      </p>
      <div className="admin-rows">
        {PHOTO_LIBRARY.map((photo) => (
          <div className="content-post-row" key={photo.id}>
            <div>
              <strong>{photo.label}</strong>{' '}
              <span className="admin-badge">{photo.consentStatus}</span>
              {photo.containsChildren && photo.consentStatus !== 'confirmed' && (
                <span className="admin-badge">Guardian consent not recorded</span>
              )}
              <p><small>{photo.src} · {photo.width}×{photo.height} · {photo.consentNote}</small></p>
            </div>
          </div>
        ))}
      </div>
    </details>
  </div>;
}
