import React, { useEffect, useState } from 'react';
import { PageCopy, usePublicContent } from './PublicContent.jsx';
import { PageBanner, resolveBannerProps } from './PageBanner.jsx';
import {
  parseUpdateBlocks,
  storyUpdateSummary,
  tokenizeInlineFormatting,
} from '../../../server/lib/website-updates.js';
import { resolvePublicPhoto } from '../../../server/lib/photo-library.js';
import { StoryImage } from './Stories.jsx';
import { publicRoutes } from './publicRoutes.js';
import './updates.css';

export function usePublishedUpdates(locationKey) {
  const [updates, setUpdates] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/updates?page=1&includePosts=0', { signal: controller.signal, cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        if (!controller.signal.aborted) setUpdates(Array.isArray(result?.updates) ? result.updates : []);
      })
      .catch(() => { if (!controller.signal.aborted) setUpdates([]); });
    return () => controller.abort();
  }, [locationKey]);
  return updates;
}

const displayDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeZone: 'UTC' });

function formatUpdateDate(iso) {
  if (!iso) return '';
  try {
    return displayDate.format(new Date(iso));
  } catch {
    return String(iso).slice(0, 10);
  }
}

function InlineFormatted({ text, onNavigate }) {
  const tokens = tokenizeInlineFormatting(text);
  return (
    <>
      {tokens.map((token, idx) => {
        if (token.type === 'bold') return <strong key={idx}>{token.value}</strong>;
        if (token.type === 'italic') return <em key={idx}>{token.value}</em>;
        if (token.type === 'link') {
          const isExternal = token.href.startsWith('https://');
          return (
            <a
              key={idx}
              className="src-link"
              href={token.href}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              onClick={isExternal ? undefined : (e) => onNavigate?.(e, token.href)}
            >
              {token.label}
            </a>
          );
        }
        return <React.Fragment key={idx}>{token.value}</React.Fragment>;
      })}
    </>
  );
}

export function SafeUpdateBody({ body, onNavigate }) {
  const blocks = parseUpdateBlocks(body);
  return (
    <div className="src-prose src-update-body">
      {blocks.map((block, index) => {
        if (block.type === 'subheading') {
          return <h2 key={index}>{block.text}</h2>;
        }
        if (block.type === 'list') {
          const Tag = block.ordered ? 'ol' : 'ul';
          return (
            <Tag key={index}>
              {block.items.map((item, i) => (
                <li key={i}><InlineFormatted text={item} onNavigate={onNavigate} /></li>
              ))}
            </Tag>
          );
        }
        return (
          <p key={index}>
            <InlineFormatted text={block.text} onNavigate={onNavigate} />
          </p>
        );
      })}
    </div>
  );
}

function UpdateCoverThumb({ coverImage, featured = false }) {
  if (!coverImage?.url) return null;
  if (coverImage.storyImage) return (
    <div className={`src-update-row__media${featured ? ' src-update-row__media--featured' : ''}`}>
      <StoryImage image={coverImage.storyImage} cover />
    </div>
  );
  const photo = resolvePublicPhoto(coverImage.url, '/assets/banners/wash-tank-884.webp');
  const style = { objectPosition: coverImage.focal || photo.defaultFocal || 'center 50%' };
  const webpSrcSet = photo.src800 ? `${photo.src800} 800w, ${photo.src} ${photo.width}w` : undefined;
  const jpgSrcSet = photo.jpg800 && photo.jpg ? `${photo.jpg800} 800w, ${photo.jpg} ${photo.width}w` : undefined;
  return (
    <div className={`src-update-row__media${featured ? ' src-update-row__media--featured' : ''}`}>
      <picture>
        {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes="(max-width: 768px) 92vw, 320px" />}
        {jpgSrcSet && <source type="image/jpeg" srcSet={jpgSrcSet} sizes="(max-width: 768px) 92vw, 320px" />}
        <img
          src={photo.src}
          alt={coverImage.alt || photo.defaultAlt}
          width={photo.width}
          height={photo.height}
          style={style}
          loading="lazy"
          decoding="async"
          data-consent-id={photo.id}
        />
      </picture>
    </div>
  );
}

