import React, { useEffect, useState } from 'react';
import { usePublicContent } from './PublicContent.jsx';
import { UniversityProjects } from './UniversityProjects.jsx';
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
  return <img className={className} src={photo(name)} alt={alt} loading="lazy" decoding="async" />;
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
  const context = [
    { value: content('about.context.context_stats-1-value'), label: 'people across the Solomon Islands' },
    { value: '~1,000', label: 'islands across the archipelago' },
    { value: '~75%', label: 'of the population lives in rural areas' },
  ];
  return <div className="srca-about">
    <section className="srca-about__hero" aria-labelledby="about-heading">
      <img src={content('about.title-card.photo')} alt={content('about.title-card.photo-description')}
        loading="eager" decoding="async" />
      <div className="srca-about__hero-content">
        <p className="srca-about__eyebrow">{content('about.title-card.label')}</p>
        <h1 id="about-heading">{content('about.title-card.heading')}</h1>
        <p>{content('about.title-card.intro')}</p>
        <a href={titleCardLink} onClick={(event) => link(event, titleCardLink)}>
          {content('about.title-card.link-text')} <span aria-hidden="true">↓</span>
        </a>
      </div>
    </section>
    <nav className="srca-about__menu" aria-label="On this page"><strong>On this page</strong>
      <a href="#sr-story">Who We Are</a><a href="#sr-work">What We Do</a>
      <a href="#sr-trust">Results &amp; Accountability</a><a href="#sr-contact">Get Involved</a>
    </nav>
    <section id="sr-story" className="srca-about__section" aria-labelledby="story-heading">
      <p className="srca-about__eyebrow">Who We Are</p><h2 id="story-heading">{content('about.about.2')}</h2>
      <p>{content('about.about.3')}</p>
      <blockquote>“{content('shared.identity.mission')}”</blockquote>
    </section>
    <section id="sr-people" className="srca-about__section srca-about__people" aria-labelledby="founders-heading">
      <div className="srca-about__split"><div><p className="srca-about__eyebrow">Our people</p>
        <h2 id="founders-heading">{content('about.founders.2')}</h2>
        <p>{content('about.founders.9')}</p>
        <p>{content('about.transparency.8')}</p>
      </div><PagePhoto name="founders" alt="Corey and Janis with community members beside a water tank" /></div>
    </section>
    <section id="sr-islands" className="srca-about__section srca-about__context" aria-labelledby="context-heading">
      <div className="srca-about__split"><div><p className="srca-about__eyebrow">The place we call home</p>
        <h2 id="context-heading">{content('about.context.2')}</h2>
        <p>{content('about.context.3')}</p>
      </div><PagePhoto name="islands" alt="Homes and a jetty along a green island shoreline" /></div>
      <div className="srca-about__stats">{context.map(({ value, label }) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
      <p className="srca-about__note">Country context from the November 2026 client presentation; underlying sources include World Bank 2024. These are not SRCA impact totals.</p>
    </section>
    <section id="sr-work" className="srca-about__section" aria-labelledby="work-heading">
      <p className="srca-about__eyebrow">What We Do</p><h2 id="work-heading">{content('work.work.2')}</h2>
      <p>{content('work.work.3')}</p>
    </section>
    <section id="education" className="srca-about__section srca-about__chapter" aria-labelledby="education-heading">
      <div className="srca-about__split"><PagePhoto name="education" alt="Students and adults participating in a classroom activity" />
        <div><span className="srca-about__number">01</span><h2 id="education-heading">{content('work.education.2')}</h2>
          <p>{content('work.education.3')}</p><VerifiedActivity activities={pillars.education} />
          <ul><li>School fees from Nursery through Form 7</li><li>Uniforms, books, and supplies for families in need</li><li>Mentoring and encouragement</li></ul>
          <a href={content('work.education.14')} onClick={(event) => link(event, content('work.education.14'))}>Ask about education →</a>
        </div></div>
    </section>
    <section id="water-shelter" className="srca-about__section srca-about__chapter" aria-labelledby="water-heading">
      <div className="srca-about__split"><div><span className="srca-about__number">02</span>
        <h2 id="water-heading">{content('work.water.2')}</h2>
        <p>{content('work.water.3')}</p>
        <VerifiedActivity activities={pillars['water-shelter']} />
        <p>One practical improvement can change everyday life.</p>
      </div><PagePhoto name="water" alt="A large water tank installed beside a house" /></div>
      <div className="srca-about__pair"><figure><PagePhoto name="home-before" alt="Exterior of a home needing repairs" /><figcaption>A home needing repairs</figcaption></figure>
        <figure><PagePhoto name="home-after" alt="Repaired home with blue exterior panels" /><figcaption>A completed home repair</figcaption></figure></div>
      <a href={content('work.water.22')} onClick={(event) => link(event, content('work.water.22'))}>Ask about water and shelter →</a>
    </section>
    <section id="jobs" className="srca-about__section srca-about__chapter" aria-labelledby="jobs-heading">
      <div className="srca-about__split"><PagePhoto name="jobs" alt="Adults taking part in a small business class around a table" />
        <div><span className="srca-about__number">03</span><h2 id="jobs-heading">{content('work.jobs.2')}</h2>
          <p>{content('work.jobs.3')}</p>
          <VerifiedActivity activities={pillars.jobs} />
          <p>Local crews and proposed SRCA-owned business pilots put practical learning at the center.</p>
          <details id="business-profiles"><summary>Explore the proposed pilots</summary>
            <p>{content('work.jobs.28')}</p>
            {['cafe', 'farm', 'her'].map((business, index) => {
              const offsets = [29, 32, 35];
              const base = offsets[index];
              const employees = content(`work.business.${business}.employees`);
              const start = content(`work.business.${business}.start`);
              const progress = content(`work.business.${business}.progress`);
              return <div className="srca-about__business" key={business}>
                <h3>{content(`work.jobs.${base + 1}`)}</h3><p>{content(`work.jobs.${base + 2}`)}</p>
                <p>Status: {content(`work.jobs.${base}`)} · Employees: {employees || 'Awaiting confirmation'}
                  {' · '}Start: {start || 'Awaiting confirmation'}</p>
                <p>Progress toward self-sustaining: {progress || 'No verified update yet'}</p>
              </div>;
            })}
          </details>
          <a href={content('work.jobs.39')} onClick={(event) => link(event, content('work.jobs.39'))}>Talk about jobs and partnerships →</a>
        </div></div><p className="srca-about__note">Photo: small business training. This image does not show a confirmed pilot workplace.</p>
    </section>
    {stories}
    <section id="sr-trust" className="srca-about__section" aria-labelledby="transparency-heading">
      <p className="srca-about__eyebrow">Results &amp; Accountability</p><h2 id="transparency-heading">{content('about.transparency.2')}</h2>
      <p>{content('about.transparency.3')} {metrics.metrics.length ? 'Current published results appear below.' : 'The results band will appear when approved records are available.'}</p>
      {metrics.metrics.length > 0 && <><div className="srca-about__results">{metrics.metrics.map((metric) =>
        <div key={metric.key}><strong>{formatMetricValue(metric.value, metric.suffix)}</strong><span>{metric.title}</span><small>{metric.label}</small></div>)}</div>
        <p className="srca-about__note">As of {metrics.asOf} · Source: {metrics.source}</p></>}
      <div className="srca-about__account"><div><h3>How we serve</h3><p>{content('about.transparency.6')}</p></div>
        <div><h3>How we are accountable</h3>
          <details><summary>Legal status and governance</summary><p>The supplied company profile cites CT 134 of 2026 under the Charitable Trust Act. Registration documentation, board names, and roles need confirmation for publication.</p></details>
          <details><summary>Funding and partners</summary><p>{content('about.transparency.10')} Final partner descriptions and permissions remain to be confirmed.</p></details>
          <details><summary>Reports and verified results</summary><p>Approved field entries supply results and stories. Annual reports and governance documents will be linked when available.</p></details>
        </div></div>
    </section>
    <UniversityProjects />
    <section id="sr-contact" className="srca-about__section srca-about__cta" aria-labelledby="contact-callout-heading">
      <p className="srca-about__eyebrow">Get Involved</p><h2 id="contact-callout-heading">{content('about.closing-callout.1')}</h2>
      <p>{content('about.closing-callout.2')}</p>
      <a href={content('about.closing-callout.4')} onClick={(event) => link(event, content('about.closing-callout.4'))}>{content('about.closing-callout.3')} →</a>
    </section>
  </div>;
}
