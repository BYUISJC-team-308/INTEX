import React, { useEffect, useState } from 'react';
import { PageCopy, usePublicContent } from './PublicContent.jsx';
import { aboutPhotoFields, publicContent } from './publicContent.js';
import { formatMetricValue, useHeadlineMetrics } from './metricsData.js';
import './combined-about.css';

const photo = (name) => `/assets/about/${name}.webp`;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function VerifiedActivity({ activities }) {
  if (!activities?.length) return null;
  return <div className="srca-activity"><h3>Recent verified activity</h3><ul>{activities.map(({ summary, date }, index) =>
    <li key={`${date}-${index}`}>{summary} {date && <time dateTime={date}>{dateFormat.format(new Date(`${date}T00:00:00Z`))}</time>}</li>)}</ul></div>;
}

function PagePhoto({ name, alt, className = '' }) {
  const content = usePublicContent();
  const field = aboutPhotoFields[name];
  return (
    <img
      className={className}
      src={field && content(field) || photo(name)}
      alt={alt}
      loading="lazy"
      decoding="async"
      data-consent-id="srca-client-approved"
      data-preview-field={field}
    />
  );
}

export function CombinedAboutPage({ onNavigate, stories }) {
  const content = usePublicContent();
  const metrics = useHeadlineMetrics();
  const [pillars, setPillars] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/pillars', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { if (!controller.signal.aborted && result?.pillars) setPillars(result.pillars); })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const link = (event, href) => onNavigate(event, href);
  const titleCardLink = content('about.title-card.link-destination');
  const defaultTitlePhoto = publicContent.about['about-title-card'].find(({ id }) => id === 'about.title-card.photo').value;
  const titlePhoto = content('about.title-card.photo');
  const universityLink = content('about.university-projects.link');
  const context = [
    { value: content('about.context.context_stats-1-value'), label: 'people across the Solomon Islands' },
    { value: '~1,000', label: 'islands across the archipelago' },
    { value: '~75%', label: 'of the population lives in rural areas' },
  ];
  return <div className="srca-about">
    <section className="srca-about__hero" aria-labelledby="about-heading">
      <img data-preview-field="about.title-card.photo"
        src={titlePhoto !== defaultTitlePhoto ? titlePhoto : content('about.title-card.approved-photo') || defaultTitlePhoto}
        alt={content('about.title-card.photo-description')}
        loading="eager" decoding="async" />
      <div className="srca-about__hero-content">
        <p className="srca-about__eyebrow"><PageCopy fieldId="about.title-card.label" /></p>
        <h1 id="about-heading"><PageCopy fieldId="about.title-card.heading" /></h1>
        <p><PageCopy fieldId="about.title-card.intro" /></p>
        <a href={titleCardLink} onClick={(event) => link(event, titleCardLink)}>
          <PageCopy fieldId="about.title-card.link-text" /> <span aria-hidden="true">↓</span>
        </a>
      </div>
    </section>
    <nav className="srca-about__menu" aria-label="On this page"><strong>On this page</strong>
      <a href="#sr-story">Who We Are</a><a href="#sr-work">What We Do</a>
      <a href="#sr-trust">Results &amp; Accountability</a><a href="#sr-contact">Get Involved</a>
    </nav>
    <section id="sr-story" className="srca-about__section" aria-labelledby="story-heading">
      <p className="srca-about__eyebrow">Who We Are</p><h2 id="story-heading"><PageCopy fieldId="about.about.2" /></h2>
      <p><PageCopy fieldId="about.about.3" /></p>
      <blockquote>“<PageCopy fieldId="shared.identity.mission" />”</blockquote>
    </section>
    <section id="sr-people" className="srca-about__section srca-about__people" aria-labelledby="founders-heading">
      <div className="srca-about__split"><div><p className="srca-about__eyebrow">Our people</p>
        <h2 id="founders-heading"><PageCopy fieldId="about.founders.2" /></h2>
        {content('about.founders.8').trim() && <h3><PageCopy fieldId="about.founders.8" /></h3>}
        <p><PageCopy fieldId="about.founders.9" /></p>
        {content('about.founders.10').trim() && <p><PageCopy fieldId="about.founders.10" /></p>}
        {content('about.founders.board').trim() && (
          <div>
            <h3>Board and leadership</h3>
            <p><PageCopy fieldId="about.founders.board" /></p>
          </div>
        )}
        <p><PageCopy fieldId="about.transparency.8" /></p>
      </div><div><PagePhoto name="founders" alt={content('about.founders.4')} />
        {content('about.founders.5').trim() && <p className="srca-about__note"><PageCopy fieldId="about.founders.5" /></p>}</div></div>
    </section>
    <section id="sr-islands" className="srca-about__section srca-about__context" aria-labelledby="context-heading">
      <div className="srca-about__split"><div><p className="srca-about__eyebrow">The place we call home</p>
        <h2 id="context-heading"><PageCopy fieldId="about.context.2" /></h2>
        <p><PageCopy fieldId="about.context.3" /></p>
      </div><PagePhoto name="islands" alt="Homes and a jetty along a green island shoreline" /></div>
      <div className="srca-about__stats">{context.map(({ value, label }) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
      <p className="srca-about__note">Country context from the November 2026 client presentation; underlying sources include World Bank 2024. These are not SRCA impact totals.</p>
    </section>
    <section id="sr-work" className="srca-about__section" aria-labelledby="work-heading">
      <p className="srca-about__eyebrow">What We Do</p><h2 id="work-heading"><PageCopy fieldId="work.work.2" /></h2>
      <p><PageCopy fieldId="work.work.3" /></p>
    </section>
    <section id="education" className="srca-about__section srca-about__chapter" aria-labelledby="education-heading">
      <div className="srca-about__split"><div><PagePhoto name="education" alt={content('work.education.16')} />
        {content('work.education.17').trim() && <p className="srca-about__note"><PageCopy fieldId="work.education.17" /></p>}</div>
        <div><span className="srca-about__number">01</span><h2 id="education-heading"><PageCopy fieldId="work.education.2" /></h2>
          <p><PageCopy fieldId="work.education.3" /></p><VerifiedActivity activities={pillars.education} />
          <ul><li>School fees from Nursery through Form 7</li><li>Uniforms, books, and classroom supplies for families without household income</li><li>Ongoing mentoring for academic and spiritual growth</li></ul>
          {content('work.education.19').trim() && content('work.education.20').trim() && (
            <div className="srca-activity"><h3><PageCopy fieldId="work.education.19" /></h3><p><PageCopy fieldId="work.education.20" /></p></div>
          )}
          <a href={content('work.education.14')} onClick={(event) => link(event, content('work.education.14'))}>Ask about education →</a>
        </div></div>
    </section>
    <section id="water-shelter" className="srca-about__section srca-about__chapter" aria-labelledby="water-heading">
      <div className="srca-about__split"><div><span className="srca-about__number">02</span>
        <h2 id="water-heading"><PageCopy fieldId="work.water.2" /></h2>
        <p><PageCopy fieldId="work.water.3" /></p>
        <VerifiedActivity activities={pillars['water-shelter']} />
        {content('work.water.17').trim() && content('work.water.18').trim() && (
          <div className="srca-activity"><h3><PageCopy fieldId="work.water.17" /></h3><p><PageCopy fieldId="work.water.18" /></p></div>
        )}
        <p>Local SR&amp;C crews carry out the building and repairs, creating local work at the same time.</p>
      </div><div><PagePhoto name="water" alt={content('work.water.14')} />
        {content('work.water.15').trim() && <p className="srca-about__note"><PageCopy fieldId="work.water.15" /></p>}</div></div>
      <div className="srca-about__pair"><figure><PagePhoto name="home-before" alt="Exterior of a home needing repairs" /><figcaption>A home needing repairs</figcaption></figure>
        <figure><PagePhoto name="home-after" alt="Repaired home with blue exterior panels" /><figcaption>A completed home repair</figcaption></figure></div>
      <a href={content('work.water.22')} onClick={(event) => link(event, content('work.water.22'))}>Ask about water and shelter →</a>
    </section>
    <section id="jobs" className="srca-about__section srca-about__chapter" aria-labelledby="jobs-heading">
      <div className="srca-about__split"><div><PagePhoto name="jobs" alt={content('work.jobs.10')} />
        {content('work.jobs.11').trim() && <p className="srca-about__note"><PageCopy fieldId="work.jobs.11" /></p>}</div>
        <div><span className="srca-about__number">03</span><h2 id="jobs-heading"><PageCopy fieldId="work.jobs.2" /></h2>
          <p><PageCopy fieldId="work.jobs.3" /></p>
          <VerifiedActivity activities={pillars.jobs} />
          {content('work.jobs.13').trim() && content('work.jobs.14').trim() && (
            <div className="srca-activity"><h3><PageCopy fieldId="work.jobs.13" /></h3><p><PageCopy fieldId="work.jobs.14" /></p></div>
          )}
          <p id="business-profiles" className="srca-about__businesses-link">
            SR&amp;C is starting pilot workplaces we own and run —{' '}
            <a href="/businesses" onClick={(event) => link(event, '/businesses')}>
              see where each business stands on Our businesses →
            </a>
          </p>
          <a href={content('work.jobs.39')} onClick={(event) => link(event, content('work.jobs.39'))}>Talk about jobs and partnerships →</a>
        </div></div><p className="srca-about__note">Photo: small business training. This image does not show a confirmed pilot workplace.</p>
    </section>
    <section id="sr-university" className="srca-about__section" aria-labelledby="university-projects-heading">
      <h2 id="university-projects-heading"><PageCopy fieldId="about.university-projects.heading" /></h2>
      <p><PageCopy fieldId="about.university-projects.intro" /></p>
      <a href={universityLink} onClick={(event) => link(event, universityLink)}><PageCopy fieldId="about.university-projects.link-text" /> →</a>
    </section>
    {stories}
    <section id="sr-trust" className="srca-about__section" aria-labelledby="transparency-heading">
      <p className="srca-about__eyebrow">Results &amp; Accountability</p><h2 id="transparency-heading"><PageCopy fieldId="about.transparency.2" /></h2>
      <p><PageCopy fieldId="about.transparency.3" /></p>
      {metrics.metrics.length > 0 && <><div className="srca-about__results">{metrics.metrics.map((metric) =>
        <div key={metric.key}><strong>{formatMetricValue(metric.value, metric.suffix)}</strong><span>{metric.title}</span><small>{metric.label}</small></div>)}</div>
        <p className="srca-about__note">As of {metrics.asOf} · Source: {metrics.source}</p></>}
      <div className="srca-about__account"><div><h3>How we serve</h3><p><PageCopy fieldId="about.transparency.6" /></p></div>
        <div><h3>How we are accountable</h3>
          {content('about.transparency.legal-details').trim() && (
            <details><summary>Legal status and governance</summary><p><PageCopy fieldId="about.transparency.legal-details" /></p>{content('about.transparency.14').trim() && <p><PageCopy fieldId="about.transparency.14" /></p>}</details>
          )}
          <details><summary>Funding and partners</summary><p><PageCopy fieldId="about.transparency.10" /></p>{content('about.transparency.partners').trim() && <p><PageCopy fieldId="about.transparency.partners" /></p>}</details>
          <details><summary>Reports and verified results</summary><p>Approved field entries supply live results and stories.</p>{content('about.transparency.13').trim() && <p><PageCopy fieldId="about.transparency.13" /></p>}{content('about.transparency.15').trim() && <p><PageCopy fieldId="about.transparency.15" /></p>}</details>
        </div></div>
    </section>
    <section id="sr-contact" className="srca-about__section srca-about__cta" aria-labelledby="contact-callout-heading">
      <p className="srca-about__eyebrow">Get Involved</p><h2 id="contact-callout-heading"><PageCopy fieldId="about.closing-callout.1" /></h2>
      <p><PageCopy fieldId="about.closing-callout.2" /></p>
      <a href={content('about.closing-callout.4')} onClick={(event) => link(event, content('about.closing-callout.4'))}><PageCopy fieldId="about.closing-callout.3" /> →</a>
    </section>
  </div>;
}
