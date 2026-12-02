import React, { useCallback, useEffect, useState } from 'react';
import './public.css';
import { FEATURES } from './config.js';
import { PublicLayout } from './PublicLayout.jsx';
import { HomePage } from './HomePage.jsx';
import { AboutPage } from './AboutPage.jsx';
import { OurWorkPage } from './OurWorkPage.jsx';
import { ContactPage } from './ContactPage.jsx';
import { ImpactMap } from './ImpactMap.jsx';
import { publicRoutes } from './publicRoutes.js';
import { PublicContentProvider } from './PublicContent.jsx';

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
    title: 'Our Work — Solomon Rise & Care Association',
    description:
      'Explore SR&C’s three pillars in the Solomon Islands: Education, Clean water and shelter, and Job creation pilots.',
  },
  '/contact': {
    title: 'Contact — Solomon Rise & Care Association',
    description:
      'Start a conversation with the Solomon Rise & Care Association team in Honiara.',
  },
};

function normalizePublicPath(pathname) {
  const path = pathname.replace(/\.html$/, '');
  return Object.values(publicRoutes).find((route) => route.path === path)?.path ?? '/';
}

export function PublicPage({ currentPath, locationKey, navigate, homepageUpdates }) {
  return <PublicLayout currentPath={currentPath} onNavigate={navigate}>
    {currentPath === '/' && <HomePage key={locationKey} onNavigate={navigate} />}
    {currentPath === '/' && homepageUpdates}
    {currentPath === '/' && <div className="src-band src-band--cream"><div className="src-container"><ImpactMap /></div></div>}
    {currentPath === '/about' && <AboutPage key={locationKey} onNavigate={navigate} />}
    {currentPath === '/our-work' && <OurWorkPage key={locationKey} onNavigate={navigate} />}
    {currentPath === '/contact' && <ContactPage key={locationKey} onNavigate={navigate} />}
  </PublicLayout>;
}

export function PublicApp() {
  const [published, setPublished] = useState({});
  const [locationKey, setLocationKey] = useState(
    () => `${window.location.pathname}${window.location.search}${window.location.hash}`
  );

  const currentPath = normalizePublicPath(window.location.pathname);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/site-content', { signal: controller.signal })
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
    const meta = ROUTE_META[currentPath] || ROUTE_META['/'];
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
  }, [locationKey]);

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
    <PublicPage currentPath={currentPath} locationKey={locationKey} navigate={navigate} />
  </PublicContentProvider>;
}
