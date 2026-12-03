import { usePublicContent } from './PublicContent.jsx';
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

export function HomePage({ onNavigate }) {
  const content = usePublicContent();
  const metricsData = useHeadlineMetrics();
  const [posterFailed, setPosterFailed] = useState(false);
  const heroRef = useRef(null);
  const videoRef = useRef(null);

  const adminHeroPhoto = content("home.home-hero.8");
  const hasPosterConfig = Boolean(adminHeroPhoto || HERO_VIDEO.posterWebp || HERO_VIDEO.posterJpg);

  const heroVideo = useHeroVideo({
    heroRef,
    videoRef,
    config: HERO_VIDEO,
  });

  useEffect(() => {
    setPosterFailed(false);
  }, [adminHeroPhoto]);

  const videoClassName = [
    'src-hero__video',
    heroVideo.isReady ? 'is-ready' : '',
    heroVideo.isLoopFading ? 'is-loop-fading' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      {/* 1. Full-bleed Hero with progressive video backdrop & poster/navy fallback */}
      <section ref={heroRef} className="src-hero src-hero--backdrop" aria-labelledby="home-hero-heading">
        <div className="src-hero__media" aria-hidden="true">
          {hasPosterConfig && !posterFailed && (
            <picture className="src-hero__poster">
              {!adminHeroPhoto && HERO_VIDEO.posterWebp && (
                <source srcSet={HERO_VIDEO.posterWebp} type="image/webp" />
              )}
              <img
                src={adminHeroPhoto || HERO_VIDEO.posterJpg || HERO_VIDEO.posterWebp}
                alt=""
                width="1280"
                height="720"
                fetchPriority="high"
                decoding="async"
                onError={() => setPosterFailed(true)}
              />
            </picture>
          )}
          <video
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
          />
          {HERO_VIDEO.loopPoster && (
            <img
              className={`src-hero__loop-poster${heroVideo.isLoopFading ? ' is-active' : ''}`}
              src={HERO_VIDEO.loopPoster}
              alt=""
              width="1280"
              height="720"
              decoding="async"
            />
          )}
        </div>

        <div className="src-hero__scrim" aria-hidden="true" />

        <div className="src-container src-hero__content">
          <div className="src-hero__copy">
            <p className="src-eyebrow">{content("home.home-hero.1")}</p>
            <h1 id="home-hero-heading">{content("home.home-hero.2")}</h1>
            <p className="src-lead">{content("home.home-hero.3")}</p>
            <div className="src-actions">
              <a
                className="src-btn src-btn--light"
                href={content("home.home-hero.5")}
                onClick={(e) => onNavigate(e, content("home.home-hero.5"))}
              >{content("home.home-hero.4")}</a>
              <a
                className="src-link"
                href={content("home.home-hero.7")}
                onClick={(e) => onNavigate(e, content("home.home-hero.7"))}
              >{content("home.home-hero.6")}</a>
            </div>
          </div>
        </div>

        {heroVideo.showControl && (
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
          <WaveDivider fillBottom="#E6DFCC" />
        </div>
      </section>

      {/* 2. Heartfelt intro (exact approved copy — narrow ~65ch column, inline emphasis) */}
      <section className="src-band src-band--sand" aria-labelledby="home-intro-heading">
        <div className="src-container src-measure" data-reveal="">
          <p className="src-eyebrow">{content("home.home-intro.1")}</p>
          <h2 id="home-intro-heading" className="src-sr-only">{content("home.home-intro.2")}</h2>
          <div className="src-prose" style={{ maxWidth: '65ch' }}>
            <p>{content("home.home-intro.3")}</p>
            <p>{content("home.home-intro.4")}</p>
            <p>{content("home.home-intro.5")}<strong>{content("home.home-intro.7")}</strong>{content("home.home-intro.6")}</p>
          </div>

          <blockquote className="src-pullquote">
            &ldquo;{content("shared.identity.mission")}&rdquo;
            <cite className="src-pullquote__cite">{content("home.home-intro.8")}</cite>
          </blockquote>
        </div>
      </section>

      {/* 3. Impact in numbers, shown only when approved results are published. */}
      <section className="src-band src-band--navy" aria-labelledby="home-metrics-heading">
        <div className="src-container" data-reveal="">
          <p className="src-eyebrow">{content("home.home-metrics.1")}</p>
          <h2 id="home-metrics-heading">{content("home.home-metrics.2")}</h2>
          <p className="src-lead">
            {metricsData.metrics.length > 0
              ? content("home.home-metrics.3")
              : content("home.home-metrics.4")}
          </p>

          {metricsData.metrics.length > 0 && <div className="src-metrics-grid">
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
          </div>}

          {metricsData.metrics.length > 0 && <p className="src-metrics-source">{content("home.home-metrics.5")}{metricsData.asOf}{content("home.home-metrics.6")}{metricsData.source}
          </p>}
        </div>
      </section>

      {/* 4. Three pillars overview */}
      <section className="src-band src-band--cream" aria-labelledby="home-pillars-heading">
        <div className="src-container" data-reveal="">
          <p className="src-eyebrow">{content("home.home-pillars.1")}</p>
          <h2 id="home-pillars-heading">{content("home.home-pillars.2")}</h2>
          <p className="src-lead">{content("home.home-pillars.3")}</p>

          <div className="src-pillars-grid">
            <article className="src-card src-pillar-card">
              <div className="src-pillar-card__icon">
                <PillarIcon type="education" />
              </div>
              <h3>{content("home.home-pillars.4")}</h3>
              <p className="src-pillar-card__stat">{content("home.home-pillars.5")}</p>
              <p className="src-muted">{content("home.home-pillars.6")}</p>
              <div className="src-pillar-card__foot">
                <a
                  className="src-link"
                  href={content("home.home-pillars.8")}
                  onClick={(e) => onNavigate(e, content("home.home-pillars.8"))}
                >{content("home.home-pillars.7")}</a>
              </div>
            </article>

            <article className="src-card src-pillar-card">
              <div className="src-pillar-card__icon">
                <PillarIcon type="water" />
              </div>
              <h3>{content("home.home-pillars.9")}</h3>
              <p className="src-pillar-card__stat">{content("home.home-pillars.10")}</p>
              <p className="src-muted">{content("home.home-pillars.11")}</p>
              <div className="src-pillar-card__foot">
                <a
                  className="src-link"
                  href={content("home.home-pillars.13")}
                  onClick={(e) => onNavigate(e, content("home.home-pillars.13"))}
                >{content("home.home-pillars.12")}</a>
              </div>
            </article>

            <article className="src-card src-pillar-card">
              <div className="src-pillar-card__icon">
                <PillarIcon type="jobs" />
              </div>
              <h3>{content("home.home-pillars.14")}</h3>
              <p className="src-pillar-card__stat">{content("home.home-pillars.15")}</p>
              <p className="src-muted">{content("home.home-pillars.16")}</p>
              <div className="src-pillar-card__foot">
                <a
                  className="src-link"
                  href={content("home.home-pillars.18")}
                  onClick={(e) => onNavigate(e, content("home.home-pillars.18"))}
                >{content("home.home-pillars.17")}</a>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 5. Highlighted statement band: "A job first, then a business." */}
      <section className="src-band src-band--sand" aria-labelledby="job-first-heading">
        <div className="src-container" data-reveal="">
          <div className="src-model-card">
            <div>
              <p className="src-eyebrow">{content("home.job-first.1")}</p>
              <h2 id="job-first-heading">{content("home.job-first.2")}</h2>
              <p className="src-body">{content("home.job-first.3")}</p>
            </div>
            <div>
              <a
                className="src-btn src-btn--outline"
                href={content("home.job-first.5")}
                onClick={(e) => onNavigate(e, content("home.job-first.5"))}
              >{content("home.job-first.4")}</a>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Honest-about-who-we-serve strip */}
      <section className="src-band src-band--cream src-band--tight" aria-labelledby="who-we-serve-heading">
        <div className="src-container" data-reveal="">
          <div className="src-who-strip">
            <div>
              <p className="src-eyebrow">{content("home.who-we-serve.1")}</p>
              <h2 id="who-we-serve-heading">{content("home.who-we-serve.2")}</h2>
              <p className="src-muted">{content("home.who-we-serve.3")}</p>
            </div>
            <div>
              <a
                className="src-link"
                href={content("home.who-we-serve.5")}
                onClick={(e) => onNavigate(e, content("home.who-we-serve.5"))}
              >{content("home.who-we-serve.4")}</a>
            </div>
          </div>
        </div>
      </section>

      {/* 6b. Two plain-text teasers: Our Businesses and University Project Board (no boxes) */}
      <section className="src-band src-band--cream src-band--tight" aria-labelledby="home-teasers-heading">
        <div className="src-container" data-reveal="">
          <h2 id="home-teasers-heading" className="src-sr-only">
            Explore our businesses and university project board
          </h2>
          <div className="src-teasers-grid">
            <div className="src-teaser-item">
              <h3>{content("home.teasers.1")}</h3>
              <p>{content("home.teasers.2")}</p>
              <a
                className="src-link"
                href={content("home.teasers.4")}
                onClick={(e) => onNavigate(e, content("home.teasers.4"))}
              >{content("home.teasers.3")}</a>
            </div>
            <div className="src-teaser-item">
              <h3>{content("home.teasers.5")}</h3>
              <p>{content("home.teasers.6")}</p>
              <a
                className="src-link"
                href={content("home.teasers.8")}
                onClick={(e) => onNavigate(e, content("home.teasers.8"))}
              >{content("home.teasers.7")}</a>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Soft closing invitation */}
      <SoftCtaBand
        heading={content("home.closing-callout.1")}
        body={content("home.closing-callout.2")}
        buttonLabel={content("home.closing-callout.3")}
        href={content("home.closing-callout.4")}
        onNavigate={onNavigate}
      />
    </>
  );
}
