// Note for team: The three focus pillars live on /our-work (OurWorkPage.jsx) to keep About focused;
// they can be merged directly into this page later if the team prefers a single combined page.
import React from 'react';
import { SITE_META } from './config.js';
import { PhotoPlaceholder, SoftCtaBand } from './PublicLayout.jsx';

const GOALS = [
  {
    title: 'Keep children in school',
    detail:
      'Help families cover school fees and supplies from Nursery through Form 7, with mentoring along the way.',
  },
  {
    title: 'Build safe water and homes',
    detail:
      'Build home WASH stations, repair and reinforce homes against cyclones, and provide food support for widows and single mothers who have no other way to get by.',
  },
  {
    title: 'Create real first jobs',
    detail:
      'Hire local crews and run SR&C-owned pilot workplaces where people can earn a regular paycheck.',
  },
  {
    title: 'Build lasting local businesses',
    detail:
      'Test and grow businesses that SR&C owns so they can support local jobs and cover more of our work over time.',
  },
];

const CONTEXT_STATS = [
  {
    value: '~840K',
    label: 'People (~75% rural), spread across nearly 1,000 islands',
  },
  {
    value: '~US$2,300',
    label: 'GDP per person, among the lowest in the Pacific',
  },
  {
    value: '156th of 193',
    label: 'Rank on the UN Human Development Index',
  },
  {
    value: '61%',
    label: 'Live below $3.65 a day (most recent household survey)',
  },
  {
    value: '17%',
    label: 'Connected to the national power grid',
  },
  {
    value: '~29%',
    label: 'Use the internet across the country',
  },
];

const HISTORY_TIMELINE = [
  { year: '1893', event: 'British protectorate declared over the islands.' },
  { year: '1942–43', event: 'World War II Guadalcanal campaign fought across the islands.' },
  { year: '1978', event: 'Independence from Britain.' },
  { year: '1998–2003', event: '“The Tensions,” a period of ethnic conflict.' },
  { year: '2003–17', event: 'Australian-led RAMSI regional mission.' },
  { year: '2021', event: 'Riots in Honiara that damaged local shops and buildings.' },
];

