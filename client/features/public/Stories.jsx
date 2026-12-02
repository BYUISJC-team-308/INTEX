import { useEffect, useRef } from 'react';
import { publicRoutes } from './publicRoutes.js';
import './stories.css';

export function StoryImage({ image, cover = false }) {
  const photo = image ?? { src: '/assets/stories/demo-covers.jpg', alt: '', crop: 'garden' };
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
    {post.images?.slice(1).map((image) => <StoryImage image={image} key={image.id} />)}
    {post.linkLabel && destination && <a className="src-link" href={destination}
      onClick={(event) => navigate?.(event, destination)}>{post.linkLabel}</a>}
  </article>;
}

export function StorySection({ posts, selectedId, navigate, archive = false }) {
  const base = archive ? '/our-work' : '/';
  const indexUrl = base + '#stories';
  if (!posts.length && !selectedId) return null;
  const selected = selectedId && posts.find(({ id }) => id === selectedId);
  return <section id="stories" className="src-band src-band--sand story-section" aria-label={archive ? 'Project stories' : 'Recent stories'}>
    <div className="src-container">
      {selected ? <StoryArticle post={selected.post} navigate={navigate} focus
        back={<a className="src-link" href={indexUrl} onClick={(event) => navigate(event, indexUrl)}>Back to {archive ? 'all stories' : 'recent stories'}</a>} />
        : <>
          <h2>{archive ? 'Project stories' : 'Recent stories'}</h2>
          {selectedId && <p>This story is no longer available.</p>}
          <div className="story-grid">
            {(archive ? posts : posts.slice(0, 4)).map(({ id, post }) => {
              const href = base + '?story=' + encodeURIComponent(id) + '#stories';
              return <a className="story-card" key={id} href={href} onClick={(event) => navigate(event, href)}>
                <StoryImage image={post.images?.[0]} cover />
                <h3>{post.title}</h3>
              </a>;
            })}
          </div>
          {!archive && posts.length > 0 && <a className="src-link story-archive-link" href="/our-work#stories"
            onClick={(event) => navigate(event, '/our-work#stories')}>See all stories on Our Work <span aria-hidden="true">→</span></a>}
        </>}
    </div>
  </section>;
}
