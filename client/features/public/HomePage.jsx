import React, { useEffect, useRef, useState } from 'react';
import { FEATURES, SITE_META } from './config.js';
import { formatMetricValue, useHeadlineMetrics } from './metricsData.js';
import { PhotoPlaceholder, PillarIcon, SoftCtaBand, WaveDivider } from './PublicLayout.jsx';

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
  const metricsData = useHeadlineMetrics();

  return (
    <>
      {/* 1. Hero */}
      <section className="src-hero src-band--cream" aria-labelledby="home-hero-heading">
        <div className="src-container src-hero__grid">
          <div>
            <p className="src-eyebrow">Solomon Islands &middot; Established 2025</p>
            <h1 id="home-hero-heading">Opportunity, with dignity.</h1>
            <p className="src-lead">
              Solomon Rise &amp; Care Association is based in Honiara. Our local team works with
              families across the Solomon Islands on school fees, clean water, safe homes, and jobs.
            </p>
            <div className="src-actions">
              <a
                className="src-btn src-btn--primary"
                href="/about"
                onClick={(e) => onNavigate(e, '/about')}
              >
                Our story
              </a>
              <a
                className="src-link"
                href="/contact?from=home"
                onClick={(e) => onNavigate(e, '/contact?from=home')}
              >
                Get in contact &rarr;
              </a>
            </div>
          </div>

          <PhotoPlaceholder
            token="[HERO_PHOTO]"
            title="SR&amp;C local team and community builders"
            description="Candid, eye-level natural-light photograph of the Solomon Rise &amp; Care team working alongside local families in Honiara"
            caption="[HERO_PHOTO_CAPTION]: Replace with an approved SR&amp;C team or community-building photo from /assets/images/."
            variant="wide"
            aspect="16:10"
          />
        </div>

        <WaveDivider fillBottom="#E6DFCC" />
      </section>

      {/* 2. Heartfelt intro (exact approved copy — narrow ~65ch column, inline emphasis) */}
      <section className="src-band src-band--sand" aria-labelledby="home-intro-heading">
        <div className="src-container src-measure" data-reveal="">
          <p className="src-eyebrow">Who we are</p>
          <h2 id="home-intro-heading" className="src-sr-only">
            About Solomon Rise &amp; Care
          </h2>
          <div className="src-prose" style={{ maxWidth: '65ch' }}>
            <p>
              Solomon Rise &amp; Care began in Honiara in 2025. We&apos;re a young organization, and
              we&apos;re grateful for every family who&apos;s welcomed us in and taught us lessons
              along the way.
            </p>
            <p>
              The families here in the Solomon Islands work hard. But school fees can be more than
              those people can manage, many homes still don&apos;t have clean water, and there
              aren&apos;t enough jobs for all the young people who need one.
            </p>
            <p>
              We started with small business loans. Many of those businesses didn&apos;t last. We
              found that most people we lent to had never held a job, so we decided to try a new
              approach: <strong>a job first, then a business.</strong> We&apos;re doing our best to
              help build a better foundation for a place and people we love.
            </p>
          </div>

          <blockquote className="src-pullquote">
            &ldquo;{SITE_META.missionVerbatim}&rdquo;
            <cite className="src-pullquote__cite">
              Our mission &middot; Solomon Rise &amp; Care Association
            </cite>
          </blockquote>
        </div>
      </section>

      {/* 3. Impact in numbers (data-driven from /data/metrics.json) */}
      <section className="src-band src-band--navy" aria-labelledby="home-metrics-heading">
        <div className="src-container" data-reveal="">
          <p className="src-eyebrow">Impact in numbers</p>
          <h2 id="home-metrics-heading">Where our work stands today</h2>
          <p className="src-lead">
            These numbers come from our local program records in Honiara.
          </p>

          {/* DB-HOOK: Metrics bind by stable data-metric keys from /data/metrics.json now;
              swap METRICS_ENDPOINT in config.js to connect to approved PostgreSQL field entries. */}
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

          <p className="src-metrics-source">
            As of {metricsData.asOf} &middot; Source: {metricsData.source}
          </p>
        </div>
      </section>

      {/* 4. Three pillars overview */}
      <section className="src-band src-band--cream" aria-labelledby="home-pillars-heading">
        <div className="src-container" data-reveal="">
          <p className="src-eyebrow">Our work</p>
          <h2 id="home-pillars-heading">Where we focus</h2>
          <p className="src-lead">
            Practical work that helps families day to day.
          </p>

          <div className="src-pillars-grid">
            <article className="src-card src-pillar-card">
              <div className="src-pillar-card__icon">
                <PillarIcon type="education" />
              </div>
              <h3>Education</h3>
              <p className="src-pillar-card__stat" data-metric="children_in_school">
                977 children &amp; youth
              </p>
              <p className="src-muted">
                School fees from Nursery through Form 7, along with uniforms, books, classroom
                supplies, and mentoring.
              </p>
              <div className="src-pillar-card__foot">
                <a
                  className="src-link"
                  href="/our-work#education"
                  onClick={(e) => onNavigate(e, '/our-work#education')}
                >
                  Learn more about Education &rarr;
                </a>
              </div>
            </article>

            <article className="src-card src-pillar-card">
              <div className="src-pillar-card__icon">
                <PillarIcon type="water" />
              </div>
              <h3>Clean water &amp; shelter</h3>
              <p className="src-pillar-card__stat" data-metric="wash_stations">
                105 WASH stations &middot; 450+ people
              </p>
              <p className="src-muted">
                Home water tanks, toilets, showers, and sinks, along with cyclone-safe home repairs
                and food support for 65 widows and single mothers.
              </p>
              <div className="src-pillar-card__foot">
                <a
                  className="src-link"
                  href="/our-work#water-shelter"
                  onClick={(e) => onNavigate(e, '/our-work#water-shelter')}
                >
                  Learn more about Water &amp; Shelter &rarr;
                </a>
              </div>
            </article>

            <article className="src-card src-pillar-card">
              <div className="src-pillar-card__icon">
                <PillarIcon type="jobs" />
              </div>
              <h3>Job creation</h3>
              <p className="src-pillar-card__stat" data-metric="local_employees">
                110 local employees
              </p>
              <p className="src-muted">
                Local jobs on our own crews and two six-month pilot businesses we own and run.
              </p>
              <div className="src-pillar-card__foot">
                <a
                  className="src-link"
                  href="/our-work#jobs"
                  onClick={(e) => onNavigate(e, '/our-work#jobs')}
                >
                  Learn more about Job Creation &rarr;
                </a>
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
              <p className="src-eyebrow">What we learned</p>
              <h2 id="job-first-heading">A job first, then a business.</h2>
              <p className="src-body">
                We learned from our small business loans that most borrowers had never held a job
                before. Now we&apos;re starting two six-month pilot businesses that SR&amp;C owns and
                runs—a café and shave ice shop led by our women&apos;s team, and a farm raising
                chickens, pigs, and crops—so people can hold a steady job first before running a
                business of their own.
              </p>
            </div>
            <div>
              <a
                className="src-btn src-btn--outline"
                href="/our-work#jobs"
                onClick={(e) => onNavigate(e, '/our-work#jobs')}
              >
                See our pilots
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Honest-about-who-we-serve strip */}
      <section className="src-band src-band--cream src-band--tight" aria-labelledby="who-we-serve-heading">
        <div className="src-container" data-reveal="">
          <div className="src-who-strip">
            <div>
              <p className="src-eyebrow">Plainly stated</p>
              <h2 id="who-we-serve-heading">Who we serve and how needs are found</h2>
              <p className="src-muted">
                We serve members of The Church of Jesus Christ of Latter-day Saints in the Solomon
                Islands, and other neighbors in the community when Church leaders direct. Local
                Church leaders, Relief Society sisters, and ministering visits help us find the
                families who need support most.
              </p>
            </div>
            <div>
              <a
                className="src-link"
                href="/about"
                onClick={(e) => onNavigate(e, '/about')}
              >
                Read more on About &rarr;
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Soft closing invitation */}
      <SoftCtaBand
        heading="We’d love to hear from you."
        body="If you have questions about our work in Honiara, want to learn more, or think we could work together on something good, send a note to our team."
        buttonLabel="Get in contact"
        href="/contact?from=home"
        onNavigate={onNavigate}
      />
    </>
  );
}