export function AboutPage({ onNavigate }) {
  return (
    <>
      {/* 1. Page intro */}
      <section className="src-band src-band--cream" aria-labelledby="about-heading">
        <div className="src-container src-measure">
          <p className="src-eyebrow">About SR&amp;C</p>
          <h1 id="about-heading">Who we are</h1>
          <p className="src-lead">
            Solomon Rise &amp; Care Association started in Honiara in 2025. A local team runs the
            work day to day alongside families in the Solomon Islands.
          </p>
          <p className="src-body">
            This is our first website. Because we&apos;re a young organization, we want to be open
            about what we do, who we serve, and what we&apos;re still figuring out.
          </p>
        </div>
      </section>

      {/* 2. Mission & goals */}
      <section className="src-band src-band--sand" aria-labelledby="mission-goals-heading">
        <div className="src-container" data-reveal="">
          <p className="src-eyebrow">Mission &amp; goals</p>
          <h2 id="mission-goals-heading">What guides our work</h2>

          <blockquote className="src-pullquote">
            &ldquo;{SITE_META.missionVerbatim}&rdquo;
            <cite className="src-pullquote__cite">Core mission statement</cite>
          </blockquote>

          <div className="src-goals-grid">
            {GOALS.map((goal) => (
              <article className="src-card" key={goal.title}>
                <h3>{goal.title}</h3>
                <p className="src-muted" style={{ margin: 0 }}>
                  {goal.detail}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Solomon Islands context & timeline */}
      <section className="src-band src-band--cream" aria-labelledby="context-heading">
        <div className="src-container" data-reveal="">
          <div className="src-measure">
            <p className="src-eyebrow">The Solomon Islands</p>
            <h2 id="context-heading">The context behind our work</h2>
            <p className="src-body">
              The Solomon Islands is one of 44 United Nations &ldquo;Least Developed Countries.&rdquo;
              More than three-quarters of workers live off subsistence farming and fishing. People
              live across nearly 1,000 scattered islands where power, internet, and roads are
              limited and formal jobs are hard to find. That everyday reality shapes how we work in
              Honiara and why we keep our local team and tools simple and reliable.
            </p>
          </div>

          <div className="src-context-grid" aria-label="Solomon Islands key context statistics">
            {CONTEXT_STATS.map((stat) => (
              <div className="src-context-stat" key={stat.label}>
                <span className="src-context-stat__num">{stat.value}</span>
                <span className="src-small src-muted">{stat.label}</span>
              </div>
            ))}
          </div>

          <div className="src-measure" style={{ marginTop: 'var(--space-5)' }}>
            <h3>Brief modern history</h3>
            <ol className="src-timeline">
              {HISTORY_TIMELINE.map((item) => (
                <li className="src-timeline__item" key={item.year}>
                  <span className="src-timeline__year">{item.year}</span>
                  <span>{item.event}</span>
                </li>
              ))}
            </ol>
            <p className="src-small src-muted">
              Sources: World Bank Country Diagnostic 2024, UNDP Human Development Report 2022, IMF,
              ITU 2024, and UN DESA.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Our story & founders (explicit placeholder section — zero invented details) */}
      <section className="src-band src-band--sand" aria-labelledby="founders-heading">
        <div className="src-container" data-reveal="">
          <p className="src-eyebrow">Our story</p>
          <h2 id="founders-heading">How SR&amp;C began</h2>

          {/*
            TEAM INSTRUCTIONS — Replace placeholders below once approved founder details arrive:
            Suggested structure:
            1. How the founding couple came to serve a mission in the Solomon Islands.
            2. What practical needs and local strengths they witnessed in Honiara and surrounding communities.
            3. Why they established Solomon Rise & Care Association in 2025 with a local leadership team.
            Do not publish unverified names, dates, or quotes.
          */}
          <div className="src-founders-grid">
            <PhotoPlaceholder
              token="[FOUNDER_PHOTO]"
              title="Founding couple portrait"
              description="Natural-light portrait of the founding couple who established SR&amp;C in 2025 while serving a mission in the Solomon Islands"
              caption="[FOUNDER_PHOTO_CAPTION]: Add approved photo and recorded consent ID before publishing."
              variant="portrait"
              aspect="4:5"
            />

            <div className="placeholder">
              <span className="placeholder__label">Founder story: to be added</span>
              <h3>[FOUNDER_NAMES]</h3>
              <p>
                Solomon Rise &amp; Care Association was started in 2025 by a couple serving a mission
                in the Solomon Islands. They worked with local members in Honiara to help families
                with school fees, clean water, safe homes, and jobs.
              </p>
              <p className="src-muted">
                <strong>[FOUNDER_BIO_PARAGRAPH]</strong> — Add 1–2 short paragraphs approved by the
                founders covering how they came to serve in the Solomon Islands, what they saw, and
                why they helped start SR&amp;C with a local team.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Who we serve & how we're run (transparency block) */}
      <section className="src-band src-band--cream" aria-labelledby="transparency-heading">
        <div className="src-container" data-reveal="">
          <div className="src-measure">
            <p className="src-eyebrow">Transparency</p>
            <h2 id="transparency-heading">Who we serve and how we are run</h2>
            <p className="src-body">
              SR&amp;C is connected to The Church of Jesus Christ of Latter-day Saints, and our
              mission speaks of &ldquo;dignity, faith and self-reliance.&rdquo; We want to be open
              about who we are and how our work is organized.
            </p>
          </div>

          <div className="src-transparency-grid">
            <article className="src-card">
              <h3>Mission</h3>
              <p className="src-muted" style={{ margin: 0 }}>
                {SITE_META.missionVerbatim}
              </p>
            </article>

            <article className="src-card">
              <h3>Who we serve</h3>
              <p className="src-muted" style={{ margin: 0 }}>
                Members of The Church of Jesus Christ of Latter-day Saints in the Solomon Islands,
                along with other neighbors in the community when local Church leaders direct.
              </p>
            </article>

            <article className="src-card">
              <h3>How needs are found</h3>
              <p className="src-muted" style={{ margin: 0 }}>
                Local Church leaders, Relief Society sisters, and ministering visits identify the
                families most in need, so support goes to people their own neighbors know personally.
              </p>
            </article>

            <article className="src-card">
              <h3>How it is run</h3>
              <p className="src-muted" style={{ margin: 0 }}>
                A local team in Honiara runs the work day to day. We have been funded mainly by
                Orchard Charities so far, and we plan to broaden our supporter base over time and
                generate revenue through SR&amp;C-owned businesses.
              </p>
            </article>
          </div>

          <div className="placeholder src-commitments" aria-label="Upcoming transparency documents">
            <span className="placeholder__label">Transparency commitments</span>
            <p style={{ margin: 0 }}>
              Because SR&amp;C started in 2025, our public reporting archive is still being built. We
              won&apos;t claim documents that don&apos;t exist yet:
            </p>
            <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
              <li>Accountability reports: coming soon</li>
              <li>Governance documents: coming soon</li>
              <li>Approved field-report archive: coming soon</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 6. Our focus teaser */}
      <section className="src-band src-band--sand src-band--tight" aria-labelledby="about-focus-heading">
        <div className="src-container" data-reveal="">
          <div className="src-who-strip">
            <div>
              <p className="src-eyebrow">Our focus</p>
              <h2 id="about-focus-heading">See our work up close</h2>
              <p className="src-muted" style={{ margin: 0 }}>
                Read the details on our work in education, clean water and shelter, and job creation,
                including our six-month business pilots.
              </p>
            </div>
            <div>
              <a
                className="src-btn src-btn--primary"
                href="/our-work"
                onClick={(e) => onNavigate(e, '/our-work')}
              >
                Explore Our Work
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Soft CTA */}
      <SoftCtaBand
        heading="Have questions about how we work in Honiara?"
        body="We’re always glad to talk with people who want to learn more, ask honest questions, or explore working together. Write to our team and a real person will reply."
        buttonLabel="Get in contact"
        href="/contact?from=about"
        onNavigate={onNavigate}
      />
    </>
  );
}
