import React, { useEffect, useState } from 'react';
import { WebsiteContentForm } from './WebsiteContentForm.jsx';
import { canEditWebsite, canPublishWebsite, contentIssue, updateSampleEntries, withdrawSampleConsent } from './sampleWebsite.js';
import { loadContentPreview, nextContentVersion, previewKey, saveContentPreview } from './contentPreviewStore.js';
import { staffJsonHeaders } from './staffRequests.js';
import { postDestination, postDestinations } from '../../../server/lib/website-post-destinations.js';

export function HomepagePosts({ role, actor, refreshAccount, onEditing, onSaved, initialPost, reviewOnly,
  sharedPosts, storyError, refreshStories, csrfToken, destination = 'blog' }) {
  const [posts, setPosts] = useState(() => loadContentPreview().posts);
  const [selected, setSelected] = useState(() => initialPost ? {
    item: { id: crypto.randomUUID(), kind: 'story', owner: actor }, value: initialPost,
  } : null);
  const [remove, setRemove] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const editing = Boolean(selected);
  const canEdit = canEditWebsite(role);
  const canPublish = canPublishWebsite(role);
  const shared = Array.isArray(sharedPosts);
  const destinationDetails = postDestinations[destination];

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
    setSelected({ item, value: item.draft?.value ?? item.published ?? { destination, title: '', body: '', images: [], consent: [] } });
    setMessage('');
    setRemove(null);
  }

  async function writeStory(item, change, withdrawal, token) {
    const revision = item.revision;
    const url = '/api/admin/stories/' + item.id;
    let path = url;
    let method = 'DELETE';
    const data = { revision };
    if (withdrawal?.photoId) {
      method = 'POST';
      path += '/photos/' + withdrawal.photoId + '/withdraw';
    } else if (change?.draft) {
      method = 'PUT';
      path += '/draft';
      const story = change.draft.value;
      data.story = { ...story, images: story.images.filter((image) => !image.src.startsWith('/api/admin/reports/')) };
    } else if (change?.published) {
      method = 'POST';
      path += '/publish';
    } else if (withdrawal?.postId) {
      data.withdrawal = true;
    }
    const response = await fetch(path, { method, headers: staffJsonHeaders(token), body: JSON.stringify(data) });
    if (response.status === 409) {
      await refreshStories();
      setSelected(null);
      setRemove(null);
      throw new Error('This story changed. Open the latest version and try again.');
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || 'The story could not be saved. Check your access and try again.');
    }
    await refreshStories();
  }

  async function save(item, change, label, feedback, withdrawal) {
    if (!canEdit || busy) return;
    setBusy(true);
    try {
      const account = await refreshAccount() ?? {};
      const { role, email } = account;
      const draftOnly = change?.draft && change.published === item.published;
      const allowed = canPublishWebsite(role) || (role === 'editor' && draftOnly
        && !item.published && (shared || item.owner === (email ?? actor)));
      if (!allowed) {
        setMessage('This account cannot change that post.');
        return;
      }
      if (shared) {
        await writeStory(item, change, withdrawal, account.csrfToken ?? csrfToken);
        setSelected(null);
        setRemove(null);
        setMessage(feedback);
        return;
      }
      const latest = loadContentPreview();
      const previous = item.draft || item.published ? item : undefined;
      const posts = updateSampleEntries(latest.posts, previous, change);
      if (!posts) {
        setPosts(latest.posts);
        onSaved?.(latest);
        setSelected(null);
        setRemove(null);
        setMessage('This post changed in another tab. Open the latest version and try again.');
        return;
      }
      const next = nextContentVersion(latest, { ...latest, posts }, {
        label,
        scope: postDestinations[postDestination(change?.draft?.value ?? change?.published ?? item.draft?.value ?? item.published)].tab,
        detail: withdrawal?.postId ? 'Story consent withdrawn'
          : change?.draft?.value?.title || change?.published?.title || item.draft?.value?.title || item.published?.title || 'Untitled post',
        postId: item.id,
        role,
      }, { withdrawal });
      const stored = next === latest ? latest : saveContentPreview(next);
      setPosts(stored.posts);
      onSaved?.(stored);
      setSelected(null);
      setRemove(null);
      setMessage(next === latest ? 'No changes to save.' : feedback);
    } catch (error) {
      setMessage(shared ? error.message : 'The post could not save. Try again or use smaller photos.');
    } finally {
      setBusy(false);
    }
  }

  function publish() {
    const { item, value } = selected;
    if (!canPublish || value !== item.draft?.value) return;
    const issue = contentIssue(value);
    if (issue) setMessage(issue);
    else save(item, { ...item, published: value, draft: null, publishedAt: item.publishedAt ?? new Date().toISOString() },
      'Published a post', shared ? 'Post published to the public site.' : 'Post published to the browser preview.');
  }

  function confirmRemoval() {
    const { item, photo, withdrawStory } = remove;
    if (photo) {
      save(item, withdrawSampleConsent(item, photo), 'Withdrew photo consent',
        shared ? 'Photo withdrawn from the published story.' : 'Photo withdrawn from the preview and history.',
        { photoSources: [photo.src], photoId: photo.id });
    } else if (withdrawStory) {
      save(item, null, 'Withdrew story consent', shared ? 'Story withdrawn from the public site.'
        : 'Story withdrawn from the preview and history.', { postId: item.id });
    } else {
      save(item, null, 'Removed a post', shared ? 'Story removed from the public site.' : 'Post removed from the preview.');
    }
  }

  function removalPrompt() {
    const withdrawal = remove.photo || remove.withdrawStory;
    return <div className="admin-feedback">
      <p>{shared
        ? (remove.photo ? 'Withdraw this photo from the published story and its draft?' : 'Remove this story from the public site and discard its draft?')
        : withdrawal
          ? 'Withdraw consent? This removes the item from the preview and all saved versions.'
          : 'Remove this post from the preview and discard its draft? Earlier versions will remain available.'}</p>
      {remove.photo && selected?.value !== (selected?.item.draft?.value ?? selected?.item.published) &&
        <p>Save any edits you want to keep before confirming the withdrawal.</p>}
      <div className="admin-actions">
        <button type="button" className="admin-danger" disabled={busy} onClick={confirmRemoval}>
          {withdrawal ? 'Confirm withdrawal' : 'Confirm removal'}
        </button>
        <button type="button" disabled={busy} onClick={() => setRemove(null)}>Cancel removal</button>
      </div>
    </div>;
  }

  if (!canEdit) return <p>Story drafts are available to editors and admins.</p>;
  if (sharedPosts === undefined) return <p role="status">{storyError || 'Loading stories…'}</p>;
  const visible = (sharedPosts ?? posts).filter((item) => {
    if (reviewOnly ? !item.draft : postDestination(item.draft?.value ?? item.published) !== destination) return false;
    return canPublish || ((shared || item.owner === actor) && item.draft && !item.published);
  });
  const hasWithdrawal = remove?.photo || remove?.withdrawStory;
  const published = selected?.item.published;
  const withdrawalControls = canPublish && published && <fieldset className="editor-permissions">
    <legend>Withdraw published consent</legend>
    <div className="admin-actions">
      <button type="button" disabled={busy}
        onClick={() => setRemove({ item: selected.item, withdrawStory: true })}>Withdraw story consent</button>
      {published.images.map((photo) => <button key={photo.id} type="button" disabled={busy}
        onClick={() => setRemove({ item: selected.item, photo })}>Withdraw photo: {photo.alt}</button>)}
    </div>
    {hasWithdrawal && remove.item.id === selected.item.id && removalPrompt()}
  </fieldset>;

  return <section className="admin-panel content-posts">
    <div className="admin-panel-heading">
      <div><h3>{reviewOnly ? 'Review post drafts' : destinationDetails.tab}</h3></div>
      {canEdit && !reviewOnly && <button type="button" className="admin-primary" disabled={busy}
        onClick={() => edit({ id: crypto.randomUUID(), kind: 'story', owner: actor })}>{destinationDetails.add}</button>}
    </div>
    {!shared && <p className="admin-feedback">Live publishing is unavailable. This browser preview keeps its own drafts and posts.</p>}
    {message && !selected && <p className="admin-feedback" role="status">{message}</p>}
    {selected && canEdit && <WebsiteContentForm item={selected.item} value={selected.value} busy={busy} shared={shared}
      onChange={(value) => { setSelected({ ...selected, value }); setMessage(''); }} onClose={() => { setSelected(null); setRemove(null); }}
      withdrawalControls={withdrawalControls} message={message} canPublish={canPublish}
      onSave={() => save(selected.item, { ...selected.item, draft: { value: selected.value, status: 'Draft' } }, 'Saved a post draft', 'Draft saved.')}
      onPublish={canPublish && selected.value === selected.item.draft?.value ? publish : undefined} />}
    {!visible.length && !selected && <p>{reviewOnly ? 'No post drafts are waiting for review.' : 'No posts to show yet.'}</p>}
    {visible.map((item) => {
      const target = postDestinations[postDestination(item.draft?.value ?? item.published)];
      return <div className="content-post-row" key={item.id}>
      <p><strong>{item.draft?.value?.title || item.published?.title || 'Untitled draft'}</strong> <span className="admin-pill">{target.label}</span>
        {' · '}{item.draft ? 'Draft awaiting review' : shared ? 'Published' : 'Published in preview'}</p>
      {canPublish && item.draft && item.owner && <p>Drafted by {item.owner}</p>}
      {canEdit && <div className="admin-actions">
        <button type="button" disabled={busy} onClick={() => edit(item)}>{canPublish && item.draft ? 'Review draft' : 'Edit post'}</button>
        {canPublish && item.draft && <a className="content-preview-link" target="_blank" rel="noreferrer"
          href={'/admin/content-preview?page=' + target.page + '&post=' + encodeURIComponent(item.id) + (shared ? '&storyShared=1' : '')}>
          Open draft preview <span aria-hidden="true">↗</span></a>}
        {!shared && item.published && <button type="button"
          onClick={() => window.open('/admin/content-preview?page=' + target.page + '&publishedPost=' + encodeURIComponent(item.id),
            '_blank', 'noopener,noreferrer')}>Open published preview <span aria-hidden="true">↗</span></button>}
        {canPublish && <button type="button" disabled={busy} onClick={() => { setRemove({ item }); setSelected(null); }}>Remove post</button>}
      </div>}
      {canPublish && remove?.item.id === item.id && !hasWithdrawal && removalPrompt()}
    </div>;
    })}
  </section>;
}
