import { AdminNavigationButton } from './AdminNavigationButton.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { PublicPage } from '../public/PublicApp.jsx';
import { PublicContentProvider } from '../public/PublicContent.jsx';
import { PublicLayout } from '../public/PublicLayout.jsx';
import { StoryUpdateDetail, usePublishedUpdates } from '../public/UpdatesPages.jsx';
import { StoryArticle } from '../public/Stories.jsx';
import { businessProfileNames, editablePublicContent, publicContent } from '../public/publicContent.js';
import { publicRoutes } from '../public/publicRoutes.js';
import { readStaffSession } from './staffRequests.js';
import { contentVersions, isPreviewLink, listPageDrafts, loadContentPreview, previewKey } from './contentPreviewStore.js';
import './website-content.css';

const previewSections = {
  'home-hero': '[aria-labelledby="home-hero-heading"]', 'home-intro': '[aria-labelledby="home-intro-heading"]',
  'home-metrics': '[aria-labelledby="home-metrics-heading"]', 'home-pillars': '[aria-labelledby="home-pillars-heading"]',
  'job-first': '[aria-labelledby="job-first-heading"]', 'who-we-serve': '[aria-labelledby="who-we-serve-heading"]',
  teasers: '[aria-labelledby="home-teasers-heading"]',
  'closing-callout': '.src-cta-band, #sr-contact', 'impact-map': '#impact-map',
  'about-title-card': '[aria-labelledby="about-heading"]', about: '#sr-story',
  'mission-goals': '#sr-story', context: '[aria-labelledby="context-heading"]',
  founders: '[aria-labelledby="founders-heading"]',
  'about-focus': '#sr-work', work: '[aria-labelledby="work-heading"]',
  education: '#education', water: '#water-shelter', jobs: '#jobs', 'business-profiles': '#business-profiles',
  'businesses-intro': '[aria-labelledby="businesses-heading"]',
  ...Object.fromEntries(Object.keys(businessProfileNames).map((slug) => [slug, '[aria-labelledby="business-detail-heading"]'])),
  'university-projects': '#sr-university',
  updates: '#sr-updates', 'updates-intro': '[aria-labelledby="updates-heading"]',
  'university-intro': '[aria-labelledby="university-board-heading"]',
  contact: '[aria-labelledby="contact-heading"]', form: '[aria-label="Contact form"]',
  paths: '[aria-labelledby="get-involved-paths-heading"]',
  money: '[aria-label="Accountability details"] .src-prose',
  docs: '[aria-label="Accountability details"] div:has(> .src-credits-list)',
  policy: '[aria-labelledby="privacy-heading"], [aria-label="Privacy policy details"]',
  'credits-intro': '[aria-labelledby="credits-heading"]',
  banner: '.src-banner',
  meta: '.src-header',
  header: '.src-header', footer: '.src-footer', identity: '.src-footer__grid > :first-child',
};

function previewSectionSelector(page, section) {
  if (section === 'intro') return page === 'shared' ? '.src-skip-link' : '[aria-labelledby="accountability-heading"]';
  return previewSections[section];
}

