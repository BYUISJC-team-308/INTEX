import { PageCopy, usePublicContent } from './PublicContent.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { FEATURES, HERO_VIDEO } from './config.js';
import { formatMetricValue, useHeadlineMetrics } from './metricsData.js';
import { PillarIcon, SoftCtaBand, WaveDivider } from './PublicLayout.jsx';
import { useHeroVideo } from './useHeroVideo.js';
import { ORG_SHORT_NAME } from '../../../server/lib/org-brand.js';
import { resolvePublicPhoto } from '../../../server/lib/photo-library.js';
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

function HomeResponsivePhoto({ src, alt, focal = 'center 50%', className = '', fieldId, sizes = '(max-width: 768px) 92vw, 44vw' }) {
  const photo = resolvePublicPhoto(src, '/assets/about/islands.webp');
  const style = { objectPosition: focal || photo.defaultFocal || 'center 50%' };
  const webpSrcSet = photo.src800 ? `${photo.src800} 800w, ${photo.src} ${photo.width}w` : undefined;
  const jpgSrcSet = photo.jpg800 && photo.jpg ? `${photo.jpg800} 800w, ${photo.jpg} ${photo.width}w` : undefined;

  return (
    <picture className="src-home-picture">
      {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />}
      {jpgSrcSet && <source type="image/jpeg" srcSet={jpgSrcSet} sizes={sizes} />}
      <img
        className={className}
        src={photo.src}
        alt={alt || photo.defaultAlt}
        width={photo.width}
        height={photo.height}
        style={style}
        loading="lazy"
        decoding="async"
        data-consent-id={photo.id}
        data-preview-field={fieldId}
      />
    </picture>
  );
}

