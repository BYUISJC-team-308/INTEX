import { PageCopy, usePublicContent } from './PublicContent.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { hasAccountabilityContent } from './AccountabilityPage.jsx';
import { CookieNotice } from './CookieNotice.jsx';

const NAV_ITEMS = [
  { path: '/', field: 'shared.header.nav-home' },
  { path: '/about', field: 'shared.header.nav-about' },
  { path: '/updates', field: 'shared.header.nav-updates' },
  { path: '/businesses', field: 'shared.header.nav-businesses' },
  { path: '/university-projects', field: 'shared.header.nav-university' },
];

// H3 & H4: Footer excludes Businesses, University projects (already in main nav),
// and internal staff links (/admin, /field).
const FOOTER_EXPLORE_ITEMS = [
  { path: '/', field: 'shared.header.nav-home' },
  { path: '/about', field: 'shared.header.nav-about' },
  { path: '/updates', field: 'shared.header.nav-updates' },
  { path: '/contact', field: 'shared.header.nav-contact' },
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
  photo,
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
      {photo ? <img className={variantClass + ' src-photo-replacement'} src={photo} alt={description} loading="lazy" /> :
      <div className={variantClass} role="img" aria-label={description}>
        <span className="placeholder__label">{token}</span>
        <span className="src-photo-slot__title">{title}</span>
        <span className="src-photo-slot__meta">
          {description} ({aspect} recommended · WebP + JPEG)
        </span>
      </div>}
      {caption && <figcaption className="src-figcaption">{caption}</figcaption>}
    </figure>
  );
}

export function SoftCtaBand({
  eyebrow = '',
  heading,
  body,
  buttonLabel = 'Get in contact',
  href = '/contact',
  onNavigate,
}) {
  return (
    <section className="src-band src-band--green src-cta-band" aria-labelledby="closing-cta-heading">
      <div className="src-container src-cta-band__inner" data-reveal="">
        <div className="src-measure">
          {eyebrow && <p className="src-eyebrow">{eyebrow}</p>}
          <h2 id="closing-cta-heading">{heading}</h2>
          <p className="src-lead">{body}</p>
          <div className="src-actions">
            <a className="src-btn src-cta-band__btn" href={href} onClick={(e) => onNavigate(e, href)}>
              {buttonLabel} <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PublicLayout({ currentPath, onNavigate, hasPublishedUpdates = false, editingPreview = false, children }) {
  const content = usePublicContent();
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
      <a className="src-skip-link" href="#main-content"><PageCopy fieldId="shared.intro.1" /></a>

      <header className={`src-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="src-container src-header__inner">
          <a
            className="src-brand"
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            aria-label="Solomon Rise and Care Association home"
          >
            {/* Final logo asset path: client/public/assets/brand/logo.svg */}
            {!logoFailed ? (
              <img
                className="src-brand__logo"
                src={content("shared.header.logo")}
                data-preview-field="shared.header.logo"
                alt="Solomon Rise & Care Association"
                width="56"
                height="59"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <span className="src-brand__fallback"><PageCopy fieldId="shared.identity.organization" /></span>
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
              {NAV_ITEMS.map(({ path, field }) => {
                const isCurrent = currentPath === path || (path !== '/' && currentPath.startsWith(`${path}/`));
                return (
                  <li key={path}>
                    <a
                      className="src-nav__link"
                      href={path}
                      aria-current={isCurrent ? 'page' : undefined}
                      onClick={(e) => handleLinkClick(e, path)}
                    >
                      <PageCopy fieldId={field} />
                    </a>
                  </li>
                );
              })}
            </ul>
            <a
              className="src-btn src-btn--primary src-nav__cta"
              href="/contact"
              aria-current={currentPath === '/contact' ? 'page' : undefined}
              onClick={(e) => handleLinkClick(e, '/contact')}
            ><PageCopy fieldId="shared.header.1" /></a>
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
              <p className="src-footer__heading"><PageCopy fieldId="shared.identity.organization" /></p>
              <p className="src-footer__mission"><PageCopy fieldId="shared.identity.mission" /></p>
              <p className="src-small">
                <PageCopy fieldId="shared.identity.location" /><PageCopy fieldId="shared.footer.1" /><PageCopy fieldId="shared.identity.year" />
              </p>
            </div>

            <div>
              <p className="src-footer__heading"><PageCopy fieldId="shared.footer.2" /></p>
              <ul className="src-footer__list">
                {FOOTER_EXPLORE_ITEMS.map(({ path, field }) => (
                  <li key={path}>
                    <a href={path} onClick={(e) => handleLinkClick(e, path)}>
                      <PageCopy fieldId={field} />
                    </a>
                  </li>
                ))}
                {hasPublishedUpdates && (
                  <li>
                    <a href="/updates" onClick={(e) => handleLinkClick(e, '/updates')}>
                      <PageCopy fieldId="shared.footer.updates" />
                    </a>
                  </li>
                )}
              </ul>
            </div>

            <div>
              <p className="src-footer__heading"><PageCopy fieldId="shared.footer.3" /></p>
              <ul className="src-footer__list">
                {hasAccountabilityContent(content) && (
                  <li>
                    <a href="/accountability" onClick={(e) => handleLinkClick(e, '/accountability')}>
                      <PageCopy fieldId="shared.footer.4" fallback="Accountability" />
                    </a>
                  </li>
                )}
                <li>
                  <a href="/privacy" onClick={(e) => handleLinkClick(e, '/privacy')}>
                    <PageCopy fieldId="shared.footer.5" fallback="Privacy policy" />
                  </a>
                </li>
                {content("home.map.base-summary").trim() && content("shared.footer.6").trim() && (
                  <li>
                    <a href="/#impact-map" onClick={(e) => handleLinkClick(e, '/#impact-map')}>
                      <PageCopy fieldId="shared.footer.6" />
                    </a>
                  </li>
                )}
                <li>
                  <a href="/credits" onClick={(e) => handleLinkClick(e, '/credits')}>
                    <PageCopy fieldId="shared.footer.credits" />
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <aside className="src-footer__staff-access" aria-labelledby="footer-staff-access-heading">
            <div>
              <p className="src-footer__staff-eyebrow"><PageCopy fieldId="shared.footer.staff-label" /></p>
              <h2 id="footer-staff-access-heading"><PageCopy fieldId="shared.footer.staff-heading" /></h2>
              <p><PageCopy fieldId="shared.footer.staff-body" /></p>
            </div>
            <a className="src-footer__staff-link" href="/admin">
              <PageCopy fieldId="shared.footer.staff-button" /> <span aria-hidden="true">&rarr;</span>
            </a>
          </aside>

          <div className="src-footer__meta">
            <p>&copy; {new Date().getFullYear()} <PageCopy fieldId="shared.identity.organization" /><PageCopy fieldId="shared.footer.9" /></p>
            <p><PageCopy fieldId="shared.footer.10" /></p>
          </div>
        </div>
      </footer>
      {!editingPreview && <CookieNotice onNavigate={onNavigate} />}
    </div>
  );
}
