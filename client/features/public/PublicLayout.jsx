import React, { useEffect, useRef, useState } from 'react';
import { SITE_META } from './config.js';

const NAV_ITEMS = [
  { path: '/', label: 'Home' },
  { path: '/about', label: 'About' },
  { path: '/our-work', label: 'Our Work' },
  { path: '/contact', label: 'Contact' },
];

export function PillarIcon({ type }) {
  if (type === 'education') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M3 8.5 12 4l9 4.5-9 4.5-9-4.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M6.5 10.5V16c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-5.5M20.5 10v5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === 'water') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 3.5S6.5 10 6.5 14.2a5.5 5.5 0 1 0 11 0C17.5 10 12 3.5 12 3.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M14.5 5.5a3.5 3.5 0 0 0-4.9 4.9L4.5 15.5a1.8 1.8 0 0 0 2.5 2.5l5.1-5.1a3.5 3.5 0 0 0 4.9-4.9l-2 2-2.5-2.5 2-2Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Low-contrast wave divider echoing the SR&C logo wave (navy/green/gold/sand, <1 KB).
 */
export function WaveDivider({ fillBottom = '#F5F1E6' }) {
  return (
    <svg
      className="src-wave-divider"
      viewBox="0 0 1440 72"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0 36C240 10 480 62 720 34C960 6 1200 54 1440 28V72H0V36Z"
        fill="#2E7D4F"
        fillOpacity="0.18"
      />
      <path
        d="M0 44C260 20 500 66 760 40C1020 14 1240 56 1440 36"
        fill="none"
        stroke="#E2A82E"
        strokeWidth="3"
        strokeOpacity="0.55"
      />
      <path
        d="M0 48C260 24 520 68 780 44C1040 20 1240 60 1440 42V72H0V48Z"
        fill={fillBottom}
      />
    </svg>
  );
}

/**
 * Reusable photo slot with consent tracking hook (data-consent-id) and <picture>
 * replacement instructions so real photography swaps in with zero layout shift.
 */
export function PhotoPlaceholder({
  token,
  title,
  description,
  caption,
  variant = 'default',
  aspect = '4:3',
}) {
  const variantClass =
    variant === 'wide'
      ? 'src-photo-slot src-photo-slot--wide'
      : variant === 'portrait'
        ? 'src-photo-slot src-photo-slot--portrait'
        : 'src-photo-slot';

  return (
    // DB-HOOK: Connect data-consent-id to the photo consent record in PostgreSQL before publishing real photos.
    <figure className="src-figure" data-consent-id="">
      <div className={variantClass} role="img" aria-label={description}>
        <span className="placeholder__label">{token}</span>
        <span className="src-photo-slot__title">{title}</span>
        <span className="src-photo-slot__meta">
          {description} ({aspect} recommended · WebP + JPEG)
        </span>
      </div>
      {caption && <figcaption className="src-figcaption">{caption}</figcaption>}
    </figure>
  );
}

export function SoftCtaBand({
  eyebrow = 'Start a conversation',
  heading,
  body,
  buttonLabel = 'Get in contact',
  href = '/contact',
  onNavigate,
}) {
  return (
    <section className="src-band src-band--navy" aria-labelledby="closing-cta-heading">
      <div className="src-container src-cta-band__inner" data-reveal="">
        <div>
          <p className="src-eyebrow">{eyebrow}</p>
          <h2 id="closing-cta-heading">{heading}</h2>
          <p className="src-lead">{body}</p>
        </div>
        <div>
          <a className="src-btn src-btn--light" href={href} onClick={(e) => onNavigate(e, href)}>
            {buttonLabel}
          </a>
        </div>
      </div>
    </section>
  );
}

export function PublicLayout({ currentPath, onNavigate, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const toggleBtnRef = useRef(null);
  const navPanelRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close mobile menu on Escape and return focus cleanly to the toggle button.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        toggleBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const handleLinkClick = (event, href) => {
    setMenuOpen(false);
    onNavigate(event, href);
  };

  return (
    <div className="src-site">
      <a className="src-skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className={`src-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="src-container src-header__inner">
          <a
            className="src-brand"
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            aria-label="Solomon Rise and Care Association home"
          >
            {/* [BRAND_LOGO_SVG]: Drop final logo file at client/public/assets/brand/logo.svg */}
            {!logoFailed ? (
              <img
                className="src-brand__logo"
                src="/assets/brand/logo.svg"
                alt="Solomon Rise & Care Association"
                width="216"
                height="46"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <span className="src-brand__fallback">{SITE_META.organization}</span>
            )}
          </a>

          <button
            ref={toggleBtnRef}
            type="button"
            className="src-nav-toggle"
            aria-expanded={menuOpen}
            aria-controls="primary-nav-panel"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              {menuOpen ? (
                <path
                  d="M6 6l12 12M18 6 6 18"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M4 7h16M4 12h16M4 17h16"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}
            </svg>
            <span>{menuOpen ? 'Close' : 'Menu'}</span>
          </button>

          <nav
            id="primary-nav-panel"
            ref={navPanelRef}
            className={`src-nav-panel${menuOpen ? ' is-open' : ''}`}
            aria-label="Primary navigation"
          >
            <ul className="src-nav__list">
              {NAV_ITEMS.map(({ path, label }) => {
                const isCurrent = currentPath === path;
                return (
                  <li key={path}>
                    <a
                      className="src-nav__link"
                      href={path}
                      aria-current={isCurrent ? 'page' : undefined}
                      onClick={(e) => handleLinkClick(e, path)}
                    >
                      {label}
                    </a>
                  </li>
                );
              })}
            </ul>
            <a
              className="src-btn src-btn--primary src-nav__cta"
              href="/contact"
              onClick={(e) => handleLinkClick(e, '/contact')}
            >
              Get in contact
            </a>
          </nav>
        </div>
      </header>

      <main id="main-content" className="src-main" tabIndex={-1}>
        {children}
      </main>

      <footer className="src-footer">
        <div className="src-container">
          <div className="src-footer__grid">
            <div>
              <p className="src-footer__heading">{SITE_META.organization}</p>
              <p className="src-footer__mission">{SITE_META.missionVerbatim}</p>
              <p className="src-small">
                {SITE_META.location} &middot; Established {SITE_META.establishedYear}
              </p>
              <p className="src-small">
                Email: <span>[CONTACT_EMAIL]</span>
              </p>
            </div>

            <div>
              <p className="src-footer__heading">Explore</p>
              <ul className="src-footer__list">
                {NAV_ITEMS.map(({ path, label }) => (
                  <li key={path}>
                    <a href={path} onClick={(e) => handleLinkClick(e, path)}>
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="src-footer__heading">Transparency &amp; team</p>
              <ul className="src-footer__list">
                <li>
                  <span className="src-footer__soon">Accountability (coming soon)</span>
                </li>
                <li>
                  <span className="src-footer__soon">Privacy policy (coming soon)</span>
                </li>
                <li>
                  <span className="src-footer__soon">Impact map (coming soon)</span>
                </li>
                <li>
                  <a href="/admin">Staff admin portal</a>
                </li>
                <li>
                  <a href="/field">Field reporting app</a>
                </li>
              </ul>
            </div>
          </div>

          <div className="src-footer__meta">
            <p>&copy; {new Date().getFullYear()} {SITE_META.organization}. All rights reserved.</p>
            <p>Built by BYU Information Systems students, Fall 2026.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
