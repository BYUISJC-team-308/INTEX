import { usePublicContent } from './PublicContent.jsx';
// Note for team: These three pillar sections live on their own page (/our-work) and can be
// merged into AboutPage.jsx later if the team prefers fewer top-level routes.
import React, { useEffect, useState } from 'react';
import { PhotoPlaceholder, PillarIcon, SoftCtaBand } from './PublicLayout.jsx';
import { UniversityProjects } from './UniversityProjects.jsx';

const SUBNAV_ITEMS = [
  { id: 'education', label: 'Education' },
  { id: 'water-shelter', label: 'Clean water & shelter' },
  { id: 'jobs', label: 'Job creation' },
];

const resultDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function BusinessProfile({ business, badge, title, purpose, exploring }) {
  const content = usePublicContent();
  const employees = content(`work.business.${business}.employees`);
  const start = content(`work.business.${business}.start`);
  const progress = content(`work.business.${business}.progress`);
  const date = new Date(start + 'T00:00:00Z');
  return <article className="src-card">
    <span className={exploring ? 'src-badge src-badge--explore' : 'src-badge'}>{badge}</span>
    <h4>{title}</h4>
    <dl className="src-business-facts">
      <dt>Purpose</dt><dd>{purpose}</dd>
      <dt>Employees</dt><dd>{employees || 'Awaiting confirmation'}</dd>
      <dt>Start date</dt><dd>{Number.isFinite(date.getTime())
        ? <time dateTime={start}>{resultDate.format(date)}</time> : 'Awaiting confirmation'}</dd>
      <dt>Progress toward self-sustaining</dt><dd>{progress.trim() || 'No verified update yet'}</dd>
    </dl>
  </article>;
}

function PillarUpdates({ activities }) {
  if (!activities?.length) return null;
  return <div className="src-card" style={{ marginTop: 'var(--space-3)' }}>
    <h3>Recent verified activity</h3>
    <ul className="src-facts-list">{activities.map(({ summary, date }, index) => <li key={index}>
      {summary} <time dateTime={date}>{resultDate.format(new Date(date + 'T00:00:00Z'))}</time>
    </li>)}</ul>
  </div>;
}