function observeEditableSections(root, page, businessSlug) {
  const pages = page === 'about' || page === 'work'
    ? ['about', 'work', 'shared'] : [page, 'shared'];
  const targets = pages.flatMap((key) => Object.keys(editablePublicContent[key]).flatMap((section) => {
    let selector = previewSectionSelector(key, section);
    if (key === 'businesses' && Object.hasOwn(businessProfileNames, section) && section !== businessSlug) {
      selector = `.src-catalog-card:has(a[href="/businesses/${section}"])`;
    }
    // The banner image/layout and its copy are separate editor sections.
    if (section === 'policy') {
      selector = '.src-banner[aria-labelledby="privacy-heading"] .src-banner__copy, [aria-label="Privacy policy details"]';
    } else if (selector?.startsWith('[aria-labelledby=')) {
      selector = `${selector}:not(.src-banner), ${selector} .src-banner__copy`;
    }
    return selector && section !== 'meta' ? [{ page: key, section, selector }] : [];
  }));
  const fieldTargets = new Map(pages.flatMap((key) => Object.entries(editablePublicContent[key])
    .flatMap(([section, fields]) => fields.map(({ id }) => [id, { page: key, section, fieldId: id }]))));
  if (pages.includes('about')) {
    const id = 'updates.updates-intro.read';
    fieldTargets.set(id, { page: 'updates', section: 'updates-intro', fieldId: id });
  }
  const regions = new Map();

  function refresh() {
    const next = new Map();
    for (const target of targets) {
      root.querySelectorAll(target.selector).forEach((element) => {
        if (!next.has(element)) next.set(element, target);
      });
    }
    for (const element of root.querySelectorAll('[data-preview-field]')) {
      const target = fieldTargets.get(element.dataset.previewField);
      const parent = element.parentElement;
      if (!target || parent.closest('[data-preview-field]')?.dataset.previewField === target.fieldId) continue;
      const useParent = parent.matches('p, h1, h2, h3, h4, a, button, blockquote, figcaption, label')
        && !parent.hasAttribute('data-preview-field')
        && parent.querySelectorAll('[data-preview-field]').length === 1;
      next.set(useParent ? parent : element, target);
    }
    for (const element of root.querySelectorAll('[data-preview-managed]')) {
      next.set(element, { managed: element.dataset.previewManaged });
    }
    for (const [element, { addedTabStop }] of regions) {
      if (next.has(element)) continue;
      element.classList.remove('editor-preview-target');
      if (addedTabStop) element.removeAttribute('tabindex');
      regions.delete(element);
    }
    for (const [element, target] of next) {
      const addedTabStop = regions.get(element)?.addedTabStop ?? !element.matches('a[href], button, input, select, textarea, summary, [tabindex]');
      if (addedTabStop) element.tabIndex = 0;
      element.classList.add('editor-preview-target');
      regions.set(element, { ...target, addedTabStop });
    }
  }

  function select(event) {
    if (!(event.target instanceof Element) || event.defaultPrevented) return;
    const region = event.target.closest('.editor-preview-target');
    if (event.type === 'keydown' && (event.target !== region || !['Enter', ' '].includes(event.key))) return;
    const target = regions.get(region);
    if (!target || event.target.closest('.leaflet-container')) return;
    const control = event.target.closest('button, input, select, textarea, summary');
    if (control && (!target.fieldId || !control.contains(region))) return;
    event.preventDefault();
    event.stopPropagation();
    if (target.managed) {
      window.parent.postMessage({ type: 'content-editor-managed', source: target.managed }, window.location.origin);
      return;
    }
    window.parent.postMessage({
      type: 'content-editor-select-section', page: target.page, section: target.section, fieldId: target.fieldId,
    }, window.location.origin);
  }

  refresh();
  const observer = new MutationObserver(refresh);
  observer.observe(root, { childList: true, subtree: true, attributeFilter: ['data-preview-field', 'data-preview-managed'] });
  root.addEventListener('click', select, true);
  root.addEventListener('keydown', select, true);
  return () => {
    observer.disconnect();
    root.removeEventListener('click', select, true);
    root.removeEventListener('keydown', select, true);
    for (const [element, { addedTabStop }] of regions) {
      element.classList.remove('editor-preview-target');
      if (addedTabStop) element.removeAttribute('tabindex');
    }
  };
}

