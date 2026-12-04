import React, { useCallback, useEffect, useRef, useState } from 'react';
import './public.css';
import { FEATURES } from './config.js';
import { PublicLayout } from './PublicLayout.jsx';
import { HomePage } from './HomePage.jsx';
import { CombinedAboutPage } from './CombinedAboutPage.jsx';
import { ContactPage } from './ContactPage.jsx';
import { BusinessesPage, BusinessDetailPage } from './BusinessesPage.jsx';
import {
  UniversityApplyPage,
  UniversityBoardPage,
  UniversityProjectDetailPage,
} from './UniversityBoardPages.jsx';
import { CreditsPage } from './CreditsPage.jsx';
import { PrivacyPage } from './PrivacyPage.jsx';
import { AccountabilityPage, hasAccountabilityContent } from './AccountabilityPage.jsx';
import { AboutRecentUpdates, StoryUpdateDetail, UpdateDetailPage, UpdatesListPage, usePublishedUpdates } from './UpdatesPages.jsx';
import { ImpactMap } from './ImpactMap.jsx';
import { publicRoutes } from './publicRoutes.js';
import { PublicContentProvider, usePublicContent } from './PublicContent.jsx';
import { StorySection } from './Stories.jsx';
import { usesLocalStoryPreview } from './demoStories.js';
import { loadContentPreview, previewKey } from '../admin/contentPreviewStore.js';
import { postDestination } from '../../../server/lib/website-post-destinations.js';

const ROUTE_META_KEYS = {
  '/': { titleKey: 'home.meta.title', descriptionKey: 'home.meta.description' },
  '/about': { titleKey: 'about.meta.title', descriptionKey: 'about.meta.description' },
  '/our-work': { titleKey: 'about.meta.title', descriptionKey: 'about.meta.description' },
  '/businesses': { titleKey: 'businesses.meta.title', descriptionKey: 'businesses.meta.description' },
  '/university-projects': { titleKey: 'university.meta.title', descriptionKey: 'university.meta.description' },
  '/university-projects/apply': {
    titleKey: 'university.meta.title',
    descriptionKey: 'university.meta.description',
    titlePrefix: 'Apply — ',
  },
  '/updates': { titleKey: 'updates.meta.title', descriptionKey: 'updates.meta.description' },
  '/contact': { titleKey: 'contact.meta.title', descriptionKey: 'contact.meta.description' },
  '/accountability': { titleKey: 'accountability.meta.title', descriptionKey: 'accountability.meta.description' },
  '/privacy': { titleKey: 'privacy.meta.title', descriptionKey: 'privacy.meta.description' },
  '/credits': { titleKey: 'credits.meta.title', descriptionKey: 'credits.meta.description' },
};

function normalizePublicPath(pathname) {
  const path = pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  if (path === '/accountability') return '/accountability';
  if (path === '/updates') return '/updates';
  if (path === '/privacy') return '/privacy';
  if (path === '/credits') return '/credits';
  if (path === '/university-projects/apply') return '/university-projects/apply';
  if (/^\/businesses\/[a-z0-9-]+$/i.test(path)) return path.toLowerCase();
  if (/^\/university-projects\/[a-z0-9-]+$/i.test(path)) return path.toLowerCase();
  if (/^\/updates\/[a-z0-9-]+$/i.test(path)) return path.toLowerCase();
  return Object.values(publicRoutes).find((route) => route.path === path)?.path ?? '/';
}

function metaKeysForPath(currentPath) {
  if (ROUTE_META_KEYS[currentPath]) return ROUTE_META_KEYS[currentPath];
  if (currentPath.startsWith('/businesses/')) return ROUTE_META_KEYS['/businesses'];
  if (currentPath.startsWith('/university-projects/')) return ROUTE_META_KEYS['/university-projects'];
  if (currentPath.startsWith('/updates/')) return ROUTE_META_KEYS['/updates'];
  return ROUTE_META_KEYS['/'];
}

function RouteDocumentMeta({ currentPath }) {
  const content = usePublicContent();
  const keys = metaKeysForPath(currentPath);
  const title = `${keys.titlePrefix || ''}${content(keys.titleKey)}`;
  const description = content(keys.descriptionKey);

  useEffect(() => {
    if (title) document.title = title;
    const descTag = document.querySelector('meta[name="description"]');
    if (descTag && description) descTag.setAttribute('content', description);
  }, [title, description]);

  return null;
}

