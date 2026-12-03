import React, { useEffect, useState } from 'react';
import { PublicPage } from '../public/PublicApp.jsx';
import { PublicContentProvider } from '../public/PublicContent.jsx';
import { PublicLayout } from '../public/PublicLayout.jsx';
import { StoryArticle } from '../public/Stories.jsx';
import { businessProfileNames, publicContent } from '../public/publicContent.js';
import { publicRoutes } from '../public/publicRoutes.js';
import { readStaffSession } from './staffRequests.js';
import { contentVersions, isPreviewLink, loadContentPreview, previewKey } from './contentPreviewStore.js';
import './website-content.css';

const previewSections = {
  'home-hero': '[aria-labelledby="home-hero-heading"]', 'home-intro': '[aria-labelledby="home-intro-heading"]',
  'home-metrics': '[aria-labelledby="home-metrics-heading"]', 'home-pillars': '[aria-labelledby="home-pillars-heading"]',
  'job-first': '[aria-labelledby="job-first-heading"]', 'who-we-serve': '[aria-labelledby="who-we-serve-heading"]',
  teasers: '[aria-labelledby="home-teasers-heading"]',
  'closing-callout': '.src-cta-band', 'impact-map': '#impact-map',
  'about-title-card': '[aria-labelledby="about-heading"]', about: '#sr-story',
  'mission-goals': '#sr-story', context: '[aria-labelledby="context-heading"]',
  founders: '[aria-labelledby="founders-heading"]', transparency: '[aria-labelledby="transparency-heading"]',
  'about-focus': '#sr-work', work: '[aria-labelledby="work-heading"]',
  education: '#education', water: '#water-shelter', jobs: '#jobs', 'business-profiles': '#business-profiles',
  'businesses-intro': '[aria-labelledby="businesses-heading"]',
  ...Object.fromEntries(Object.keys(businessProfileNames).map((slug) => [slug, '[aria-labelledby="business-detail-heading"]'])),
  'university-projects': '#sr-university',
  'university-intro': '[aria-labelledby="university-board-heading"]',
  contact: '[aria-labelledby="contact-heading"]',
  paths: '[aria-labelledby="get-involved-paths-heading"]',
  money: '[aria-label="Accountability details"]',
  docs: '[aria-label="Accountability details"]',
  policy: '[aria-labelledby="privacy-heading"]',
  'credits-intro': '[aria-labelledby="credits-heading"]',
  banner: '.src-banner',
  meta: '.src-header',
  intro: '.src-header', header: '.src-header', footer: '.src-footer', identity: '.src-footer',
};

