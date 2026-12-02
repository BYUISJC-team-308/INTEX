import React, { useEffect, useState } from 'react';
import { WebsiteContentForm } from './WebsiteContentForm.jsx';
import { canEditWebsite, canPublishWebsite, contentIssue, updateSampleEntries, withdrawSampleConsent } from './sampleWebsite.js';
import { loadContentPreview, nextContentVersion, previewKey, saveContentPreview } from './contentPreviewStore.js';

export function HomepagePosts({ role, refreshAccount, onEditing }) {
  const [posts, setPosts] = useState(() => loadContentPreview().posts);
  const [selected, setSelected] = useState(null);
  const [remove, setRemove] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const editing = Boolean(selected);
  const canEdit = canEditWebsite(role);
  const canPublish = canPublishWebsite(role);

  useEffect(() => {
    onEditing(editing);
    return () => onEditing(false);
  }, [editing, onEditing]);

  useEffect(() => {
    function sync(event) {
      if (!editing && !remove && (event.key === previewKey || event.key === null)) setPosts(loadContentPreview().posts);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [editing, remove]);

  function edit(item) {
    setSelected({ item, value: item.draft?.value ?? item.published ?? { title: '', body: '', images: [], consent: [] } });
    setMessage('');
    setRemove(null);
  }

  async function save(item, change, label, feedback, withdrawal) {
    if (!canEdit || busy) return;
    setBusy(true);
    try {
      const { role } = await refreshAccount() ?? {};
      const draftOnly = change?.draft && change.published === item.published;
      if (draftOnly || withdrawal ? !canEditWebsite(role) : !canPublishWebsite(role)) {
        setMessage('Choose the appropriate preview role for this action.');
        return;
      }
      const latest = loadContentPreview();
      const previous = item.draft || item.published ? item : undefined;
      const posts = updateSampleEntries(latest.posts, previous, change);
      if (!posts) {
        setPosts(latest.posts);
        setSelected(null);
        setRemove(null);
        setMessage('This post changed in another tab. Open the latest version and try again.');
        return;
      }
      const next = nextContentVersion(latest, { ...latest, posts }, {
        label,
        scope: 'Home · Homepage posts',
        detail: withdrawal?.postId ? 'Story consent withdrawn'
          : change?.draft?.value?.title || change?.published?.title || item.draft?.value?.title || item.published?.title || 'Untitled post',
        postId: item.id,
        role,
      }, { withdrawal });
      const stored = next === latest ? latest : saveContentPreview(next);
      setPosts(stored.posts);
      setSelected(null);
      setRemove(null);
      setMessage(next === latest ? 'No changes to save.' : feedback);
    } catch {
      setMessage('The post could not save. Try again or use smaller photos.');
    } finally {
      setBusy(false);
    }
  }

  function publish() {
    const { item, value } = selected;
    if (!canPublish || value !== item.draft?.value) return;
    const issue = contentIssue(value);
    if (issue) setMessage(issue);
    else save(item, { ...item, published: value, draft: null }, 'Published a post', 'Post published to the homepage preview.');
  }

  function confirmRemoval() {
    const { item, photo, withdrawStory } = remove;
    if (photo) {
      save(item, withdrawSampleConsent(item, photo), 'Withdrew photo consent', 'Photo withdrawn from the preview and history.',
        { photoSources: [photo.src] });
    } else if (withdrawStory) {
      save(item, null, 'Withdrew story consent', 'Story withdrawn from the preview and history.', { postId: item.id });
    } else {
      save(item, null, 'Removed a post', 'Post removed from the preview.');
    }
  }

  return <section className="admin-panel content-posts">
    <div className="admin-panel-heading">
      <div><h3>Homepage posts</h3><p>Share sample updates from recent charity work.</p></div>
      {canEdit && <button type="button" className="admin-primary" disabled={busy}
        onClick={() => edit({ id: crypto.randomUUID(), kind: 'story' })}>Add post</button>}
    </div>
    {message && <p className="admin-feedback" role="status">{message}</p>}
    {selected && canEdit && <WebsiteContentForm item={selected.item} value={selected.value} busy={busy}
      onChange={(value) => setSelected({ ...selected, value })} onClose={() => setSelected(null)}
      onSave={() => save(selected.item, { ...selected.item, draft: { value: selected.value, status: 'Draft' } }, 'Saved a post draft', 'Draft saved.')}
      onPublish={canPublish && selected.value === selected.item.draft?.value ? publish : undefined} />}
    {!posts.length && !selected && <p>No sample posts yet.</p>}
    {posts.map((item) => <div className="content-post-row" key={item.id}>
      <p><strong>{item.draft?.value?.title || item.published?.title || 'Untitled draft'}</strong> · {item.draft ? 'Draft awaiting review' : 'Published in preview'}</p>
      {canEdit && <div className="admin-actions">
        <button type="button" disabled={busy} onClick={() => edit(item)}>{canPublish && item.draft ? 'Review draft' : 'Edit post'}</button>
        {item.draft && <a className="content-preview-link" href={'/admin/content-preview?page=home&post=' + encodeURIComponent(item.id)}
          target="_blank" rel="noreferrer">Open draft preview ↗</a>}
        {canPublish && <button type="button" disabled={busy} onClick={() => { setRemove({ item }); setSelected(null); }}>Remove post</button>}
        {item.published && <button type="button" disabled={busy}
          onClick={() => { setRemove({ item, withdrawStory: true }); setSelected(null); }}>Withdraw story consent</button>}
      </div>}
      {canEdit && item.published?.images.map((photo) => <button key={photo.id} type="button" disabled={busy}
        onClick={() => { setRemove({ item, photo }); setSelected(null); }}>
        Withdraw photo: {photo.alt}
      </button>)}
      {remove?.item.id === item.id && (canPublish || (canEdit && (remove.photo || remove.withdrawStory))) && <div className="admin-feedback">
        <p>{remove.photo || remove.withdrawStory
          ? 'Withdraw consent? This removes the item from the preview and all saved versions.'
          : 'Remove this post from the preview and discard its draft? Earlier versions will remain available.'}</p>
        <button type="button" className="admin-danger" disabled={busy} onClick={confirmRemoval}>
          {remove.photo || remove.withdrawStory ? 'Confirm withdrawal' : 'Confirm removal'}
        </button>
        <button type="button" disabled={busy} onClick={() => setRemove(null)}>Cancel</button>
      </div>}
    </div>)}
  </section>;
}