export function PublicPage({ currentPath, locationKey, navigate, stories = [], updates = [], selectedStoryId,
  storiesLoading = false, localStories = false, allowHiddenPages = false, editingPreview = false }) {
  const content = usePublicContent();
  const accountabilityVisible = allowHiddenPages || hasAccountabilityContent(content);
  const resolvedPath = currentPath === '/accountability' && !accountabilityVisible ? '/' : currentPath;
  const destination = resolvedPath === '/businesses' ? 'business' : resolvedPath === '/university-projects' ? 'university' : null;
  const pagePosts = destination ? stories.filter(({ post }) => postDestination(post) === destination) : [];
  const storySection = destination && (pagePosts.length > 0 || selectedStoryId)
    ? <StorySection posts={pagePosts} selectedId={selectedStoryId} navigate={navigate} destination={destination} /> : null;
  const updatesSection = <AboutRecentUpdates updates={updates} onNavigate={navigate} />;
  const businessSlug = resolvedPath.startsWith('/businesses/') ? resolvedPath.slice('/businesses/'.length) : null;
  const isUniversityApply = resolvedPath === '/university-projects/apply';
  const universitySlug = !isUniversityApply && resolvedPath.startsWith('/university-projects/')
    ? resolvedPath.slice('/university-projects/'.length)
    : null;
  const updateSlug = resolvedPath.startsWith('/updates/') ? resolvedPath.slice('/updates/'.length) : null;
  const selectedUpdate = selectedStoryId && stories.find(({ id, post }) => id === selectedStoryId && postDestination(post) === 'blog');
  const localPosts = React.useMemo(() => localStories ? stories.filter(({ post }) => postDestination(post) === 'blog') : undefined,
    [localStories, stories]);
  const impactMapSection = <ImpactMap />;
  return <PublicLayout currentPath={resolvedPath} onNavigate={navigate} editingPreview={editingPreview}
    hasPublishedUpdates={updates.length > 0 || stories.some(({ post }) => postDestination(post) === 'blog')}>
    <RouteDocumentMeta currentPath={resolvedPath} />
    {resolvedPath === '/' && (
      <HomePage
        key={locationKey}
        onNavigate={navigate}
        impactMap={impactMapSection}
      />
    )}
    {(resolvedPath === '/about' || resolvedPath === '/our-work') &&
      <CombinedAboutPage key={locationKey} onNavigate={navigate} updatesSection={updatesSection} />}
    {resolvedPath === '/businesses' && <BusinessesPage key={locationKey} onNavigate={navigate} businessPosts={storySection} />}
    {businessSlug && <BusinessDetailPage key={locationKey} slug={businessSlug} onNavigate={navigate} />}
    {resolvedPath === '/university-projects' && <UniversityBoardPage key={locationKey} onNavigate={navigate} editorialProblems={storySection} />}
    {isUniversityApply && <UniversityApplyPage key={locationKey} onNavigate={navigate} />}
    {universitySlug && <UniversityProjectDetailPage key={locationKey} slug={universitySlug} onNavigate={navigate} />}
    {resolvedPath === '/updates' && (!selectedStoryId ? <UpdatesListPage key={locationKey} onNavigate={navigate} localPosts={localPosts} /> : selectedUpdate
      ? <StoryUpdateDetail post={selectedUpdate.post} publishedAt={selectedUpdate.publishedAt} onNavigate={navigate} />
      : <section className="src-band"><div className="src-container">
        <p role="status">{storiesLoading ? 'Loading update…' : 'This update is no longer available.'}</p>
        <a className="src-link" href="/updates" onClick={(event) => navigate(event, '/updates')}>All updates</a>
      </div></section>)}
    {updateSlug && <UpdateDetailPage key={locationKey} slug={updateSlug} onNavigate={navigate} />}
    {resolvedPath === '/contact' && <ContactPage key={locationKey} onNavigate={navigate} editingPreview={editingPreview} />}
    {resolvedPath === '/accountability' && accountabilityVisible && <AccountabilityPage key={locationKey} onNavigate={navigate} />}
    {resolvedPath === '/privacy' && <PrivacyPage key={locationKey} onNavigate={navigate} />}
    {resolvedPath === '/credits' && <CreditsPage key={locationKey} onNavigate={navigate} />}
  </PublicLayout>;
}

function localPublishedStories() {
  if (!usesLocalStoryPreview(window.location.hostname)) return [];
  return loadContentPreview().posts.slice().reverse()
    // Report-linked stories can contain private report media and are reviewed in the staff preview.
    .filter(({ published }) => published && !published.sourceReportId)
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
    .map(({ id, published, publishedAt }) => ({ id, post: published, publishedAt }));
}