export function OurWorkPage({ onNavigate, stories }) {
  const content = usePublicContent();
  const [activeSection, setActiveSection] = useState('education');
  const [pillars, setPillars] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/pillars', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { if (!controller.signal.aborted && result?.pillars) setPillars(result.pillars); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // Track the currently visible pillar section so the sticky sub-nav highlights accurately.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const sections = SUBNAV_ITEMS.map(({ id }) => document.getElementById(id)).filter(Boolean);
    if (sections.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const handleSubnavClick = (event, id) => {
    event.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
      });
      window.history.replaceState(null, '', `/our-work#${id}`);
      setActiveSection(id);
    }
  };

  return (
    <>
      {/* Page intro */}
      <section className="src-band src-band--cream src-band--tight" aria-labelledby="work-heading">
        <div className="src-container src-measure">
          <p className="src-eyebrow">{content("work.work.1")}</p>
          <h1 id="work-heading">{content("work.work.2")}</h1>
          <p className="src-lead">{content("work.work.3")}</p>
          <p className="src-small src-muted">{content("work.work.4")}</p>
        </div>
      </section>

      {/* Sticky in-page sub-nav */}
      <nav className="src-subnav" aria-label="Our work pillars">
        <div className="src-container">
          <ul className="src-subnav__list">
            {SUBNAV_ITEMS.map(({ id, label }) => (
              <li key={id}>
                <a
                  className="src-subnav__link"
                  href={`#${id}`}
                  aria-current={activeSection === id ? 'location' : undefined}
                  onClick={(e) => handleSubnavClick(e, id)}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      {/* Pillar 1: Education */}
      <section
        id="education"
        className="src-band src-band--cream src-pillar-section"
        aria-labelledby="education-heading"
      >
        <div className="src-container src-pillar-split" data-reveal="">
          <div>
            <p className="src-eyebrow">{content("work.education.1")}</p>
            <h2 id="education-heading">{content("work.education.2")}</h2>
            <p className="src-body">{content("work.education.3")}</p>
            <PillarUpdates activities={pillars.education} />

            <div className="src-card" style={{ marginTop: 'var(--space-3)' }}>
              <div className="src-pillar-card__icon">
                <PillarIcon type="education" />
              </div>
              <p className="src-pillar-card__stat">{content("work.education.4")}</p>
            </div>

            <ul className="src-facts-list">
              <li>
                <strong>{content("work.education.6")}</strong>{content("work.education.5")}</li>
              <li>
                <strong>{content("work.education.8")}</strong>{content("work.education.7")}</li>
              <li>
                <strong>{content("work.education.10")}</strong>{content("work.education.9")}</li>
              <li>
                <strong>{content("work.education.12")}</strong>{content("work.education.11")}</li>
            </ul>

            <a
              className="src-link"
              href={content("work.education.14")}
              onClick={(e) => onNavigate(e, content("work.education.14"))}
            >{content("work.education.13")}</a>
          </div>

          <div className="src-stack">
            <PhotoPlaceholder photo={content("work.education.15")}
              token="[EDUCATION_PHOTO]"
              title={content("work.education.18")}
              description={content("work.education.16")}
              caption={content("work.education.17")}
              aspect="4:3"
            />

            {/* DB-HOOK: Connect to approved success stories table filtered by pillar = 'education'. */}
            <aside className="placeholder" aria-label="Education story placeholder">
              <span className="placeholder__label">{content("work.education.19")}</span>
              <p className="src-small src-muted" style={{ margin: 0 }}>
                <strong>{content("work.education.21")}</strong>{content("work.education.20")}</p>
            </aside>
          </div>
        </div>
      </section>

      {/* Pillar 2: Clean water & shelter */}
      <section
        id="water-shelter"
        className="src-band src-band--sand src-pillar-section"
        aria-labelledby="water-heading"
      >
        <div className="src-container" data-reveal="">
          <div className="src-measure">
            <p className="src-eyebrow">{content("work.water.1")}</p>
            <h2 id="water-heading">{content("work.water.2")}</h2>
            <PillarUpdates activities={pillars['water-shelter']} />
            <p className="src-body">{content("work.water.3")}</p>
          </div>

          <div className="src-subcards-grid">
            <article className="src-card">
              <div className="src-pillar-card__icon">
                <PillarIcon type="water" />
              </div>
              <h3>{content("work.water.4")}</h3>
              <p className="src-pillar-card__stat">{content("work.water.5")}</p>
              <p className="src-muted" style={{ margin: 0 }}>{content("work.water.6")}</p>
            </article>

            <article className="src-card">
              <h3>{content("work.water.7")}</h3>
              <p className="src-muted" style={{ margin: 0 }}>{content("work.water.8")}</p>
            </article>

            <article className="src-card">
              <h3>{content("work.water.9")}</h3>
              <p className="src-pillar-card__stat">{content("work.water.10")}</p>
              <p className="src-muted" style={{ margin: 0 }}>{content("work.water.11")}</p>
            </article>
          </div>

          <p className="src-crew-callout">{content("work.water.12")}</p>

          <div className="src-pillar-split" style={{ marginTop: 'var(--space-3)' }}>
            <PhotoPlaceholder photo={content("work.water.13")}
              token="[WATER_SHELTER_PHOTO]"
              title={content("work.water.16")}
              description={content("work.water.14")}
              caption={content("work.water.15")}
              aspect="4:3"
            />

            <div className="src-stack">
              {/* DB-HOOK: Connect to approved success stories table filtered by pillar = 'water_shelter'. */}
              <aside className="placeholder" aria-label="Water and shelter story placeholder">
                <span className="placeholder__label">{content("work.water.17")}</span>
                <p className="src-small src-muted" style={{ margin: 0 }}>
                  <strong>{content("work.water.19")}</strong>{content("work.water.18")}</p>
              </aside>

              <div>
                <p className="src-small src-muted" style={{ margin: '0 0 0.5rem' }}>{content("work.water.20")}</p>
                <a
                  className="src-link"
                  href={content("work.water.22")}
                  onClick={(e) => onNavigate(e, content("work.water.22"))}
                >{content("work.water.21")}</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pillar 3: Job creation */}
      <section
        id="jobs"
        className="src-band src-band--cream src-pillar-section"
        aria-labelledby="jobs-heading"
      >
        <div className="src-container" data-reveal="">
          <div className="src-pillar-split">
            <div>
              <p className="src-eyebrow">{content("work.jobs.1")}</p>
              <h2 id="jobs-heading">{content("work.jobs.2")}</h2>
              <PillarUpdates activities={pillars.jobs} />
              <p className="src-body">{content("work.jobs.3")}</p>

              {/* Honest inline-SVG visual of the ~9,000 vs ~2,100 annual formal jobs gap */}
              <div className="src-jobs-visual">
                <p className="src-eyebrow" style={{ marginBottom: '0.5rem' }}>{content("work.jobs.4")}</p>
                <svg
                  viewBox="0 0 560 132"
                  width="100%"
                  role="img"
                  aria-label="Proportional comparison: roughly 9,000 young Solomon Islanders enter the job market each year, while only about 2,100 formal jobs are created."
                >
                  <text x="0" y="20" fill="#12284C" fontSize="14" fontWeight="600" fontFamily="system-ui, sans-serif">
                    Young people entering the job market each year (~9,000)
                  </text>
                  <rect x="0" y="30" width="540" height="24" rx="6" fill="#12284C" />
                  <text x="12" y="47" fill="#F5F1E6" fontSize="13" fontWeight="700" fontFamily="system-ui, sans-serif">
                    ~9,000 / year
                  </text>

                  <text x="0" y="84" fill="#12284C" fontSize="14" fontWeight="600" fontFamily="system-ui, sans-serif">
                    Formal jobs created each year (~2,100)
                  </text>
                  <rect x="0" y="94" width="540" height="24" rx="6" fill="#E6DFCC" />
                  {/* 2100 / 9000 = 23.3% of 540px = 126px */}
                  <rect x="0" y="94" width="126" height="24" rx="6" fill="#2E7D4F" />
                  <text x="138" y="111" fill="#1B2433" fontSize="13" fontWeight="700" fontFamily="system-ui, sans-serif">
                    ~2,100 / year (less than 1 in 4)
                  </text>
                </svg>
              </div>

              {/* Honest microloan lesson callout — strictly organizational learning, zero borrower blame */}
              <div className="src-lesson-box">
                <h3>{content("work.jobs.5")}</h3>
                <p style={{ margin: '0 0 0.65rem' }}>{content("work.jobs.6")}</p>
                <p className="src-muted" style={{ margin: 0 }}>{content("work.jobs.7")}<strong>{content("work.jobs.8")}</strong>
                </p>
              </div>
            </div>

            <div className="src-stack">
              <PhotoPlaceholder photo={content("work.jobs.9")}
                token="[JOBS_PHOTO]"
                title={content("work.jobs.12")}
                description={content("work.jobs.10")}
                caption={content("work.jobs.11")}
                aspect="4:3"
              />

              {/* DB-HOOK: Connect to approved success stories table filtered by pillar = 'jobs'. */}
              <aside className="placeholder" aria-label="Job creation story placeholder">
                <span className="placeholder__label">{content("work.jobs.13")}</span>
                <p className="src-small src-muted" style={{ margin: 0 }}>
                  <strong>{content("work.jobs.15")}</strong>{content("work.jobs.14")}</p>
              </aside>
            </div>
          </div>

          {/* 3-step "job first, then a business" visual */}
          <div style={{ marginTop: 'var(--space-5)' }}>
            <h3>{content("work.jobs.16")}</h3>
            <ol className="src-steps-grid">
              <li className="src-step-card">
                <span className="src-step-card__num" aria-hidden="true">{content("work.jobs.17")}</span>
                <h4>{content("work.jobs.18")}</h4>
                <p className="src-muted src-small" style={{ margin: 0 }}>{content("work.jobs.19")}</p>
              </li>
              <li className="src-step-card">
                <span className="src-step-card__num" aria-hidden="true">{content("work.jobs.20")}</span>
                <h4>{content("work.jobs.21")}</h4>
                <p className="src-muted src-small" style={{ margin: 0 }}>{content("work.jobs.22")}</p>
              </li>
              <li className="src-step-card">
                <span className="src-step-card__num" aria-hidden="true">{content("work.jobs.23")}</span>
                <h4>{content("work.jobs.24")}</h4>
                <p className="src-muted src-small" style={{ margin: 0 }}>{content("work.jobs.25")}</p>
              </li>
            </ol>
          </div>

          <div id="business-profiles" style={{ marginTop: 'var(--space-5)' }}>
            <p className="src-eyebrow">{content("work.jobs.26")}</p>
            <h3>{content("work.jobs.27")}</h3>
            <p className="src-body">{content("work.jobs.28")}</p>

            <div className="src-pilots-grid">
              <BusinessProfile business="cafe" badge={content("work.jobs.29")} title={content("work.jobs.30")} purpose={content("work.jobs.31")} />
              <BusinessProfile business="farm" badge={content("work.jobs.32")} title={content("work.jobs.33")} purpose={content("work.jobs.34")} />
              <BusinessProfile business="her" badge={content("work.jobs.35")} title={content("work.jobs.36")} purpose={content("work.jobs.37")} exploring />
            </div>

            <div className="src-actions">
              <a
                className="src-link"
                href={content("work.jobs.39")}
                onClick={(e) => onNavigate(e, content("work.jobs.39"))}
              >{content("work.jobs.38")}</a>
            </div>
          </div>
        </div>
      </section>

      {stories}
      <UniversityProjects />
      <SoftCtaBand
        heading={content("work.closing-callout.1")}
        body={content("work.closing-callout.2")}
        buttonLabel={content("work.closing-callout.3")}
        href={content("work.closing-callout.4")}
        onNavigate={onNavigate}
      />
    </>
  );
}
