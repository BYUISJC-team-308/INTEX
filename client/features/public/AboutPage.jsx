import { usePublicContent } from './PublicContent.jsx';
// Note for team: The three focus pillars live on /our-work (OurWorkPage.jsx) to keep About focused;
// they can be merged directly into this page later if the team prefers a single combined page.
import React from 'react';
import { PhotoPlaceholder, SoftCtaBand } from './PublicLayout.jsx';

const GOALS = (content) => [
  {
    title: content("about.mission-goals.goals-1-title"),
    detail:
      content("about.mission-goals.goals-1-detail"),
  },
  {
    title: content("about.mission-goals.goals-2-title"),
    detail:
      content("about.mission-goals.goals-2-detail"),
  },
  {
    title: content("about.mission-goals.goals-3-title"),
    detail:
      content("about.mission-goals.goals-3-detail"),
  },
  {
    title: content("about.mission-goals.goals-4-title"),
    detail:
      content("about.mission-goals.goals-4-detail"),
  },
];

const CONTEXT_STATS = (content) => [
  {
    value: content("about.context.context_stats-1-value"),
    label: content("about.context.context_stats-1-label"),
  },
  {
    value: content("about.context.context_stats-2-value"),
    label: content("about.context.context_stats-2-label"),
  },
  {
    value: content("about.context.context_stats-3-value"),
    label: content("about.context.context_stats-3-label"),
  },
  {
    value: content("about.context.context_stats-4-value"),
    label: content("about.context.context_stats-4-label"),
  },
  {
    value: content("about.context.context_stats-5-value"),
    label: content("about.context.context_stats-5-label"),
  },
  {
    value: content("about.context.context_stats-6-value"),
    label: content("about.context.context_stats-6-label"),
  },
];

const HISTORY_TIMELINE = (content) => [
  { year: content("about.context.history_timeline-1-year"), event: content("about.context.history_timeline-1-event") },
  { year: content("about.context.history_timeline-2-year"), event: content("about.context.history_timeline-2-event") },
  { year: content("about.context.history_timeline-3-year"), event: content("about.context.history_timeline-3-event") },
  { year: content("about.context.history_timeline-4-year"), event: content("about.context.history_timeline-4-event") },
  { year: content("about.context.history_timeline-5-year"), event: content("about.context.history_timeline-5-event") },
  { year: content("about.context.history_timeline-6-year"), event: content("about.context.history_timeline-6-event") },
];