export function PublicApp() {
  const [published, setPublished] = useState({});
  const [storyFeed, setStoryFeed] = useState(null);
  const stories = storyFeed?.stories ?? [];
  const [locationKey, setLocationKey] = useState(
    () => `${window.location.pathname}${window.location.search}${window.location.hash}`
  );
  const routeFocusPending = useRef(false);

  const currentPath = normalizePublicPath(window.location.pathname);
  useEffect(() => {
    if (!['/', '/about', '/our-work'].includes(currentPath) || !new URLSearchParams(window.location.search).has('story')) return;
    const next = '/updates' + window.location.search;
    window.history.replaceState(null, '', next);
    setLocationKey(next);
  }, [currentPath, locationKey]);
  // Keep existing links and bookmarks while making About the single canonical page.
  useEffect(() => {
    if (window.location.pathname !== '/our-work' && window.location.pathname !== '/our-work.html') return;
    const hash = window.location.hash || '#sr-work';
    const next = `/about${window.location.search}${hash}`;
    window.history.replaceState(null, '', next);
    setLocationKey(next);
  }, []);
  const publishedUpdates = usePublishedUpdates(locationKey);
  const selectedStoryId = new URLSearchParams(window.location.search).get('story');

  useEffect(() => {
    let request;
    async function refresh() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const response = await fetch('/api/public/stories', { signal: controller.signal, cache: 'no-store' });
        const oldLocalPreview = response.status === 404 && usesLocalStoryPreview(window.location.hostname);
        if (!response.ok && !oldLocalPreview) throw new Error('Stories unavailable');
        const data = oldLocalPreview ? { available: false } : await response.json();
        if (controller.signal.aborted) return;
        const local = data.available === false && usesLocalStoryPreview(window.location.hostname);
        setStoryFeed({ local, stories: local ? localPublishedStories() :
          data.available === true && Array.isArray(data.stories) ? data.stories : [] });
      } catch {
        // A failed recheck cannot establish that previously loaded stories are still public.
        if (!controller.signal.aborted) setStoryFeed({ stories: [], local: false });
      }
    }
    function sync(event) {
      if (event.key === previewKey || event.key === null) {
        setStoryFeed((current) => current?.local ? { ...current, stories: localPublishedStories() } : current);
      }
    }
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', sync);
    return () => { request?.abort(); window.removeEventListener('focus', refresh); window.removeEventListener('storage', sync); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/site-content', { signal: controller.signal, cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { if (!controller.signal.aborted && result) setPublished(result.changes); })
      .catch(() => {});
    return () => controller.abort();
  }, [locationKey]);

  // Apply the warm cream public background directly to <html>/<body> while on public routes
  // so page-to-page View Transitions crossfade without a white flash.
  useEffect(() => {
    document.documentElement.classList.add('src-public-active');
    return () => {
      document.documentElement.classList.remove('src-public-active');
    };
  }, []);

  // Document title and meta description are kept synchronized inside PublicPage via RouteDocumentMeta.

  // Support browser back/forward navigation seamlessly.
  useEffect(() => {
    const onPopState = () => {
      routeFocusPending.current = true;
      setLocationKey(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Scroll to hash anchor or top of page whenever the route changes.
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    window.requestAnimationFrame(() => {
      const target = hash ? document.getElementById(hash) : document.getElementById('main-content');
      const focusTarget = target || document.getElementById('main-content');
      if (hash && target) target.scrollIntoView({ behavior: 'auto' });
      else window.scrollTo({ top: 0, behavior: 'auto' });
      if (!routeFocusPending.current) return;
      if (hash && target && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      focusTarget?.focus({ preventScroll: true });
      routeFocusPending.current = false;
    });
  }, [locationKey, Boolean(storyFeed)]);

  // One-time IntersectionObserver scroll reveals (opacity + transform only, never display:none).
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll('.src-site [data-reveal]'));
    if (nodes.length === 0) return undefined;

    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof IntersectionObserver === 'undefined'
    ) {
      nodes.forEach((node) => node.setAttribute('data-reveal', 'visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-reveal', 'visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    nodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        node.setAttribute('data-reveal', 'visible');
      } else {
        observer.observe(node);
      }
    });

    return () => observer.disconnect();
  }, [locationKey]);

  const navigate = useCallback((event, href) => {
    if (!href || href.startsWith('http') || href.startsWith('mailto:')) return;
    // Allow modified clicks (new tab, etc.) to behave natively.
    if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) {
      return;
    }
    if (event) event.preventDefault();

    const targetUrl = new URL(href, window.location.origin);
    if (targetUrl.pathname === '/our-work' || targetUrl.pathname === '/our-work.html') {
      targetUrl.pathname = '/about';
      if (!targetUrl.hash) targetUrl.hash = '#sr-work';
    }
    if (targetUrl.pathname.startsWith('/admin') || targetUrl.pathname.startsWith('/field')) {
      window.location.assign(targetUrl.href);
      return;
    }

    const nextKey = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;
    const applyUpdate = () => {
      routeFocusPending.current = true;
      window.history.pushState(null, '', nextKey);
      setLocationKey(nextKey);
    };

    const allowVT =
      FEATURES.enableViewTransitions &&
      typeof document.startViewTransition === 'function' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (allowVT) {
      document.startViewTransition(applyUpdate);
    } else {
      applyUpdate();
    }
  }, []);

  return <PublicContentProvider changes={published}>
    <PublicPage currentPath={currentPath} locationKey={locationKey} navigate={navigate} stories={stories} updates={publishedUpdates}
      selectedStoryId={selectedStoryId} storiesLoading={!storyFeed} localStories={storyFeed?.local} />
  </PublicContentProvider>;
}
