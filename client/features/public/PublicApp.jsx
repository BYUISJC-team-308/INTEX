import React, { useCallback, useEffect, useState } from 'react';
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
import { ImpactMap } from './ImpactMap.jsx';
import { publicRoutes } from './publicRoutes.js';
import { PublicContentProvider } from './PublicContent.jsx';
import { StorySection } from './Stories.jsx';
import { usesLocalStoryPreview } from './demoStories.js';
import { loadContentPreview, previewKey } from '../admin/contentPreviewStore.js';

const ROUTE_META = {
  '/': {
    title: 'Solomon Rise & Care Association — Opportunity, with dignity',
    description:
      'Solomon Rise & Care Association uplifts families in the Solomon Islands through education, clean water and shelter, and local job creation.',
  },
  '/about': {
    title: 'About — Solomon Rise & Care Association',
    description:
      'Learn who Solomon Rise & Care Association serves in Honiara, our mission, the Solomon Islands context, and how we work with transparency.',
  },
  '/our-work': {
    title: 'About & Our Work — Solomon Rise & Care Association',
    description:
      'Explore SR&C’s three pillars in the Solomon Islands: Education, Clean water and shelter, and Job creation pilots.',
  },
  '/businesses': {
    title: 'Our Businesses — Solomon Rise & Care Association',
    description:
      'Explore SR&C-owned pilot businesses in the Solomon Islands built on a job first, then a business.',
  },
  '/university-projects': {
    title: 'University Project Board — Solomon Rise & Care Association',
    description:
      'Open problems for university student teams to partner with Solomon Rise & Care Association with milestone funding.',
  },
  '/university-projects/apply': {
    title: 'Apply — University Project Board — Solomon Rise & Care Association',
    description:
      'Submit a university student team application for an open Solomon Rise & Care Association project.',
  },
  '/contact': {
    title: 'Contact — Solomon Rise & Care Association',
    description:
      'Start a conversation with the Solomon Rise & Care Association team in Honiara.',
  },
  '/credits': {
    title: 'Photo Credits — Solomon Rise & Care Association',
    description:
      'Sources, permissions, and licensing credits for photographs and graphics used on the Solomon Rise & Care Association website.',
  },
};

function normalizePublicPath(pathname) {
  const path = pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  if (path === '/credits') return '/credits';
  if (path === '/university-projects/apply') return '/university-projects/apply';
  if (/^\/businesses\/[a-z0-9-]+$/i.test(path)) return path.toLowerCase();
  if (/^\/university-projects\/[a-z0-9-]+$/i.test(path)) return path.toLowerCase();
  return Object.values(publicRoutes).find((route) => route.path === path)?.path ?? '/';
}

function metaForPath(currentPath) {
  if (ROUTE_META[currentPath]) return ROUTE_META[currentPath];
  if (currentPath.startsWith('/businesses/')) return ROUTE_META['/businesses'];
  if (currentPath.startsWith('/university-projects/')) return ROUTE_META['/university-projects'];
  return ROUTE_META['/'];
}

export function PublicPage({ currentPath, locationKey, navigate, stories = [], selectedStoryId }) {
  const storySection = <StorySection posts={stories} selectedId={selectedStoryId} navigate={navigate}
    archive={currentPath === '/about' || currentPath === '/our-work'} />;
  const businessSlug = currentPath.startsWith('/businesses/') ? currentPath.slice('/businesses/'.length) : null;
  const isUniversityApply = currentPath === '/university-projects/apply';
  const universitySlug = !isUniversityApply && currentPath.startsWith('/university-projects/')
    ? currentPath.slice('/university-projects/'.length)
    : null;
  const impactMapSection = (
    <div className="src-band src-band--cream src-band--ruled">
      <div className="src-container">
        <ImpactMap />
      </div>
    </div>
  );
  return <PublicLayout currentPath={currentPath} onNavigate={navigate}>
    {currentPath === '/' && (
      <HomePage
        key={locationKey}
        onNavigate={navigate}
        stories={storySection}
        impactMap={impactMapSection}
      />
    )}
    {(currentPath === '/about' || currentPath === '/our-work') &&
      <CombinedAboutPage key={locationKey} onNavigate={navigate} stories={storySection} />}
    {currentPath === '/businesses' && <BusinessesPage key={locationKey} onNavigate={navigate} />}
    {businessSlug && <BusinessDetailPage key={locationKey} slug={businessSlug} onNavigate={navigate} />}
    {currentPath === '/university-projects' && <UniversityBoardPage key={locationKey} onNavigate={navigate} />}
    {isUniversityApply && <UniversityApplyPage key={locationKey} onNavigate={navigate} />}
    {universitySlug && <UniversityProjectDetailPage key={locationKey} slug={universitySlug} onNavigate={navigate} />}
    {currentPath === '/contact' && <ContactPage key={locationKey} onNavigate={navigate} />}
    {currentPath === '/credits' && <CreditsPage key={locationKey} onNavigate={navigate} />}
  </PublicLayout>;
}

function localPublishedStories() {
  if (!usesLocalStoryPreview(window.location.hostname)) return [];
  return loadContentPreview().posts.slice().reverse()
    // Report-linked stories can contain private report media and are reviewed in the staff preview.
    .filter(({ published }) => published && !published.sourceReportId)
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
    .map(({ id, published }) => ({ id, post: published }));
}

export function PublicApp() {
  const [published, setPublished] = useState({});
  const [storyFeed, setStoryFeed] = useState(null);
  const stories = storyFeed?.stories ?? [];
  const [locationKey, setLocationKey] = useState(
    () => `${window.location.pathname}${window.location.search}${window.location.hash}`
  );

  const currentPath = normalizePublicPath(window.location.pathname);
  // Keep existing links and bookmarks while making About the single canonical page.
  useEffect(() => {
    if (window.location.pathname !== '/our-work' && window.location.pathname !== '/our-work.html') return;
    const hash = window.location.hash || '#sr-work';
    const next = `/about${window.location.search}${hash}`;
    window.history.replaceState(null, '', next);
    setLocationKey(next);
  }, []);
  const selectedStoryId = storyFeed
    ? new URLSearchParams(window.location.search).get('story') : null;

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch('/api/public/stories', { signal: controller.signal, cache: 'no-store' });
        const oldLocalPreview = response.status === 404 && usesLocalStoryPreview(window.location.hostname);
        if (!response.ok && !oldLocalPreview) return;
        const data = oldLocalPreview ? { available: false } : await response.json();
        if (controller.signal.aborted) return;
        setStoryFeed(data.available ? { stories: data.stories, local: false }
          : { stories: localPublishedStories(), local: true });
      } catch {
        // The site can still load when the story feed is unavailable.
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
    return () => { controller.abort(); window.removeEventListener('focus', refresh); window.removeEventListener('storage', sync); };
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

  // Keep page <title> and meta description synchronized with the active public route.
  useEffect(() => {
    const meta = metaForPath(currentPath);
    document.title = meta.title;
    const descTag = document.querySelector('meta[name="description"]');
    if (descTag) descTag.setAttribute('content', meta.description);
  }, [currentPath]);

  // Support browser back/forward navigation seamlessly.
  useEffect(() => {
    const onPopState = () => {
      setLocationKey(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Scroll to hash anchor or top of page whenever the route changes.
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash) {
      window.requestAnimationFrame(() => {
        const target = document.getElementById(hash);
        if (target) {
          target.scrollIntoView({ behavior: 'auto' });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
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
    <PublicPage currentPath={currentPath} locationKey={locationKey} navigate={navigate} stories={stories} selectedStoryId={selectedStoryId} />
  </PublicContentProvider>;
}