export function HomePage({ onNavigate, impactMap = null }) {
  const content = usePublicContent();
  const metricsData = useHeadlineMetrics();
  const [posterFailed, setPosterFailed] = useState(false);
  const heroRef = useRef(null);
  const videoRef = useRef(null);

  const adminHeroPhoto = content("home.home-hero.8");
  const configuredBackdrop = (adminHeroPhoto || content("home.home-hero.backdrop") || HERO_VIDEO.posterWebp || HERO_VIDEO.posterJpg || '').trim();
  const isGraphicBackdrop = configuredBackdrop.startsWith('graphic:');
  const resolvedHero = isGraphicBackdrop ? null : resolvePublicPhoto(configuredBackdrop, '/assets/about/team.webp');
  const heroPosterSrc = resolvedHero?.src || '';
  const heroPosterAlt = content("home.home-hero.9").trim() || resolvedHero?.defaultAlt || '';
  const heroFocal = content("home.home-hero.focal").trim() || resolvedHero?.defaultFocal || 'center 36%';
  const heroScrim = content("home.home-hero.scrim").trim() || 'standard';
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
  // admin-editable program baseline totals honestly labeled as program data.
  // If both are empty, hide the entire metrics section cleanly.
  const programAsOf = content("home.home-metrics.program-as-of").trim();
  const programSource = content("home.home-metrics.program-source").trim();
  const programBaselineMetrics = (programAsOf && programSource)
    ? [
        { key: 'wash_stations', title: 'WASH stations built', label: 'Water tank, toilet, shower, and sink at members’ homes', fieldId: 'home.home-metrics.wash-stations' },
        { key: 'children_supported', title: 'Children and youth in school', label: 'Nursery through Form 7 school fees and supplies', fieldId: 'home.home-metrics.children-school' },
        { key: 'employees', title: 'Local employees', label: `Working on ${ORG_SHORT_NAME} crews and programs in Honiara`, fieldId: 'home.home-metrics.local-employees' },
        { key: 'food_support', title: 'Widows and single mothers', label: 'Receiving food support', fieldId: 'home.home-metrics.food-support' },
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

  const introPhotoSrc = content("home.home-intro.photo-upload") || content("home.home-intro.photo").trim();
  const introPhotoAlt = content("home.home-intro.photo-alt").trim();
  const introPhotoCaption = content("home.home-intro.photo-caption").trim();
  const introPhotoFocal = content("home.home-intro.photo-focal").trim() || 'center 50%';

  const wideBandSrc = content("home.home-band.photo-upload") || content("home.home-band.photo").trim();
  const wideBandAlt = content("home.home-band.alt").trim();
  const wideBandCaption = content("home.home-band.caption").trim();
  const wideBandFocal = content("home.home-band.focal").trim() || 'center 45%';

  const metricByKey = new Map(activeMetrics.map((metric) => [metric.key, metric]));
  const pillarRows = [
    {
      type: 'water',
      titleField: 'home.home-pillars.9',
      summaryField: 'home.home-pillars.10',
      href: content("home.home-pillars.13"),
      metric: metricByKey.get('wash_stations') || null,
      photoField: "home.home-pillars.water-photo-upload",
      photoSrc: content("home.home-pillars.water-photo-upload") || content("home.home-pillars.water-photo").trim(),
      photoAlt: content("home.home-pillars.water-photo-alt").trim(),
      photoFocal: content("home.home-pillars.water-photo-focal").trim() || 'center 45%',
    },
    {
      type: 'education',
      titleField: 'home.home-pillars.4',
      summaryField: 'home.home-pillars.5',
      href: content("home.home-pillars.8"),
      metric: metricByKey.get('children_supported') || null,
      photoField: "home.home-pillars.education-photo-upload",
      photoSrc: content("home.home-pillars.education-photo-upload") || content("home.home-pillars.education-photo").trim(),
      photoAlt: content("home.home-pillars.education-photo-alt").trim(),
      photoFocal: content("home.home-pillars.education-photo-focal").trim() || 'center 45%',
    },
    {
      type: 'jobs',
      titleField: 'home.home-pillars.14',
      summaryField: 'home.home-pillars.15',
      href: content("home.home-pillars.18"),
      metric: metricByKey.get('employees') || null,
      photoField: "home.home-pillars.jobs-photo-upload",
      photoSrc: content("home.home-pillars.jobs-photo-upload") || content("home.home-pillars.jobs-photo").trim(),
      photoAlt: content("home.home-pillars.jobs-photo-alt").trim(),
      photoFocal: content("home.home-pillars.jobs-photo-focal").trim() || 'center 45%',
    },
  ];

  return (
    <>
      {/* 1. Full-bleed Hero with aspect-locked photo/video stage & copy card */}
      <section
        ref={heroRef}
        className={`src-hero src-hero--backdrop src-hero--scrim-${heroScrim}`}
        aria-labelledby="home-hero-heading"
      >
        {hasPosterConfig && !posterFailed && (
          <div className="src-hero__ambient" aria-hidden="true">
            <img
              src={heroPosterSrc}
              alt=""
              width={resolvedHero?.width || 1000}
              height={resolvedHero?.height || 750}
              style={{ objectPosition: heroFocal }}
              decoding="async"
            />
          </div>
        )}

        <div className="src-hero__stage">
          <div className="src-hero__media" aria-hidden="true" data-preview-field="home.home-hero.8">
            {hasPosterConfig && !posterFailed && (
              <picture className="src-hero__poster">
                <img
                  src={heroPosterSrc}
                  alt={heroPosterAlt}
                  width={resolvedHero?.width || 1000}
                  height={resolvedHero?.height || 750}
                  style={{ objectPosition: heroFocal }}
                  fetchPriority="high"
                  decoding="async"
                  data-consent-id={resolvedHero?.id || 'team-honiara'}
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

          <div className="src-hero__content">
            <div className="src-hero__copy src-hero__copy--card">
              {heroEyebrow && <p className="src-eyebrow" data-preview-field="home.home-hero.1">{heroEyebrow}</p>}
              <h1 id="home-hero-heading" data-preview-field="home.home-hero.2"><PageCopy fieldId="home.home-hero.2" /></h1>
              {content("home.home-hero.3").trim() && (
                <p className="src-lead" data-preview-field="home.home-hero.3"><PageCopy fieldId="home.home-hero.3" /></p>
              )}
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
        </div>

        <div className="src-hero__wave">
          <WaveDivider fillBottom="#F5F1E6" />
        </div>
      </section>

      {/* 2. Introduction and photo */}
      <section className="src-band src-band--cream" aria-labelledby="home-intro-heading">
        <div className={`src-container${introPhotoSrc ? ' src-home-intro-split' : ' src-measure'}`} data-reveal="">
          <div>
            <h2 id="home-intro-heading" className="src-sr-only"><PageCopy fieldId="home.home-intro.2" /></h2>
            <div className="src-prose src-home-intro"><PageCopy fieldId="home.home-intro.body" /></div>
          </div>
          {introPhotoSrc && (
            <figure className="src-home-intro-figure">
              <HomeResponsivePhoto
                fieldId="home.home-intro.photo-upload"
                src={introPhotoSrc}
                alt={introPhotoAlt}
                focal={introPhotoFocal}
                className="src-home-photo"
              />
              {introPhotoCaption && <figcaption className="src-figcaption"><PageCopy fieldId="home.home-intro.photo-caption" /></figcaption>}
            </figure>
          )}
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

            {activeMetricsAsOf && (
              <p className="src-metrics-source">
                <PageCopy fieldId="home.home-metrics.5" />
                <span data-preview-field={usingApprovedReports ? undefined : 'home.home-metrics.program-as-of'}
                  data-preview-readonly={usingApprovedReports ? '' : undefined}>{activeMetricsAsOf}</span>
              </p>
            )}
          </div>
        </section>
      )}

      {/* 4. Three compact pillar links with consistent swappable thumbnails */}
      <section className="src-band src-band--cream" aria-labelledby="home-pillars-heading">
        <div className="src-container" data-reveal="">
          <h2 id="home-pillars-heading"><PageCopy fieldId="home.home-pillars.2" /></h2>

          <ul className="src-pillars-compact">
            {pillarRows.map(({ type, titleField, summaryField, href, metric, photoField, photoSrc, photoAlt, photoFocal }) => (
              <li className="src-pillar-row" key={type}>
                <a
                  className="src-pillar-row__link"
                  href={href}
                  onClick={(e) => onNavigate(e, href)}
                >
                  {photoSrc && (
                    <span className="src-pillar-row__thumb">
                      <HomeResponsivePhoto
                        fieldId={photoField}
                        src={photoSrc}
                        alt={photoAlt}
                        focal={photoFocal}
                        className="src-pillar-row__img"
                        sizes="(max-width: 768px) 92vw, 30vw"
                      />
                    </span>
                  )}
                  <span className="src-pillar-row__content">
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
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Impact map (existing behavior intact, aligned to cleaned-up layout) */}
      {impactMap}

      {/* 6. Optional wide photo band before closing call-to-action */}
      {wideBandSrc && (
        <section className="src-band src-band--cream src-band--tight" data-preview-field="home.home-band.photo-upload" aria-label="Our local crews in Honiara">
          <div className="src-container" data-reveal="">
            <figure className="src-home-band-figure">
              <HomeResponsivePhoto
                fieldId="home.home-band.photo-upload"
                src={wideBandSrc}
                alt={wideBandAlt}
                focal={wideBandFocal}
                className="src-home-band-photo"
                sizes="(max-width: 768px) 94vw, 1120px"
              />
              {wideBandCaption && <figcaption className="src-figcaption"><PageCopy fieldId="home.home-band.caption" /></figcaption>}
            </figure>
          </div>
        </section>
      )}

      {/* 7. Single closing invitation to get in contact (no donation asks) */}
      <SoftCtaBand
        eyebrow="Get involved"
        heading={<PageCopy fieldId="home.closing-callout.1" />}
        body={<PageCopy fieldId="home.closing-callout.2" />}
        buttonLabel={<PageCopy fieldId="home.closing-callout.3" />}
        href={content("home.closing-callout.4")}
        onNavigate={onNavigate}
      />
    </>
  );
}
