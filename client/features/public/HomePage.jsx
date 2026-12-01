import React, { useEffect, useRef, useState } from 'react';
import { usePublicContent } from './PublicContent.jsx';
import { FEATURES } from './config.js';
import { formatMetricValue, useHeadlineMetrics } from './metricsData.js';
import { PhotoPlaceholder, PillarIcon, SoftCtaBand } from './PublicLayout.jsx';
import { ImpactMap } from './ImpactMap.jsx';

/**
 * Animated metric number that always renders the final approved value immediately
 * (so no-JS and reduced-motion visitors never see zeros), and counts up once
 * when scrolled into view if motion is allowed.
 */
function MetricNumber({ metricKey, value, suffix }) {
  const ref = useRef(null);
  const [displayValue, setDisplayValue] = useState(value);
  const animatedRef = useRef(false);

  useEffect(() => {
    setDisplayValue(value);
  }, [value]);

  useEffect(() => {
    const node = ref.current;
    if (!node || !FEATURES.enableMetricCountUp || animatedRef.current) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || animatedRef.current) return;
        animatedRef.current = true;
        observer.disconnect();

        const start = performance.now();
        const duration = 650;
        const step = (now) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setDisplayValue(Math.round(value * eased));
          if (t < 1) {
            window.requestAnimationFrame(step);
          } else {
            setDisplayValue(value);
          }
        };
        window.requestAnimationFrame(step);
      },
      { threshold: 0.35 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [value]);

  return (
    <span ref={ref} className="src-metric-card__value" data-metric={metricKey}>
      {formatMetricValue(displayValue, suffix)}
    </span>
  );
}

function findApprovedMetric(metrics, key) {
  return Array.isArray(metrics) ? metrics.find((item) => item.key === key) || null : null;
}

