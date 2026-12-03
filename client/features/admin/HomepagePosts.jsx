import React, { useEffect, useState } from 'react';
import { DraftChanges, DraftReviewQueue } from './DraftReviewQueue.jsx';
import { WebsiteContentForm } from './WebsiteContentForm.jsx';
import { canEditWebsite, canPublishWebsite, contentIssue, updateSampleEntries, withdrawSampleConsent } from './sampleWebsite.js';
import { loadContentPreview, nextContentVersion, previewKey, saveContentPreview } from './contentPreviewStore.js';
import { staffJsonHeaders } from './staffRequests.js';
import { postDestination, postDestinations } from '../../../server/lib/website-post-destinations.js';

export function HomepagePosts({ role, actor, refreshAccount, onEditing, onSaved, initialPost, reviewOnly,
  sharedPosts, storyError, refreshStories, csrfToken, creating, onCreationClosed }) {
  const [posts, setPosts] = useState(() => loadContentPreview().posts);
  const [selected, setSelected] = useState(() => creating ? {
    item: { id: crypto.randomUUID(), kind: 'story', owner: actor },
    value: initialPost ?? { destination: 'blog', title: '', body: '', images: [], consent: [] },
  } : null);
  const [remove, setRemove] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(Boolean(initialPost));
  const editing = Boolean(selected);
  const canEdit = canEditWebsite(role);
  const canPublish = canPublishWebsite(role);
  const shared = Array.isArray(sharedPosts);

  useEffect(() => {
    onEditing(dirty || busy);
    return () => onEditing(false);
  }, [dirty, busy, onEditing]);

  useEffect(() => {
    function sync(event) {
      if (!editing && !remove && (event.key === previewKey || event.key === null)) setPosts(loadContentPreview().posts);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [editing, remove]);

  function edit(item) {
    setSelected({ item, value: item.draft?.value ?? item.published ?? { destination: 'blog', title: '', body: '', images: [], consent: [] } });
    setMessage('');
    setRemove(null);
    setDirty(false);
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
    } else if (withdrawal?.postId) {
      data.withdrawal = true;
    }
    const response = await fetch(path, { method, headers: staffJsonHeaders(token), body: JSON.stringify(data) });
    if (response.status === 409) {
      await refreshStories();
      setSelected(null);
      setRemove(null);
      setDirty(false);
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
      const allowed = canPublishWebsite(role) || (role === 'editor' && (draftOnly || (!change && !withdrawal))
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
        setDirty(false);
        if (creating) onCreationClosed();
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
        setDirty(false);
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
      setDirty(false);
      if (creating) onCreationClosed();
    } catch (error) {
      setMessage(shared ? error.message : 'The post could not save. Try again or use smaller photos.');
    } finally {
      setBusy(false);
    }
  }

  async function reviewDrafts(rows, approve) {
    if (!canPublish || busy || !rows.length) return false;
    setBusy(true);
    setMessage('');
    try {
      const account = await refreshAccount();
      if (!canPublishWebsite(account?.role)) throw new Error('An admin is required to review posts.');
      const selectedPosts = rows.map(({ item }) => item);
      if (shared) {
        const response = await fetch('/api/admin/stories/review-drafts', {
          method: 'POST', headers: staffJsonHeaders(account.csrfToken ?? csrfToken),
          body: JSON.stringify({ approve, selected: selectedPosts.map(({ id, revision }) => ({ id, revision })) }),
        });
        if (response.status === 409) {
          await refreshStories();
          throw new Error('A selected draft changed. Check the updated queue and try again.');
        }
        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          throw new Error(error.message || 'The selected drafts could not be reviewed.');
        }
        await refreshStories();
      } else {
        const latest = loadContentPreview();
        let nextPosts = latest.posts;
        for (const item of selectedPosts) {
          const issue = approve && contentIssue(item.draft.value);
          if (issue) throw new Error((item.draft.value.title || 'Untitled draft') + ' — ' + issue);
          const next = approve
            ? { ...item, published: item.draft.value, draft: null, publishedAt: item.publishedAt ?? new Date().toISOString() }
            : item.published ? { ...item, draft: null } : null;
          nextPosts = updateSampleEntries(nextPosts, item, next);
          if (!nextPosts) {
            setPosts(latest.posts);
            onSaved?.(latest);
            throw new Error('A selected draft changed. Check the updated queue and try again.');
          }
        }
        const updated = nextContentVersion(latest, { ...latest, posts: nextPosts }, {
          label: approve ? 'Published selected post drafts' : 'Discarded selected post drafts',
          scope: 'Website posts', detail: selectedPosts.map(({ draft }) => draft.value.title).join(', '), role: account.role,
        });
        const stored = saveContentPreview(updated);
        setPosts(stored.posts);
        onSaved?.(stored);
      }
      setMessage(approve ? (shared ? 'Selected drafts published.' : 'Selected drafts published to this browser’s preview.') : 'Selected drafts discarded.');
      return true;
    } catch (error) {
      setMessage(error.message);
      return false;
    } finally {
      setBusy(false);
    }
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
      <p>{!remove.item.published ? 'Delete this unpublished post draft?'
        : shared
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
    if (reviewOnly && !item.draft) return false;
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

  if (reviewOnly) {
    const drafts = visible.map((item) => {
      const value = item.draft.value;
      const target = postDestinations[postDestination(value)];
      return {
        item, id: item.id, name: value.title || 'Untitled draft',
        summary: <><span className="admin-pill">{target.label}</span>{item.owner && ' · Drafted by ' + item.owner}</>,
        previewUrl: postPreviewUrl(item, true, shared),
        details: <PostChanges before={item.published} after={value} />,
      };
    });
    return <>
      {message && <p className="admin-feedback" role="status">{message}</p>}
      <DraftReviewQueue title="Review post drafts" empty="No post drafts are waiting for review." drafts={drafts}
        busy={busy} shared={shared} onReview={reviewDrafts} previewLabel="Preview post" />
    </>;
  }

  return <section className="admin-panel content-posts">
    <h3>{creating ? 'Make a post' : 'Edit posts'}</h3>
    {!shared && <p className="admin-feedback">Edits in this preview stay in your browser.</p>}
    {message && !selected && <p className="admin-feedback" role="status">{message}</p>}
    {selected && <WebsiteContentForm item={selected.item} value={selected.value} busy={busy} shared={shared}
      onChange={(value) => { setSelected({ ...selected, value }); setDirty(true); setMessage(''); }}
      onClose={() => {
        setSelected(null);
        setRemove(null);
        setDirty(false);
        if (creating) onCreationClosed();
      }}
      withdrawalControls={withdrawalControls} message={message}
      chooseDestination={creating && !initialPost}
      onSave={() => save(selected.item, { ...selected.item, draft: { value: selected.value, status: 'Draft' } }, 'Saved a post draft', 'Draft saved.')}/>}
    {!creating && !visible.length && <p>No posts to show yet.</p>}
    {!creating && visible.map((item) => {
      const target = postDestinations[postDestination(item.draft?.value ?? item.published)];
      return <div className="content-post-row" key={item.id}>
        <p><strong>{item.draft?.value?.title || item.published?.title || 'Untitled draft'}</strong> <span className="admin-pill">{target.label}</span>
          {' '}<span className={`admin-pill post-status--${item.draft ? 'draft' : 'published'}`}>{item.draft ? 'Draft' : 'Published'}</span></p>
        <div className="admin-actions">
          <button type="button" disabled={busy || dirty} onClick={() => edit(item)}>Edit post</button>
          {canPublish && (item.draft || (!shared && item.published)) && <button type="button"
            onClick={() => window.open(postPreviewUrl(item, Boolean(item.draft), shared), '_blank', 'noopener,noreferrer')}>
            Preview post
          </button>}
          <button type="button" disabled={busy || dirty} onClick={() => { setRemove({ item }); setSelected(null); }}>Delete post</button>
        </div>
        {remove?.item.id === item.id && !hasWithdrawal && removalPrompt()}
      </div>;
    })}
  </section>;
}

function postPreviewUrl(item, draft, shared) {
  const target = postDestinations[postDestination(draft ? item.draft?.value : item.published)];
  return '/admin/content-preview?page=' + target.page + (draft ? '&post=' : '&publishedPost=') + encodeURIComponent(item.id)
    + (shared && draft ? '&storyShared=1' : '');
}

function PostChanges({ before, after }) {
  const fields = [
    ['title', 'Title'], ['body', after.destination === 'university' ? 'Problem brief' : 'Post text'],
    ['rubric', 'Evaluation rubric'], ['location', 'Location'], ['beneficiaries', 'Who it helped'],
    ['linkLabel', 'Button text'], ['linkPage', 'Button destination'],
  ];
  const images = (post) => post?.images?.map(({ id, alt }) => [id, alt]) ?? [];
  const permission = (post) => post?.consent?.map(({ person, giver, date }) => [person, giver, date]) ?? [];
  const changes = fields.filter(([id]) => (before?.[id] ?? '') !== (after[id] ?? ''))
    .map(([id, label]) => [label, before?.[id], after[id]]);
  if (JSON.stringify(images(before)) !== JSON.stringify(images(after))) {
    changes.push(['Photos', images(before).map(([, alt]) => alt || 'Photo').join('\n'),
      images(after).map(([, alt]) => alt || 'Photo').join('\n')]);
  }
  if (JSON.stringify(permission(before)) !== JSON.stringify(permission(after))) {
    changes.push(['Publication permission', before?.consent?.length ?? 0, after.consent?.length ?? 0]);
  }
  const issue = contentIssue(after);
  return <>
    {issue && <p>{issue}</p>}
    <DraftChanges>
      {changes.map(([name, published, draft]) => <div key={name}>
        <dt>{name}</dt>
        <dd><strong>Published</strong>{published ?? '—'}</dd>
        <dd><strong>Draft</strong>{draft ?? '—'}</dd>
      </div>)}
    </DraftChanges>
    {!changes.length && <p>No content changes.</p>}
  </>;
}
