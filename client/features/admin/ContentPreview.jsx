import React, { useEffect, useState } from 'react';
import { PublicPage } from '../public/PublicApp.jsx';
import { PublicContentProvider } from '../public/PublicContent.jsx';
import { publicContent } from '../public/publicContent.js';
import { publicRoutes } from '../public/publicRoutes.js';
import { contentVersions, isPreviewLink, loadContentPreview, previewKey } from './contentPreviewStore.js';

export default function ContentPreview() {
  const params = new URLSearchParams(window.location.search);
  const chosen = params.get('page');
  const versionId = params.get('version');
  const showPageDrafts = !versionId && params.get('draft') === '1';
  const postDraftId = !versionId && params.get('post');
  const [page, setPage] = useState(Object.hasOwn(publicRoutes, chosen) ? chosen : 'home');
  const [preview, setPreview] = useState(loadContentPreview);
  useEffect(() => {
    document.documentElement.classList.add('src-public-active');
    function sync(event) {
      if (event.key === previewKey || event.key === null) setPreview(loadContentPreview());
    }
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('storage', sync);
      document.documentElement.classList.remove('src-public-active');
    };
  }, []);

  function navigate(event, href) {
    event?.preventDefault();
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin) return;
    const target = href.startsWith('#') ? page
      : Object.keys(publicRoutes).find((key) => publicRoutes[key].path === url.pathname);
    if (!target) return;
    setPage(target);
    requestAnimationFrame(() => {
      const anchor = document.getElementById(url.hash.slice(1));
      if (anchor) anchor.scrollIntoView();
      else window.scrollTo(0, 0);
    });
  }

  const content = versionId ? contentVersions(preview).find(({ id }) => id === versionId)?.snapshot : preview;
  if (!content) return <p role="status">This saved version is no longer available.</p>;

  const changes = { ...content.changes };
  if (showPageDrafts) {
    for (const field of Object.values(publicContent).flatMap((groups) => Object.values(groups).flat())) {
      const entry = preview.pageDraft?.[field.id];
      if (entry && (field.kind !== 'link' || isPreviewLink(entry.value))) changes[field.id] = entry.value;
    }
  }
  const posts = content.posts.map((entry) => ({
    id: entry.id,
    post: entry.id === postDraftId ? entry.draft?.value : entry.published,
  })).filter(({ post }) => post);
  const updates = posts.length > 0 && <section className="src-band src-band--sand" aria-labelledby="preview-updates">
    <div className="src-container">
      <h2 id="preview-updates">Recent updates</h2>
      <div className="src-pillars-grid">
        {posts.map(({ id, post }) => <article className="src-card" key={id}>
          <h3>{post.title}</h3>
          <p>{post.body}</p>
          {post.images.map(({ id: imageId, src, alt }) =>
            <img className="src-photo-replacement" key={imageId} src={src} alt={alt} loading="lazy" />)}
          {post.linkLabel && publicRoutes[post.linkPage] && <a className="src-link" href={publicRoutes[post.linkPage].path}
            onClick={(event) => navigate(event, publicRoutes[post.linkPage].path)}>{post.linkLabel}</a>}
        </article>)}
      </div>
    </div>
  </section>;

  return <div className="content-render-preview">
    {(showPageDrafts || postDraftId) && <p role="status">Draft preview · Sample changes awaiting publication</p>}
    <PublicContentProvider changes={changes}>
      <PublicPage currentPath={publicRoutes[page].path} locationKey={page} navigate={navigate} homepageUpdates={updates} />
    </PublicContentProvider>
  </div>;
}
