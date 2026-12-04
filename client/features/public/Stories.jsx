import { useEffect, useRef } from 'react';
import { publicRoutes } from './publicRoutes.js';
import { postDestinations } from '../../../server/lib/website-post-destinations.js';
import './stories.css';

export function StoryImage({ image: photo, cover = false }) {
  if (!photo) return null;
  if (!photo.crop) return <img className={cover ? 'story-photo story-photo--cover' : 'story-photo'} src={photo.src}
    alt={photo.alt} loading="lazy" decoding="async" />;
  return <span className="story-photo story-photo--cropped" data-crop={photo.crop}>
    <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" />
  </span>;
}

export function StoryArticle({ post, navigate, back, focus = false }) {
  const heading = useRef(null);
  useEffect(() => {
    if (focus) heading.current?.focus({ preventScroll: true });
  }, [focus, post.title]);
  const destination = Object.hasOwn(publicRoutes, post.linkPage) ? publicRoutes[post.linkPage].path : null;
  return <article className="story-article">
    {back}
    <h2 ref={heading} tabIndex={focus ? -1 : undefined}>{post.title}</h2>
    {post.demo && <p className="story-demo-note">Fictional demo story</p>}
    {(post.location || post.beneficiaries) && <dl className="story-facts">
      {post.location && <div><dt>Where it happened</dt><dd>{post.location}</dd></div>}
      {post.beneficiaries && <div><dt>Who it helped</dt><dd>{post.beneficiaries}</dd></div>}
    </dl>}
    <StoryImage image={post.images?.[0]} />
    {post.body.split(/\r?\n/).filter((paragraph) => paragraph.trim()).map((paragraph, index) =>
      <p key={index}>{paragraph}</p>)}
    {post.destination === 'university' && post.rubric && <section aria-label="Evaluation rubric">
      <h3>Evaluation rubric</h3>
      <ul>{post.rubric.split(/\r?\n/).filter((criterion) => criterion.trim()).map((criterion, index) =>
        <li key={index}>{criterion}</li>)}</ul>
    </section>}
    {post.images?.slice(1).map((image) => <StoryImage image={image} key={image.id} />)}
    {post.linkLabel && destination && <a className="src-link" href={destination}
      onClick={(event) => navigate?.(event, destination)}>{post.linkLabel}</a>}
  </article>;
}

export function StorySection({ posts, selectedId, navigate, destination }) {
  const { path, anchor, heading } = postDestinations[destination];
  const indexUrl = path + '#' + anchor;
  if (!posts.length && !selectedId) return null;
  const selected = selectedId && posts.find(({ id }) => id === selectedId);
  return <section id={anchor} className="src-band src-band--sand story-section" aria-label={heading}>
    <div className="src-container">
      {selected ? <StoryArticle post={selected.post} navigate={navigate} focus
        back={<a className="src-link" href={indexUrl} onClick={(event) => navigate(event, indexUrl)}>Back to {heading.toLowerCase()}</a>} />
        : <>
          <h2>{heading}</h2>
          {selectedId && <p>This post is no longer available.</p>}
          <div className="story-grid">
            {posts.map(({ id, post }) => {
              const href = path + '?story=' + encodeURIComponent(id) + '#' + anchor;
              return <a className="story-card" key={id} href={href} data-preview-managed="posts" onClick={(event) => navigate(event, href)}>
                <StoryImage image={post.images?.[0]} cover />
                <h3>{post.title}</h3>
              </a>;
            })}
          </div>
        </>}
    </div>
  </section>;
}