export default function ContentPreview() {
  const params = new URLSearchParams(window.location.search);
  const chosen = params.get('page');
  const profile = params.get('profile');
  const versionId = params.get('version');
  const live = params.get('live') === '1' && window.parent !== window;
  const showPageDrafts = !versionId && (live || params.get('draft') === '1');
  const sharedMode = params.get('shared') === '1';
  const postDraftId = !versionId && params.get('post');
  const publishedPostId = !versionId && params.get('publishedPost');
  const articleId = postDraftId || publishedPostId;
  const sharedStory = Boolean(postDraftId && params.get('storyShared') === '1');
  const [page, setPage] = useState(Object.hasOwn(publicRoutes, chosen) ? chosen : 'home');
  const [businessSlug, setBusinessSlug] = useState(Object.hasOwn(businessProfileNames, profile) ? profile : null);
  const [selectedStoryId, setSelectedStoryId] = useState(null);
  const [preview, setPreview] = useState(loadContentPreview);
  const [liveEdit, setLiveEdit] = useState(null);
  const [canView, setCanView] = useState(null);
  const [reportAccess, setReportAccess] = useState({});
  const [shared, setShared] = useState(null);
  const [databaseDraft, setDatabaseDraft] = useState(null);
  const content = versionId && !sharedMode ? contentVersions(preview).find(({ id }) => id === versionId)?.snapshot : preview;
  const posts = (content?.posts ?? []).map((entry) => ({
    id: entry.id, post: entry.id === postDraftId ? entry.draft?.value : entry.published,
  })).filter(({ post }) => post);
  const evidenceIds = [...new Set(posts.map(({ post }) => post.sourceReportId).filter(Number.isSafeInteger))].sort().join(',');
  useEffect(() => {
    const controller = new AbortController();
    readStaffSession(controller.signal)
      .then((session) => { if (!controller.signal.aborted) setCanView(session?.available === false || session?.account?.role === 'admin'); })
      .catch(() => { if (!controller.signal.aborted) setCanView(false); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!canView || !sharedMode) return;
    const controller = new AbortController();
    const endpoint = versionId ? '/api/admin/site-content/versions/' + encodeURIComponent(versionId) : '/api/admin/site-content';
    fetch(endpoint, { signal: controller.signal, cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { if (!controller.signal.aborted) setShared(result ?? false); })
      .catch(() => { if (!controller.signal.aborted) setShared(false); });
    return () => controller.abort();
  }, [canView, sharedMode, versionId]);
  useEffect(() => {
    if (!canView || !sharedStory) return;
    const controller = new AbortController();
    fetch('/api/admin/stories/' + encodeURIComponent(postDraftId) + '/draft', { signal: controller.signal, cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { if (!controller.signal.aborted) setDatabaseDraft(result?.story ?? false); })
      .catch(() => { if (!controller.signal.aborted) setDatabaseDraft(false); });
    return () => controller.abort();
  }, [canView, sharedStory, postDraftId]);
  useEffect(() => {
    if (!evidenceIds || !canView) return;
    const controller = new AbortController();
    async function verify() {
      const ids = evidenceIds.split(',');
      const checked = await Promise.all(ids.map(async (id) => {
        try {
          const response = await fetch(`/api/admin/reports/${id}/post-eligibility`, { signal: controller.signal });
          return [id, response.ok && (await response.json()).eligible === true];
        } catch {
          return [id, false];
        }
      }));
      if (!controller.signal.aborted) setReportAccess(Object.fromEntries(checked));
    }
    verify();
    window.addEventListener('focus', verify);
    return () => { controller.abort(); window.removeEventListener('focus', verify); };
  }, [evidenceIds, canView]);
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
  useEffect(() => {
    if (!live) return;
    function receive(event) {
      if (event.origin !== window.location.origin || event.source !== window.parent
        || event.data?.type !== 'content-editor-preview') return;
      setLiveEdit({
        section: Object.hasOwn(previewSections, event.data.section) ? event.data.section : null,
        working: event.data.working ?? {},
      });
    }
    window.addEventListener('message', receive);
    window.parent.postMessage({ type: 'content-editor-ready' }, window.location.origin);
    return () => window.removeEventListener('message', receive);
  }, [live]);

  const activeSection = liveEdit?.section;
  useEffect(() => {
    if (!activeSection) return;
    const target = document.querySelector(previewSections[activeSection]);
    if (!target) return;
    target.classList.add('editor-preview-outline');
    const header = document.querySelector('.src-header');
    const offset = target === header ? 0 : (header?.getBoundingClientRect().height ?? 0) + 8;
    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset, behavior: 'instant' });
    return () => target.classList.remove('editor-preview-outline');
  }, [activeSection, page, canView, shared]);

  function navigate(event, href) {
    event?.preventDefault();
    if (live) return;
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin) return;
    const target = href.startsWith('#') ? page
      : Object.keys(publicRoutes).find((key) => publicRoutes[key].path === url.pathname);
    if (!target) return;
    if (!href.startsWith('#')) setBusinessSlug(null);
    setPage(target);
    setSelectedStoryId(url.searchParams.get('story'));
    requestAnimationFrame(() => {
      const anchor = document.getElementById(url.hash.slice(1));
      if (anchor) anchor.scrollIntoView();
      else window.scrollTo(0, 0);
    });
  }

  if (canView === null) return <p role="status">Loading page preview…</p>;
  if (!canView) return <p role="status">An admin account is required to view the website preview.</p>;
  if (sharedMode && !shared) return <p role="status">{shared === null ? 'Loading shared page preview…' : 'The shared page preview is unavailable.'}</p>;
  if (!content) return <p role="status">This saved version is no longer available.</p>;

  const changes = { ...(shared?.changes ?? content.changes) };
  if (showPageDrafts) {
    for (const field of Object.values(publicContent).flatMap((groups) => Object.values(groups).flat())) {
      const entry = shared ? (Object.hasOwn(shared.drafts, field.id) ? { value: shared.drafts[field.id] } : undefined)
        : preview.pageDraft?.[field.id];
      if (entry && (field.kind !== 'link' || isPreviewLink(entry.value))) changes[field.id] = entry.value;
      const value = liveEdit?.working[field.id];
      if (live && typeof value === 'string' && (field.kind !== 'link' || isPreviewLink(value))) changes[field.id] = value;
    }
  }
  const visiblePosts = sharedMode ? [] : posts.filter(({ post }) => !post.sourceReportId || reportAccess[post.sourceReportId]);
  const article = sharedStory ? databaseDraft : visiblePosts.find(({ id }) => id === articleId)?.post;

  return <div className={live ? 'content-render-preview content-render-preview--live' : 'content-render-preview'}>
    {!live && (showPageDrafts || postDraftId) && <p role="status">Draft preview · Sample changes awaiting publication</p>}
    {publishedPostId && !postDraftId && <p role="status">Published in this browser’s preview</p>}
    <PublicContentProvider changes={changes}>
      {articleId ? <PublicLayout currentPath="/" onNavigate={() => {}}>
        <section className="src-band src-band--sand"><div className="src-container">
          {article ? <StoryArticle post={article}
            back={<a className="src-link" href="/admin#website-content">Back to Website Content</a>} />
            : <p>This story is unavailable in this preview.</p>}
        </div></section>
      </PublicLayout> : <PublicPage currentPath={page === 'businesses' && businessSlug ? `/businesses/${businessSlug}` : publicRoutes[page].path} locationKey={page} navigate={navigate}
        stories={visiblePosts} selectedStoryId={selectedStoryId} allowHiddenPages />}
    </PublicContentProvider>
  </div>;
}