export default function ContentPreview() {
  const params = new URLSearchParams(window.location.search);
  const chosen = params.get('page');
  const profile = params.get('profile');
  const versionId = params.get('version');
  const live = params.get('live') === '1' && window.parent !== window;
  const pageDraftId = !versionId && params.get('pageDraft');
  const showPageDrafts = !versionId && (live || pageDraftId || params.get('draft') === '1');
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
  const updates = usePublishedUpdates(page);
  const [canView, setCanView] = useState(null);
  const [reportAccess, setReportAccess] = useState({});
  const [shared, setShared] = useState(null);
  const [databaseDraft, setDatabaseDraft] = useState(null);
  const previewRoot = useRef(null);
  const content = versionId && !sharedMode ? contentVersions(preview).find(({ id }) => id === versionId)?.snapshot : preview;
  const olderChanges = sharedMode
    ? Object.fromEntries(Object.entries(shared?.drafts ?? {}).map(([id, value]) => [id, { value }]))
    : preview.pageDraft;
  const selectedPageDraft = pageDraftId && listPageDrafts(sharedMode ? shared?.namedDrafts : preview.pageDrafts, olderChanges)
    .find(({ id }) => id === pageDraftId);
  const posts = (content?.posts ?? []).map((entry) => ({
    id: entry.id, publishedAt: entry.publishedAt, post: entry.id === postDraftId ? entry.draft?.value : entry.published,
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
        section: event.data.section,
        working: event.data.working ?? {},
      });
    }
    window.addEventListener('message', receive);
    window.parent.postMessage({ type: 'content-editor-ready' }, window.location.origin);
    return () => window.removeEventListener('message', receive);
  }, [live]);

  const activeSection = liveEdit?.section ?? selectedPageDraft?.section;
  useEffect(() => {
    if (!activeSection || (activeSection !== 'intro' && !Object.hasOwn(previewSections, activeSection))) return;
    const selector = previewSectionSelector(chosen === 'shared' ? 'shared' : page, activeSection);
    const target = previewRoot.current?.querySelector(selector);
    if (!target) return;
    target.classList.add('editor-preview-outline');
    const header = document.querySelector('.src-header');
    const offset = target === header ? 0 : (header?.getBoundingClientRect().height ?? 0) + 8;
    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset, behavior: 'instant' });
    return () => target.classList.remove('editor-preview-outline');
  }, [activeSection, chosen, page, canView, shared]);

  useEffect(() => {
    if (!live || articleId || !previewRoot.current) return;
    return observeEditableSections(previewRoot.current, page, businessSlug);
  }, [live, articleId, page, businessSlug, canView, shared]);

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
  if (pageDraftId && !selectedPageDraft) return <p role="status">This page draft is no longer available.</p>;

  const changes = { ...(shared?.changes ?? content.changes) };
  if (showPageDrafts) {
    for (const field of Object.values(publicContent).flatMap((groups) => Object.values(groups).flat())) {
      const entry = selectedPageDraft ? selectedPageDraft.changes[field.id] : !live && olderChanges?.[field.id];
      if (entry && (field.kind !== 'link' || isPreviewLink(entry.value))) changes[field.id] = entry.value;
      const value = liveEdit?.working[field.id];
      if (live && typeof value === 'string' && (field.kind !== 'link' || isPreviewLink(value))) changes[field.id] = value;
    }
  }
  const visiblePosts = sharedMode ? [] : posts.filter(({ post }) => !post.sourceReportId || reportAccess[post.sourceReportId]);
  const article = sharedStory ? databaseDraft : visiblePosts.find(({ id }) => id === articleId)?.post;
  const backToContent = <AdminNavigationButton className="src-btn src-btn--light"
    to="/admin#website-content">Back to Website Content</AdminNavigationButton>;

  return <div ref={previewRoot} className={live ? 'content-render-preview content-render-preview--live' : 'content-render-preview'}>
    {!live && (showPageDrafts || postDraftId) && <p role="status">Draft preview{selectedPageDraft ? ' · ' + selectedPageDraft.name : ''}</p>}
    {publishedPostId && !postDraftId && <p role="status">Published in this browser’s preview</p>}
    <PublicContentProvider changes={changes}>
      {articleId ? <PublicLayout currentPath={publicRoutes[page].path} onNavigate={() => {}}>
        {page === 'updates' && article ? <StoryUpdateDetail post={article} back={backToContent} /> :
          <section className="src-band src-band--sand"><div className="src-container">
            {article ? <StoryArticle post={article} back={backToContent} /> : <p>This story is unavailable in this preview.</p>}
          </div></section>}
      </PublicLayout> : <PublicPage currentPath={page === 'businesses' && businessSlug ? `/businesses/${businessSlug}` : publicRoutes[page].path} locationKey={page} navigate={navigate}
        stories={visiblePosts} updates={updates} selectedStoryId={selectedStoryId} localStories={!sharedMode} allowHiddenPages editingPreview={live} />}
    </PublicContentProvider>
  </div>;
}
