import React from 'react';
import { usePublicContent } from './PublicContent.jsx';
import { formatMetricValue, useHeadlineMetrics } from './metricsData.js';
import { PhotoPlaceholder, SoftCtaBand } from './PublicLayout.jsx';

function findApprovedMetric(metrics, key) {
  return Array.isArray(metrics) ? metrics.find((item) => item.key === key) || null : null;
}

export function AboutPage({ onNavigate }) {
  const content = usePublicContent();
  const metricsData = useHeadlineMetrics();

  const educationMetric = findApprovedMetric(metricsData.metrics, 'children_in_school');
  const washMetric = findApprovedMetric(metricsData.metrics, 'wash_stations');
  const widowsMetric = findApprovedMetric(metricsData.metrics, 'widows_food_support');
  const employeesMetric = findApprovedMetric(metricsData.metrics, 'local_employees');

  const contextStats = [
    {
      value: content('about.context.context_stats-1-value'),
      label: content('about.context.context_stats-1-label'),
    },
    {
      value: content('about.context.context_stats-4-value'),
      label: content('about.context.context_stats-4-label'),
    },
    {
      value: content('about.context.context_stats-2-value'),
      label: content('about.context.context_stats-2-label'),
    },
  ];

  return (
    <>
      {/* 1. Who we are + verbatim mission pull-quote */}
      <section className="src-band src-band--cream" aria-labelledby="about-heading">
        <div className="src-container src-measure">
          <p className="src-eyebrow">{content('about.about.1')}</p>
          <h1 id="about-heading">{content('about.about.2')}</h1>
          <p className="src-lead">{content('about.about.3')}</p>
          <blockquote className="src-pullquote src-pullquote--quiet">
            &ldquo;{content('shared.identity.mission')}&rdquo;
          </blockquote>
        </div>
      </section>

      {/* 2. The people (founders placeholder + local team photo slot) */}
      <section className="src-band src-band--cream src-band--ruled" aria-labelledby="founders-heading">
        <div className="src-container" data-reveal="">
          <h2 id="founders-heading">{content('about.founders.2')}</h2>

          {/*
            TEAM INSTRUCTIONS — Replace placeholders once approved founder details arrive:
            Fill [FOUNDER_NAMES], [FOUNDER_STORY], and [FOUNDER_PHOTO] (with recorded consent ID),
            and add an approved local-team photo for [TEAM_PHOTO].
          */}
          <div className="src-people-grid">
            <div className="src-founders-block">
              <PhotoPlaceholder
                photo={content('about.founders.3')}
                token="[FOUNDER_PHOTO]"
                title={content('about.founders.6')}
                description={content('about.founders.4')}
                caption={content('about.founders.5')}
                variant="portrait"
                aspect="4:5"
              />
              <div className="placeholder src-founder-note">
                <span className="placeholder__label">{content('about.founders.7')}</span>
                <h3>{content('about.founders.8')}</h3>
                <p className="src-muted" style={{ margin: 0 }}>
                  <strong>{content('about.founders.11')}</strong>
                  {content('about.founders.10')}
                </p>
              </div>
            </div>

            <PhotoPlaceholder
              photo={content('about.founders.team-photo')}
              token="[TEAM_PHOTO]"
              title={content('about.founders.team-title')}
              description={content('about.founders.team-description')}
              caption={content('about.founders.team-caption')}
              aspect="4:3"
            />
          </div>
        </div>
      </section>

      {/* 3. What we do — three calm sections with preserved legacy anchor IDs */}
      <section className="src-band src-band--cream src-band--ruled" aria-labelledby="what-we-do-heading">
        <div className="src-container">
          <h2 id="what-we-do-heading">{content('about.about-focus.2')}</h2>

          {/* #education */}
          <div id="education" className="src-pillar-block" data-reveal="">
            <div className="src-pillar-split">
              <div className="src-prose">
                <h3>{content('work.education.2')}</h3>
                {educationMetric && (
                  <p className="src-inline-stat" data-metric="children_in_school">
                    {formatMetricValue(educationMetric.value, educationMetric.suffix)}{' '}
                    {educationMetric.title.toLowerCase()}
                    {metricsData.asOf ? ` · As of ${metricsData.asOf}` : ''}
                  </p>
                )}
                <p>{content('work.education.3')}</p>
                <p>{content('work.education.5')}</p>
              </div>

              <PhotoPlaceholder
                photo={content('work.education.15')}
                token="[EDUCATION_PHOTO]"
                title={content('work.education.18')}
                description={content('work.education.16')}
                caption={content('work.education.17')}
                aspect="4:3"
              />
            </div>
          </div>

          {/* #water-shelter */}
          <div id="water-shelter" className="src-pillar-block" data-reveal="">
            <div className="src-pillar-split">
              <div className="src-prose">
                <h3>{content('work.water.2')}</h3>
                {(washMetric || widowsMetric) && (
                  <p className="src-inline-stat" data-metric="wash_stations">
                    {[
                      washMetric && `${formatMetricValue(washMetric.value, washMetric.suffix)} WASH stations`,
                      widowsMetric && `${formatMetricValue(widowsMetric.value, widowsMetric.suffix)} widows & single mothers supported`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    {metricsData.asOf ? ` · As of ${metricsData.asOf}` : ''}
                  </p>
                )}
                <p>{content('work.water.3')}</p>
                <p>{content('work.water.6')}</p>
                <p>{content('work.water.12')}</p>
              </div>

              <PhotoPlaceholder
                photo={content('work.water.13')}
                token="[WATER_SHELTER_PHOTO]"
                title={content('work.water.16')}
                description={content('work.water.14')}
                caption={content('work.water.15')}
                aspect="4:3"
              />
            </div>
          </div>

          {/* #jobs */}
          <div id="jobs" className="src-pillar-block" data-reveal="">
            <div className="src-pillar-split">
              <div className="src-prose">
                <h3>{content('work.jobs.2')}</h3>
                {employeesMetric && (
                  <p className="src-inline-stat" data-metric="local_employees">
                    {formatMetricValue(employeesMetric.value, employeesMetric.suffix)}{' '}
                    {employeesMetric.title.toLowerCase()}
                    {metricsData.asOf ? ` · As of ${metricsData.asOf}` : ''}
                  </p>
                )}
                <p>{content('work.jobs.3')}</p>
                <p>
                  {content('work.jobs.7')}
                  <strong>{content('work.jobs.8')}</strong>{' '}
                  <a className="src-link src-link--inline" href="/" onClick={(e) => onNavigate(e, '/')}>
                    {content('work.jobs.6')}
                  </a>
                </p>

                <div className="src-pilots-plain">
                  <p className="src-pilots-plain__heading">{content('work.jobs.27')}</p>
                  <ul className="src-plain-list">
                    <li>
                      <strong>{content('work.jobs.30')}:</strong> {content('work.jobs.31')}
                    </li>
                    <li>
                      <strong>{content('work.jobs.33')}:</strong> {content('work.jobs.34')}
                    </li>
                    <li>
                      <strong>{content('work.jobs.36')}</strong>{' '}
                      <span className="src-badge src-badge--explore">{content('work.jobs.35')}</span>
                      {' — '}
                      {content('work.jobs.37')}
                    </li>
                  </ul>
                </div>
              </div>

              <PhotoPlaceholder
                photo={content('work.jobs.9')}
                token="[JOBS_PHOTO]"
                title={content('work.jobs.12')}
                description={content('work.jobs.10')}
                caption={content('work.jobs.11')}
                aspect="4:3"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. Where we work (3 key Solomon Islands facts, no history timeline) */}
      <section className="src-band src-band--cream src-band--ruled" aria-labelledby="context-heading">
        <div className="src-container" data-reveal="">
          <h2 id="context-heading">{content('about.context.2')}</h2>
          <dl className="src-context-row" aria-label="Solomon Islands context figures">
            {contextStats.map((stat) => (
              <div className="src-context-item" key={stat.label}>
                <dt className="src-context-item__num">{stat.value}</dt>
                <dd className="src-context-item__label">{stat.label}</dd>
              </div>
            ))}
          </dl>
          <p className="src-small src-muted" style={{ marginTop: 'var(--space-2)' }}>
            {content('about.context.5')}
          </p>
        </div>
      </section>

      {/* 5. How we're run (single plainspoken paragraph, no white cards) */}
      <section className="src-band src-band--cream src-band--ruled" aria-labelledby="transparency-heading">
        <div className="src-container src-measure" data-reveal="">
          <h2 id="transparency-heading">{content('about.transparency.2')}</h2>
          <div className="src-prose">
            <p>{content('about.transparency.6')}</p>
            <p className="src-muted src-small">{content('about.transparency.12')}</p>
          </div>
        </div>
      </section>

      {/* 6. Soft closing invitation */}
      <SoftCtaBand
        heading={content('about.closing-callout.1')}
        body={content('about.closing-callout.2')}
        buttonLabel={content('about.closing-callout.3')}
        href={content('about.closing-callout.4')}
        onNavigate={onNavigate}
      />
    </>
  );
}