export function AboutPage({ onNavigate }) {
  const content = usePublicContent();
  return (
    <>
      {/* 1. Page intro */}
      <section className="src-band src-band--cream" aria-labelledby="about-heading">
        <div className="src-container src-measure">
          <p className="src-eyebrow">{content("about.about.1")}</p>
          <h1 id="about-heading">{content("about.about.2")}</h1>
          <p className="src-lead">{content("about.about.3")}</p>
          <p className="src-body">{content("about.about.4")}</p>
        </div>
      </section>

      {/* 2. Mission & goals */}
      <section className="src-band src-band--sand" aria-labelledby="mission-goals-heading">
        <div className="src-container" data-reveal="">
          <p className="src-eyebrow">{content("about.mission-goals.1")}</p>
          <h2 id="mission-goals-heading">{content("about.mission-goals.2")}</h2>

          <blockquote className="src-pullquote">
            &ldquo;{content("shared.identity.mission")}&rdquo;
            <cite className="src-pullquote__cite">{content("about.mission-goals.3")}</cite>
          </blockquote>

          <div className="src-goals-grid">
            {GOALS(content).map((goal) => (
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
            <p className="src-eyebrow">{content("about.context.1")}</p>
            <h2 id="context-heading">{content("about.context.2")}</h2>
            <p className="src-body">{content("about.context.3")}</p>
          </div>

          <div className="src-context-grid" aria-label="Solomon Islands key context statistics">
            {CONTEXT_STATS(content).map((stat) => (
              <div className="src-context-stat" key={stat.label}>
                <span className="src-context-stat__num">{stat.value}</span>
                <span className="src-small src-muted">{stat.label}</span>
              </div>
            ))}
          </div>

          <div className="src-measure" style={{ marginTop: 'var(--space-5)' }}>
            <h3>{content("about.context.4")}</h3>
            <ol className="src-timeline">
              {HISTORY_TIMELINE(content).map((item) => (
                <li className="src-timeline__item" key={item.year}>
                  <span className="src-timeline__year">{item.year}</span>
                  <span>{item.event}</span>
                </li>
              ))}
            </ol>
            <p className="src-small src-muted">{content("about.context.5")}</p>
          </div>
        </div>
      </section>

      {/* 4. Our story & founders (explicit placeholder section — zero invented details) */}
      <section className="src-band src-band--sand" aria-labelledby="founders-heading">
        <div className="src-container" data-reveal="">
          <p className="src-eyebrow">{content("about.founders.1")}</p>
          <h2 id="founders-heading">{content("about.founders.2")}</h2>

          {/*
            TEAM INSTRUCTIONS — Replace placeholders below once approved founder details arrive:
            Suggested structure:
            1. How the founding couple came to serve a mission in the Solomon Islands.
            2. What practical needs and local strengths they witnessed in Honiara and surrounding communities.
            3. Why they established Solomon Rise & Care Association in 2025 with a local leadership team.
            Do not publish unverified names, dates, or quotes.
          */}
          <div className="src-founders-grid">
            <PhotoPlaceholder photo={content("about.founders.3")}
              token="[FOUNDER_PHOTO]"
              title={content("about.founders.6")}
              description={content("about.founders.4")}
              caption={content("about.founders.5")}
              variant="portrait"
              aspect="4:5"
            />

            <div className="placeholder">
              <span className="placeholder__label">{content("about.founders.7")}</span>
              <h3>{content("about.founders.8")}</h3>
              <p>{content("about.founders.9")}</p>
              <p className="src-muted">
                <strong>{content("about.founders.11")}</strong>{content("about.founders.10")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Who we serve & how we're run (transparency block) */}
      <section className="src-band src-band--cream" aria-labelledby="transparency-heading">
        <div className="src-container" data-reveal="">
          <div className="src-measure">
            <p className="src-eyebrow">{content("about.transparency.1")}</p>
            <h2 id="transparency-heading">{content("about.transparency.2")}</h2>
            <p className="src-body">{content("about.transparency.3")}</p>
          </div>

          <div className="src-transparency-grid">
            <article className="src-card">
              <h3>{content("about.transparency.4")}</h3>
              <p className="src-muted" style={{ margin: 0 }}>
                {content("shared.identity.mission")}
              </p>
            </article>

            <article className="src-card">
              <h3>{content("about.transparency.5")}</h3>
              <p className="src-muted" style={{ margin: 0 }}>{content("about.transparency.6")}</p>
            </article>

            <article className="src-card">
              <h3>{content("about.transparency.7")}</h3>
              <p className="src-muted" style={{ margin: 0 }}>{content("about.transparency.8")}</p>
            </article>

            <article className="src-card">
              <h3>{content("about.transparency.9")}</h3>
              <p className="src-muted" style={{ margin: 0 }}>{content("about.transparency.10")}</p>
            </article>
          </div>

          <div className="placeholder src-commitments" aria-label="Upcoming transparency documents">
            <span className="placeholder__label">{content("about.transparency.11")}</span>
            <p style={{ margin: 0 }}>{content("about.transparency.12")}</p>
            <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
              <li>{content("about.transparency.13")}</li>
              <li>{content("about.transparency.14")}</li>
              <li>{content("about.transparency.15")}</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 6. Our focus teaser */}
      <section className="src-band src-band--sand src-band--tight" aria-labelledby="about-focus-heading">
        <div className="src-container" data-reveal="">
          <div className="src-who-strip">
            <div>
              <p className="src-eyebrow">{content("about.about-focus.1")}</p>
              <h2 id="about-focus-heading">{content("about.about-focus.2")}</h2>
              <p className="src-muted" style={{ margin: 0 }}>{content("about.about-focus.3")}</p>
            </div>
            <div>
              <a
                className="src-btn src-btn--primary"
                href={content("about.about-focus.5")}
                onClick={(e) => onNavigate(e, content("about.about-focus.5"))}
              >{content("about.about-focus.4")}</a>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Soft CTA */}
      <SoftCtaBand
        heading={content("about.closing-callout.1")}
        body={content("about.closing-callout.2")}
        buttonLabel={content("about.closing-callout.3")}
        href={content("about.closing-callout.4")}
        onNavigate={onNavigate}
      />
    </>
  );
}
