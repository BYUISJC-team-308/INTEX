// Note for team: These three pillar sections live on their own page (/our-work) and can be
// merged into AboutPage.jsx later if the team prefers fewer top-level routes.
import React, { useEffect, useState } from 'react';
import { PhotoPlaceholder, PillarIcon, SoftCtaBand } from './PublicLayout.jsx';

const SUBNAV_ITEMS = [
  { id: 'education', label: 'Education' },
  { id: 'water-shelter', label: 'Clean water & shelter' },
  { id: 'jobs', label: 'Job creation' },
];

export function OurWorkPage({ onNavigate }) {
  const [activeSection, setActiveSection] = useState('education');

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
          <p className="src-eyebrow">Our work</p>
          <h1 id="work-heading">Practical help for families in the Solomon Islands</h1>
          <p className="src-lead">
            Our team in Honiara focuses on school fees, home water stations, cyclone-safe home
            repairs, and local jobs.
          </p>
          <p className="src-small src-muted">
            Program figures as of November 2026 &middot; Source: SR&amp;C program data.
          </p>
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
            <p className="src-eyebrow">Pillar 01 &middot; Education</p>
            <h2 id="education-heading">Keeping children and youth in school</h2>
            <p className="src-body">
              In the Solomon Islands, school fees and basic supplies can cost more than a family can
              manage. Helping cover those costs lets children and youth stay in class from early
              childhood through their final year of high school.
            </p>

            <div className="src-card" style={{ marginTop: 'var(--space-3)' }}>
              <div className="src-pillar-card__icon">
                <PillarIcon type="education" />
              </div>
              <p className="src-pillar-card__stat" data-metric="children_in_school">
                977 children &amp; youth kept in school this year
              </p>
              <p className="src-small src-muted" style={{ margin: 0 }}>
                As of November 2026 &middot; Source: SR&amp;C program data
              </p>
            </div>

            <ul className="src-facts-list">
              <li>
                <strong>School fees (Nursery through Form 7):</strong> Covers tuition across the full
                local equivalent of K–12 so students stay enrolled year to year.
              </li>
              <li>
                <strong>Authorized P-13 provider:</strong> SR&amp;C is an authorized provider of
                Church P-13 education funds.
              </li>
              <li>
                <strong>Student essentials:</strong> Uniforms, books, and classroom supplies for
                families with no household income.
              </li>
              <li>
                <strong>Mentoring:</strong> Ongoing encouragement supporting both academic progress
                and spiritual growth.
              </li>
            </ul>

            <a
              className="src-link"
              href="/contact?pillar=education&from=our-work"
              onClick={(e) => onNavigate(e, '/contact?pillar=education&from=our-work')}
            >
              Ask about our Education work &rarr;
            </a>
          </div>

          <div className="src-stack">
            <PhotoPlaceholder
              token="[EDUCATION_PHOTO]"
              title="Students and community learning"
              description="Eye-level, natural-light community photograph of students and families supported through SR&amp;C education programs (guardian consent required before publishing)"
              caption="[EDUCATION_PHOTO_CAPTION]: Guardian consent record required before publishing photos of children."
              aspect="4:3"
            />

            {/* DB-HOOK: Connect to approved success stories table filtered by pillar = 'education'. */}
            <aside className="placeholder" aria-label="Education story placeholder">
              <span className="placeholder__label">Success story: coming soon</span>
              <p className="src-small src-muted" style={{ margin: 0 }}>
                <strong>[EDUCATION_STORY]</strong> — A consent-verified story from a local student or
                family will appear here once approved by staff.
              </p>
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
            <p className="src-eyebrow">Pillar 02 &middot; Clean water &amp; shelter</p>
            <h2 id="water-heading">Safe water, resilient homes, and essential food support</h2>
            <p className="src-body">
              Having clean water, a working toilet, and a sturdy roof at home protects a family&apos;s
              health every day, especially for widows, older neighbors, and single parents during
              cyclone season.
            </p>
          </div>

          <div className="src-subcards-grid">
            <article className="src-card">
              <div className="src-pillar-card__icon">
                <PillarIcon type="water" />
              </div>
              <h3>Clean water</h3>
              <p className="src-pillar-card__stat">
                <span data-metric="wash_stations">105</span> WASH stations &middot;{' '}
                <span data-metric="people_with_water">450+</span> people
              </p>
              <p className="src-muted" style={{ margin: 0 }}>
                Built directly at members&apos; homes. Each station includes a water tank, a toilet, a
                shower, and a sink for safe water and daily sanitation.
              </p>
            </article>

            <article className="src-card">
              <h3>Safe homes</h3>
              <p className="src-muted" style={{ margin: 0 }}>
                Repairing and rebuilding homes for widows, elderly community members, and single
                parents, and reinforcing roofs and framing against cyclones and other disasters.
              </p>
            </article>

            <article className="src-card">
              <h3>Food support</h3>
              <p className="src-pillar-card__stat">
                <span data-metric="widows_food_support">65</span> widows &amp; single mothers
              </p>
              <p className="src-muted" style={{ margin: 0 }}>
                Regular food support for widows and single mothers who currently have no way to earn
                a living and no extended family able to help.
              </p>
            </article>
          </div>

          <p className="src-crew-callout">
            Local SR&amp;C crews do the building, so this work also creates jobs.
          </p>

          <div className="src-pillar-split" style={{ marginTop: 'var(--space-3)' }}>
            <PhotoPlaceholder
              token="[WATER_SHELTER_PHOTO]"
              title="Local crew building a home WASH station"
              description="Candid photograph of a local SR&amp;C construction crew installing a home water tank and WASH station in Honiara"
              caption="[WATER_SHELTER_PHOTO_CAPTION]: Replace with an approved WASH construction or crew photo from /assets/images/."
              aspect="4:3"
            />

            <div className="src-stack">
              {/* DB-HOOK: Connect to approved success stories table filtered by pillar = 'water_shelter'. */}
              <aside className="placeholder" aria-label="Water and shelter story placeholder">
                <span className="placeholder__label">Success story: coming soon</span>
                <p className="src-small src-muted" style={{ margin: 0 }}>
                  <strong>[WATER_SHELTER_STORY]</strong> — A consent-verified story from a household
                  or building crew member will appear here once approved.
                </p>
              </aside>

              <div>
                <p className="src-small src-muted" style={{ margin: '0 0 0.5rem' }}>
                  As of November 2026 &middot; Source: SR&amp;C program data
                </p>
                <a
                  className="src-link"
                  href="/contact?pillar=water_shelter&from=our-work"
                  onClick={(e) => onNavigate(e, '/contact?pillar=water_shelter&from=our-work')}
                >
                  Ask about Clean water &amp; shelter &rarr;
                </a>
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
              <p className="src-eyebrow">Pillar 03 &middot; Job creation</p>
              <h2 id="jobs-heading">Building steady jobs—and learning along the way</h2>
              <p className="src-body">
                There aren&apos;t nearly enough formal jobs in the Solomon Islands for all the young
                people looking for work. Right now, SR&amp;C has{' '}
                <strong data-metric="local_employees">110 local employees</strong>, all members of
                the Church, including many local priesthood leaders.
              </p>

              {/* Honest inline-SVG visual of the ~9,000 vs ~2,100 annual formal jobs gap */}
              <div className="src-jobs-visual">
                <p className="src-eyebrow" style={{ marginBottom: '0.5rem' }}>
                  The annual jobs gap in the Solomon Islands
                </p>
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
                <h3>What we learned from 600+ microloans</h3>
                <p style={{ margin: '0 0 0.65rem' }}>
                  Earlier, SR&amp;C provided{' '}
                  <strong data-metric="microloans">600+ microloans</strong> to Church members who had
                  taken the Church&apos;s &ldquo;Starting and Growing a Business&rdquo; class. Many
                  of those businesses didn&apos;t last, and most borrowers had never held a job.
                </p>
                <p className="src-muted" style={{ margin: 0 }}>
                  From that experience, we decided to change our approach and start with a job first:
                  <strong> a job first, then a business.</strong>
                </p>
              </div>
            </div>

            <div className="src-stack">
              <PhotoPlaceholder
                token="[JOBS_PHOTO]"
                title="Local work crew and women's business team"
                description="Eye-level candid photograph of local SR&amp;C workers laying blocks or the women's café team planning together in Honiara"
                caption="[JOBS_PHOTO_CAPTION]: Replace with an approved block-laying crew or café team photo from /assets/images/."
                aspect="4:3"
              />

              {/* DB-HOOK: Connect to approved success stories table filtered by pillar = 'jobs'. */}
              <aside className="placeholder" aria-label="Job creation story placeholder">
                <span className="placeholder__label">Success story: coming soon</span>
                <p className="src-small src-muted" style={{ margin: 0 }}>
                  <strong>[JOBS_STORY]</strong> — A consent-verified story from an SR&amp;C worker or
                  pilot team member will appear here once approved.
                </p>
              </aside>
            </div>
          </div>

          {/* 3-step "job first, then a business" visual */}
          <div style={{ marginTop: 'var(--space-5)' }}>
            <h3>How &ldquo;a job first, then a business&rdquo; works</h3>
            <ol className="src-steps-grid">
              <li className="src-step-card">
                <span className="src-step-card__num" aria-hidden="true">1</span>
                <h4>Hold a first job</h4>
                <p className="src-muted src-small" style={{ margin: 0 }}>
                  Work in an SR&amp;C-owned workplace with regular hours and a dependable paycheck.
                </p>
              </li>
              <li className="src-step-card">
                <span className="src-step-card__num" aria-hidden="true">2</span>
                <h4>Learn on the job</h4>
                <p className="src-muted src-small" style={{ margin: 0 }}>
                  Build practical day-to-day work experience alongside a local team.
                </p>
              </li>
              <li className="src-step-card">
                <span className="src-step-card__num" aria-hidden="true">3</span>
                <h4>Grow toward a business</h4>
                <p className="src-muted src-small" style={{ margin: 0 }}>
                  Over time, people who want to start a business of their own can do so with real
                  work experience behind them.
                </p>
              </li>
            </ol>
          </div>

          {/* Pilots subsection */}
          <div style={{ marginTop: 'var(--space-5)' }}>
            <p className="src-eyebrow">Six-month pilots &middot; Results to come</p>
            <h3>Our pilot businesses</h3>
            <p className="src-body">
              SR&amp;C is starting two six-month pilots we own and operate, plus exploring a third
              community partnership. Because these are early pilots, we will share outcomes only once
              real results are in.
            </p>

            <div className="src-pilots-grid">
              <article className="src-card">
                <span className="src-badge">Six-month pilot</span>
                <h4>Café / shave ice shop</h4>
                <p className="src-muted src-small" style={{ margin: 0 }}>
                  Led by the SR&amp;C women&apos;s team. Location search is underway, with rent
                  quotes and a financial forecast currently in progress.
                </p>
              </article>

              <article className="src-card">
                <span className="src-badge">Six-month pilot</span>
                <h4>Farming &amp; gardens</h4>
                <p className="src-muted src-small" style={{ margin: 0 }}>
                  Raising chickens, pigs, and crops for local markets. Poultry demand is high; one
                  supplier currently imports all day-old chicks in the country.
                </p>
              </article>

              <article className="src-card">
                <span className="src-badge src-badge--explore">In exploration</span>
                <h4>HER Project (with World Vision)</h4>
                <p className="src-muted src-small" style={{ margin: 0 }}>
                  A possible pilot—not yet confirmed—where women make and sell reusable sanitary
                  pads paired with menstrual health education for girls in Makira Province.
                </p>
              </article>
            </div>

            <div className="src-actions">
              <a
                className="src-link"
                href="/contact?pillar=jobs&from=our-work"
                onClick={(e) => onNavigate(e, '/contact?pillar=jobs&from=our-work')}
              >
                Ask about Job creation or our pilots &rarr;
              </a>
            </div>
          </div>
        </div>
      </section>

      <SoftCtaBand
        heading="Want to talk about one of these programs?"
        body="If you'd like to ask questions, share ideas, or talk about working together in Honiara, send a note to our team."
        buttonLabel="Get in contact"
        href="/contact?from=our-work"
        onNavigate={onNavigate}
      />
    </>
  );
}