export function UpdateListRow({ update, onNavigate, featured = false, titleAs: Title = 'h3' }) {
  const hasImage = Boolean(update.coverImage?.url);
  const href = update.storyId ? '/updates?story=' + encodeURIComponent(update.storyId) : `/updates/${update.slug}`;
  return (
    <article
      data-preview-managed={update.storyId ? 'posts' : 'updates'}
      className={`src-update-row${hasImage ? ' src-update-row--with-image' : ' src-update-row--text-only'}${featured ? ' src-update-row--featured' : ''}`}
    >
      <div className="src-update-row__body">
        <div className="src-update-row__meta">
          {update.publishedAt && (
            <time dateTime={update.publishedAt}>{formatUpdateDate(update.publishedAt)}</time>
          )}
          {update.pillar && <span className="src-badge">{update.pillar}</span>}
        </div>
        <Title className="src-update-row__title">
          <a href={href} onClick={(e) => onNavigate(e, href)}>
            {update.title}
          </a>
        </Title>
        <p className="src-update-row__excerpt">{update.excerpt}</p>
        <a className="src-link src-update-row__more" href={href} onClick={(e) => onNavigate(e, href)}>
          <PageCopy fieldId="updates.updates-intro.read" />
        </a>
      </div>
      {hasImage && <UpdateCoverThumb coverImage={update.coverImage} featured={featured} />}
    </article>
  );
}

/**
 * Shown on About page: latest 3 published updates.
 * Completely hidden (zero markup, zero gap) when there are no published updates.
 */
