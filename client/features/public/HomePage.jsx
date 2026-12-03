import { PageCopy, usePublicContent } from './PublicContent.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { FEATURES, HERO_VIDEO } from './config.js';
import { formatMetricValue, useHeadlineMetrics } from './metricsData.js';
import { PillarIcon, SoftCtaBand, WaveDivider } from './PublicLayout.jsx';
import { useHeroVideo } from './useHeroVideo.js';
import './hero-video.css';
import './businesses-university.css';

/**
 * Animated metric number that always renders the final baseline value immediately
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

export function HomePage({ onNavigate, stories = null, impactMap = null }) {
  const content = usePublicContent();
  const metricsData = useHeadlineMetrics();
  const [posterFailed, setPosterFailed] = useState(false);
  const heroRef = useRef(null);
  const videoRef = useRef(null);

  const adminHeroPhoto = content("home.home-hero.8");
  const configuredBackdrop = (content("home.home-hero.backdrop") || HERO_VIDEO.posterWebp || HERO_VIDEO.posterJpg || '').trim();
  const isGraphicBackdrop = configuredBackdrop.startsWith('graphic:');
  const heroPosterSrc = adminHeroPhoto || (isGraphicBackdrop ? '' : configuredBackdrop);
  const heroPosterAlt = content("home.home-hero.9").trim();
  const heroEyebrow = content("home.home-hero.1").trim();
  const hasPosterConfig = Boolean(heroPosterSrc);

  const heroVideo = useHeroVideo({
    heroRef,
    videoRef,
    config: HERO_VIDEO,
  });

  useEffect(() => {
    setPosterFailed(false);
  }, [heroPosterSrc]);

  const videoClassName = [
    'src-hero__video',
    heroVideo.isReady ? 'is-ready' : '',
    heroVideo.isLoopFading ? 'is-loop-fading' : '',
  ]
    .filter(Boolean)
    .join(' ');

  // Approved field-report totals take precedence when published; otherwise show
  // admin-editable SR&C program baseline totals honestly labeled as program data.
  // If both are empty, hide the entire metrics section cleanly.
  const programAsOf = content("home.home-metrics.program-as-of").trim();
  const programSource = content("home.home-metrics.program-source").trim();
  const programBaselineMetrics = (programAsOf && programSource)
    ? [
        { key: 'wash_stations', title: 'WASH stations built', label: 'Water tank, toilet, shower, and sink at members’ homes', fieldId: 'home.home-metrics.wash-stations' },
        { key: 'children_supported', title: 'Children and youth in school', label: 'Nursery through Form 7 school fees and supplies', fieldId: 'home.home-metrics.children-school' },
        { key: 'employees', title: 'Local employees', label: 'Working on SR&C crews and programs in Honiara', fieldId: 'home.home-metrics.local-employees' },
        { key: 'food_support', title: 'Widows and single mothers', label: 'Receiving regular food support', fieldId: 'home.home-metrics.food-support' },
        { key: 'microloans', title: 'Microloans made', label: 'Small business loans that led to our job-first model', fieldId: 'home.home-metrics.microloans' },
      ]
        .flatMap((item) => {
          const raw = content(item.fieldId).trim();
          if (!raw) return [];
          const match = /^(\d+)(\+?)$/.exec(raw);
          return {
            ...item,
            value: match ? Number(match[1]) : raw,
            suffix: match ? match[2] : '',
          };
        })
    : [];

  const usingApprovedReports = metricsData.metrics.length > 0;
  const activeMetrics = usingApprovedReports ? metricsData.metrics : programBaselineMetrics;
  const activeMetricsAsOf = usingApprovedReports ? metricsData.asOf : programAsOf;
  const activeMetricsSource = usingApprovedReports ? metricsData.source : programSource;

  const metricByKey = new Map(activeMetrics.map((metric) => [metric.key, metric]));
  const pillarRows = [
    {
      type: 'water',
      titleField: 'home.home-pillars.9',
      summaryField: 'home.home-pillars.10',
      href: content("home.home-pillars.13"),
      metric: metricByKey.get('wash_stations') || null,
    },
    {
      type: 'education',
      titleField: 'home.home-pillars.4',
      summaryField: 'home.home-pillars.5',
      href: content("home.home-pillars.8"),
      metric: metricByKey.get('children_supported') || null,
    },
    {
      type: 'jobs',
      titleField: 'home.home-pillars.14',
      summaryField: 'home.home-pillars.15',
      href: content("home.home-pillars.18"),
      metric: metricByKey.get('employees') || null,
    },
  ];

  return (
    <>
      {/* 1. Full-bleed Hero with progressive video backdrop & Solomon Islands poster/navy fallback */}
      <section ref={heroRef} className="src-hero src-hero--backdrop" aria-labelledby="home-hero-heading">
        <div className="src-hero__media" aria-hidden="true" data-preview-field="home.home-hero.8">
          {hasPosterConfig && !posterFailed && (
            <picture className="src-hero__poster">
              <img
                src={heroPosterSrc}
                alt={heroPosterAlt}
                width="1280"
                height="720"
                fetchPriority="high"
                decoding="async"
                data-consent-id="srca-client-approved"
                onError={() => setPosterFailed(true)}
              />
            </picture>
          )}
          {!adminHeroPhoto && <video
            ref={videoRef}
            className={videoClassName}
            muted
            playsInline
            loop
            preload="none"
            aria-hidden="true"
            tabIndex={-1}
            disablePictureInPicture
            disableRemotePlayback
          />}
        </div>

        <div className="src-hero__scrim" aria-hidden="true" data-preview-field="home.home-hero.8" />

        <div className="src-container src-hero__content">
          <div className="src-hero__copy">
            {heroEyebrow && <p className="src-eyebrow" data-preview-field="home.home-hero.1">{heroEyebrow}</p>}
            <h1 id="home-hero-heading" data-preview-field="home.home-hero.2"><PageCopy fieldId="home.home-hero.2" /></h1>
            <p className="src-lead" data-preview-field="home.home-hero.3"><PageCopy fieldId="home.home-hero.3" /></p>
            <div className="src-actions">
              <a
                className="src-btn src-btn--light"
                data-preview-field="home.home-hero.4"
                href={content("home.home-hero.5")}
                onClick={(e) => onNavigate(e, content("home.home-hero.5"))}
              ><PageCopy fieldId="home.home-hero.4" /></a>
              <a
                className="src-link"
                data-preview-field="home.home-hero.6"
                href={content("home.home-hero.7")}
                onClick={(e) => onNavigate(e, content("home.home-hero.7"))}
              ><PageCopy fieldId="home.home-hero.6" /></a>
            </div>
          </div>
        </div>

        {!adminHeroPhoto && heroVideo.showControl && (
          <button
            type="button"
            className="src-hero__control"
            onClick={heroVideo.togglePause}
            aria-label={heroVideo.isPaused ? 'Play background video' : 'Pause background video'}
            aria-pressed={heroVideo.isPaused}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              {heroVideo.isPaused ? (
                <path d="M4 2.75v10.5L13 8 4 2.75Z" />
              ) : (
                <path d="M3.5 2.75h3v10.5h-3V2.75Zm6 0h3v10.5h-3V2.75Z" />
              )}
            </svg>
            <span>{heroVideo.isPaused ? 'Play' : 'Pause'}</span>
          </button>
        )}

        <div className="src-hero__wave">
          <WaveDivider fillBottom="#F5F1E6" />
        </div>
      </section>

      {/* 2. Introduction */}
      <section className="src-band src-band--cream" aria-labelledby="home-intro-heading">
        <div className="src-container src-measure" data-reveal="">
          <h2 id="home-intro-heading" className="src-sr-only"><PageCopy fieldId="home.home-intro.2" /></h2>
          <div className="src-prose src-home-intro">
            <PageCopy fieldId="home.home-intro.body" />
          </div>
        </div>
      </section>

      {/* 3. Program & verified totals — hidden cleanly when neither approved reports nor baseline totals exist */}
      {activeMetrics.length > 0 && (
        <section className="src-band src-band--navy" aria-labelledby="home-metrics-heading">
          <div className="src-container" data-reveal="">
            <p className="src-eyebrow"><PageCopy fieldId="home.home-metrics.1" /></p>
            <h2 id="home-metrics-heading"><PageCopy fieldId="home.home-metrics.2" /></h2>
            <p className="src-lead"><PageCopy fieldId={usingApprovedReports ? 'home.home-metrics.3' : 'home.home-metrics.4'} /></p>

            <div className="src-metrics-grid">
              {activeMetrics.map((metric) => (
                <article className="src-metric-card" key={metric.key} data-preview-field={metric.fieldId}
                  data-preview-readonly={usingApprovedReports ? '' : undefined}>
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

            {activeMetricsAsOf && activeMetricsSource && (
              <p className="src-metrics-source">
                <PageCopy fieldId="home.home-metrics.5" />
                <span data-preview-field={usingApprovedReports ? undefined : 'home.home-metrics.program-as-of'}
                  data-preview-readonly={usingApprovedReports ? '' : undefined}>{activeMetricsAsOf}</span>
                <PageCopy fieldId="home.home-metrics.6" />
                <span data-preview-field={usingApprovedReports ? undefined : 'home.home-metrics.program-source'}
                  data-preview-readonly={usingApprovedReports ? '' : undefined}>{activeMetricsSource}</span>
              </p>
            )}
          </div>
        </section>
      )}

      {/* 4. Three compact pillar links (one line each, no cards, no repeated paragraphs) */}
      <section className="src-band src-band--cream" aria-labelledby="home-pillars-heading">
        <div className="src-container" data-reveal="">
          <h2 id="home-pillars-heading"><PageCopy fieldId="home.home-pillars.2" /></h2>

          <ul className="src-pillars-compact">
            {pillarRows.map(({ type, titleField, summaryField, href, metric }) => (
              <li className="src-pillar-row" key={type}>
                <a
                  className="src-pillar-row__link"
                  href={href}
                  onClick={(e) => onNavigate(e, href)}
                >
                  <span className="src-pillar-row__icon">
                    <PillarIcon type={type} />
                  </span>
                  <span className="src-pillar-row__body">
                    <span className="src-pillar-row__title"><PageCopy fieldId={titleField} /></span>
                    <span className="src-pillar-row__meta">
                      {metric ? `${formatMetricValue(metric.value, metric.suffix)} · ` : ''}
                      <PageCopy fieldId={summaryField} />
                    </span>
                  </span>
                  <span className="src-pillar-row__arrow" aria-hidden="true">→</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Impact map (existing behavior intact, aligned to cleaned-up layout) */}
      {impactMap}

      {/* 5b. Published stories when available (renders null when empty) */}
      {stories}

      {/* 6. Quiet single-line row linking to Our businesses and University projects */}
      <section className="src-band src-band--cream src-band--tight" aria-labelledby="home-teasers-heading">
        <div className="src-container" data-reveal="">
          <h2 id="home-teasers-heading" className="src-sr-only">
            Explore our businesses and university projects
          </h2>
          <nav className="src-quiet-links" aria-label="More ways to explore SR&C">
            <a
              className="src-link"
              href={content("home.teasers.4")}
              onClick={(e) => onNavigate(e, content("home.teasers.4"))}
            ><PageCopy fieldId="home.teasers.1" /> →</a>
            <span className="src-quiet-links__sep" aria-hidden="true">·</span>
            <a
              className="src-link"
              href={content("home.teasers.8")}
              onClick={(e) => onNavigate(e, content("home.teasers.8"))}
            ><PageCopy fieldId="home.teasers.5" /> →</a>
          </nav>
        </div>
      </section>

      {/* 7. Closing invitation */}
      <SoftCtaBand
        heading={<PageCopy fieldId="home.closing-callout.1" />}
        body={<PageCopy fieldId="home.closing-callout.2" />}
        buttonLabel={<PageCopy fieldId="home.closing-callout.3" />}
        href={content("home.closing-callout.4")}
        onNavigate={onNavigate}
      />
    </>
  );
}