export function HomePage({ onNavigate, homepageUpdates }) {
  const content = usePublicContent();
  const metricsData = useHeadlineMetrics();

  const educationMetric = findApprovedMetric(metricsData.metrics, 'children_in_school');
  const washMetric = findApprovedMetric(metricsData.metrics, 'wash_stations');
  const jobsMetric = findApprovedMetric(metricsData.metrics, 'local_employees');

  return (
    <>
      {/* 1. Hero */}
      <section className="src-hero src-band--cream" aria-labelledby="home-hero-heading">
        <div className="src-container src-hero__grid">
          <div>
            <h1 id="home-hero-heading">{content('home.home-hero.2')}</h1>
            <p className="src-lead">{content('home.home-hero.3')}</p>
            <div className="src-actions">
              <a
                className="src-btn src-btn--primary"
                href={content('home.home-hero.5')}
                onClick={(e) => onNavigate(e, content('home.home-hero.5'))}
              >
                {content('home.home-hero.4')}
              </a>
              <a
                className="src-link"
                href={content('home.home-hero.7')}
                onClick={(e) => onNavigate(e, content('home.home-hero.7'))}
              >
                {content('home.home-hero.6')}
              </a>
            </div>
          </div>

          <PhotoPlaceholder
            photo={content('home.home-hero.8')}
            token="[HERO_PHOTO]"
            title={content('home.home-hero.11')}
            description={content('home.home-hero.9')}
            caption={content('home.home-hero.10')}
            variant="wide"
            aspect="16:10"
          />
        </div>
      </section>

      {/* 2. Locked heartfelt intro — directly on the page background, narrow ~65ch column, no box */}
      <section className="src-band src-band--cream src-band--ruled" aria-labelledby="home-intro-heading">
        <div className="src-container src-measure" data-reveal="">
          <h2 id="home-intro-heading" className="src-sr-only">
            {content('home.home-intro.2')}
          </h2>
          <div className="src-prose src-intro-prose">
            <p>{content('home.home-intro.3')}</p>
            <p>{content('home.home-intro.4')}</p>
            <p>
              {content('home.home-intro.5')}
              <strong>{content('home.home-intro.7')}</strong>
              {content('home.home-intro.6')}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Impact in numbers — full-width navy band, populated strictly from approved /api/public/overview results */}
      <section className="src-band src-band--navy" aria-labelledby="home-metrics-heading">
        <div className="src-container" data-reveal="">
          <p className="src-eyebrow">{content('home.home-metrics.1')}</p>
          <h2 id="home-metrics-heading">{content('home.home-metrics.2')}</h2>
          <p className="src-lead">
            {metricsData.metrics.length > 0
              ? content('home.home-metrics.3')
              : content('home.home-metrics.4')}
          </p>

          {metricsData.metrics.length > 0 && (
            <div className="src-metrics-grid">
              {metricsData.metrics.map((metric) => (
                <article className="src-metric-card" key={metric.key}>
                  <MetricNumber
                    metricKey={metric.key}
                    value={metric.value}
                    suffix={metric.suffix}
                  />
                  <span className="src-metric-card__title">{metric.title}</span>
                  {metric.label && <span className="src-metric-card__label">{metric.label}</span>}
                </article>
              ))}
            </div>
          )}

          {metricsData.metrics.length > 0 && (
            <p className="src-metrics-source">
              {content('home.home-metrics.5')}
              {metricsData.asOf}
              {content('home.home-metrics.6')}
              {metricsData.source}
            </p>
          )}
        </div>
      </section>

      {/* 4. Three pillars, compact — one line each, small icon, approved key figure if published, link to About */}
      <section className="src-band src-band--cream" aria-labelledby="home-pillars-heading">
        <div className="src-container" data-reveal="">
          <h2 id="home-pillars-heading">{content('home.home-pillars.2')}</h2>

          <div className="src-pillars-compact">
            <div className="src-pillar-item">
              <div className="src-pillar-item__icon">
                <PillarIcon type="education" />
              </div>
              <h3>{content('home.home-pillars.4')}</h3>
              <p className="src-pillar-item__line">
                {educationMetric
                  ? `${formatMetricValue(educationMetric.value, educationMetric.suffix)} children in school — `
                  : ''}
                {content('home.home-pillars.5')}
              </p>
              <a
                className="src-link"
                href={content('home.home-pillars.8')}
                onClick={(e) => onNavigate(e, content('home.home-pillars.8'))}
              >
                {content('home.home-pillars.7')}
              </a>
            </div>

            <div className="src-pillar-item">
              <div className="src-pillar-item__icon">
                <PillarIcon type="water" />
              </div>
              <h3>{content('home.home-pillars.9')}</h3>
              <p className="src-pillar-item__line">
                {washMetric
                  ? `${formatMetricValue(washMetric.value, washMetric.suffix)} WASH stations — `
                  : ''}
                {content('home.home-pillars.10')}
              </p>
              <a
                className="src-link"
                href={content('home.home-pillars.13')}
                onClick={(e) => onNavigate(e, content('home.home-pillars.13'))}
              >
                {content('home.home-pillars.12')}
              </a>
            </div>

            <div className="src-pillar-item">
              <div className="src-pillar-item__icon">
                <PillarIcon type="jobs" />
              </div>
              <h3>{content('home.home-pillars.14')}</h3>
              <p className="src-pillar-item__line">
                {jobsMetric
                  ? `${formatMetricValue(jobsMetric.value, jobsMetric.suffix)} local employees — `
                  : ''}
                {content('home.home-pillars.15')}
              </p>
              <a
                className="src-link"
                href={content('home.home-pillars.18')}
                onClick={(e) => onNavigate(e, content('home.home-pillars.18'))}
              >
                {content('home.home-pillars.17')}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Admin preview optional published homepage posts */}
      {homepageUpdates}

      {/* 5. Impact map section — exact existing behavior */}
      <div className="src-band src-band--cream src-band--ruled">
        <div className="src-container">
          <ImpactMap />
        </div>
      </div>

      {/* 6. Soft closing invitation — full-width navy band */}
      <SoftCtaBand
        heading={content('home.closing-callout.1')}
        body={content('home.closing-callout.2')}
        buttonLabel={content('home.closing-callout.3')}
        href={content('home.closing-callout.4')}
        onNavigate={onNavigate}
      />
    </>
  );
}