export function AboutRecentUpdates({ updates = [], onNavigate }) {
  if (!updates.length) return null;
  return (
    <section id="sr-updates" className="srca-about__section src-updates-about" aria-labelledby="about-updates-heading">
      <div className="srca-about__inner">
        <div className="src-updates-header">
          <h2 id="about-updates-heading"><PageCopy fieldId="about.updates.heading" fallback="Recent updates" /></h2>
          <a className="src-link" href="/updates" onClick={(e) => onNavigate(e, '/updates')}>
            <PageCopy fieldId="about.updates.all" />
          </a>
        </div>
        <div className="src-updates-list">
          {updates.slice(0, 3).map((update) => (
            <UpdateListRow key={update.slug} update={update} onNavigate={onNavigate} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function UpdatesListPage({ onNavigate, localPosts }) {
  const content = usePublicContent();
  const [page, setPage] = useState(1);
  const [feed, setFeed] = useState({ loading: true, updates: [], total: 0, totalPages: 1 });

  useEffect(() => {
    const controller = new AbortController();
    function fetchPage(pageNumber) {
      return fetch(`/api/public/updates?page=${pageNumber}${localPosts?.length ? '&includePosts=0' : ''}`,
        { signal: controller.signal, cache: 'no-store' }).then((res) => (res.ok ? res.json() : null));
    }
    async function list() {
      if (!localPosts?.length) return fetchPage(page);
      const first = await fetchPage(1);
      const rest = await Promise.all(Array.from({ length: Math.max(0, (first?.totalPages ?? 1) - 1) },
        (_, index) => fetchPage(index + 2)));
      const combined = [first, ...rest].flatMap((entry) => entry?.updates ?? []).concat(localPosts.map(storyUpdateSummary))
        .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
      return { updates: combined.slice((page - 1) * 10, page * 10), totalPages: Math.max(1, Math.ceil(combined.length / 10)) };
    }
    list()
      .then((data) => {
        if (controller.signal.aborted) return;
        setFeed({
          loading: false,
          updates: Array.isArray(data?.updates) ? data.updates : [],
          total: Number(data?.total || 0),
          totalPages: Number(data?.totalPages || 1),
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFeed({ loading: false, updates: [], total: 0, totalPages: 1 });
      });
    return () => controller.abort();
  }, [page, localPosts]);

  const banner = resolveBannerProps(content, 'updates', {
    image: 'graphic:brand-watermark',
    focal: 'center 50%',
    scrim: 'soft',
  });

  return (
    <>
      <PageBanner
        headingId="updates-heading"
        eyebrow={<PageCopy fieldId="updates.updates-intro.eyebrow" />}
        title={<PageCopy fieldId="updates.updates-intro.heading" />}
        subtitle={<PageCopy fieldId="updates.updates-intro.subtitle" />}
        {...banner}
      />
      <section className="src-band src-band--cream" aria-label="Published updates">
        <div className="src-container">
          {feed.loading ? (
            <p className="src-muted" role="status">Loading updates…</p>
          ) : feed.updates.length === 0 ? (
            <div className="src-measure">
              <p><PageCopy fieldId="updates.updates-intro.empty" /></p>
              <a className="src-link" href="/about" onClick={(e) => onNavigate(e, '/about')}>
                <PageCopy fieldId="updates.updates-intro.about-link" />
              </a>
            </div>
          ) : (
            <>
              <p className="src-update-detail__back">
                <a className="src-link" href="/about" onClick={(e) => onNavigate(e, '/about')}>
                  <PageCopy fieldId="updates.updates-intro.about-link" />
                </a>
              </p>
              <div className="src-updates-list">
                {feed.updates.map((update, idx) => (
                  <UpdateListRow
                    key={update.slug}
                    update={update}
                    onNavigate={onNavigate}
                    featured={page === 1 && idx === 0}
                    titleAs="h2"
                  />
                ))}
              </div>
              {feed.totalPages > 1 && (
                <nav className="src-updates-pagination" aria-label="Updates pages">
                  <button
                    type="button"
                    className="src-btn src-btn--secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <PageCopy fieldId="updates.updates-intro.newer" />
                  </button>
                  <span className="src-small src-muted">
                    Page {page} of {feed.totalPages}
                  </span>
                  <button
                    type="button"
                    className="src-btn src-btn--secondary"
                    disabled={page >= feed.totalPages}
                    onClick={() => setPage((p) => Math.min(feed.totalPages, p + 1))}
                  >
                    <PageCopy fieldId="updates.updates-intro.older" />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}

export function UpdateDetailPage({ slug, onNavigate }) {
  const [state, setState] = useState({ loading: true, update: null });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/public/updates/${encodeURIComponent(slug)}`, { signal: controller.signal, cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ loading: false, update: data?.update || null });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ loading: false, update: null });
      });
    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    if (state.update?.title) {
      document.title = `${state.update.title} | Updates — Solomon Rise & Care`;
    }
  }, [state.update?.title]);

  if (state.loading) {
    return (
      <section className="src-band src-band--cream">
        <div className="src-container src-measure">
          <p className="src-muted" role="status">Loading update…</p>
        </div>
      </section>
    );
  }

  if (!state.update) {
    return (
      <section className="src-band src-band--cream" aria-labelledby="update-not-found">
        <div className="src-container src-measure">
          <h1 id="update-not-found">Update not found</h1>
          <p>This update is no longer available or has not been published.</p>
          <a className="src-link" href="/updates" onClick={(e) => onNavigate(e, '/updates')}>
            ← Back to all updates
          </a>
        </div>
      </section>
    );
  }

  return <UpdateArticle update={state.update} onNavigate={onNavigate} />;
}

export function StoryUpdateDetail({ post, publishedAt, onNavigate, back }) {
  const destination = Object.hasOwn(publicRoutes, post.linkPage) ? publicRoutes[post.linkPage].path : null;
  return <UpdateArticle update={{ title: post.title, body: post.body, publishedAt }} onNavigate={onNavigate}
    back={back} lead={<>
      {post.demo && <p className="story-demo-note">Fictional demo story</p>}
      {(post.location || post.beneficiaries) && <dl className="story-facts">
        {post.location && <div><dt>Where it happened</dt><dd>{post.location}</dd></div>}
        {post.beneficiaries && <div><dt>Who it helped</dt><dd>{post.beneficiaries}</dd></div>}
      </dl>}
      {post.images?.[0] && <figure className="src-update-detail__figure"><StoryImage image={post.images[0]} /></figure>}
    </>}>
    {post.images?.slice(1).map((image) => <StoryImage image={image} key={image.id} />)}
    {post.linkLabel && destination && <a className="src-link" href={destination}
      onClick={(event) => onNavigate?.(event, destination)}>{post.linkLabel}</a>}
  </UpdateArticle>;
}

function UpdateArticle({ update, onNavigate, back, lead, children }) {
  const photo = update.coverImage?.url
    ? resolvePublicPhoto(update.coverImage.url, '/assets/banners/wash-tank-884.webp')
    : null;

  return (
    <section className="src-band src-band--cream">
      <div className="src-container src-measure">
        {back ?? <p className="src-subpage-back">
          <a className="src-link" href="/updates" onClick={(e) => onNavigate(e, '/updates')}>
            ← All updates
          </a>
        </p>}
        <article className="src-update-detail">
          <header className="src-update-detail__header">
            <div className="src-update-row__meta">
              {update.publishedAt && (
                <time dateTime={update.publishedAt}>{formatUpdateDate(update.publishedAt)}</time>
              )}
              {update.pillar && <span className="src-badge">{update.pillar}</span>}
            </div>
            <h1>{update.title}</h1>
          </header>

          {photo && (
            <figure className="src-update-detail__figure">
              <img
                src={photo.src}
                alt={update.coverImage.alt || photo.defaultAlt}
                width={photo.width}
                height={photo.height}
                style={{ objectPosition: update.coverImage.focal || photo.defaultFocal || 'center 50%' }}
                loading="eager"
                decoding="async"
                data-consent-id={photo.id}
              />
              {update.coverImage.caption && (
                <figcaption className="src-figcaption">{update.coverImage.caption}</figcaption>
              )}
            </figure>
          )}

          {lead}
          <SafeUpdateBody body={update.body} onNavigate={onNavigate} />
          {children}
        </article>
      </div>
    </section>
  );
}
