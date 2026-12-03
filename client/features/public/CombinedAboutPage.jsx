import React from 'react';
import { usePublicContent } from './PublicContent.jsx';
import { formatMetricValue, useHeadlineMetrics } from './metricsData.js';
import { ORG_SHORT_NAME } from '../../../server/lib/org-brand.js';
import { resolvePublicPhoto } from '../../../server/lib/photo-library.js';
import './combined-about.css';

function LibraryPhoto({ src, fallbackSrc, alt, focal = 'center 50%', className = '' }) {
  const photo = resolvePublicPhoto(src, fallbackSrc);
  const effectiveFocal = focal || photo.defaultFocal || 'center 50%';
  const style = { objectPosition: effectiveFocal };
  const webpSrcSet = photo.src800 ? `${photo.src800} 800w, ${photo.src} ${photo.width}w` : undefined;
  const jpgSrcSet = photo.jpg800 && photo.jpg ? `${photo.jpg800} 800w, ${photo.jpg} ${photo.width}w` : undefined;

  if (webpSrcSet || jpgSrcSet) {
    return (
      <picture className="srca-about__picture">
        {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes="(max-width: 768px) 92vw, 44vw" />}
        {jpgSrcSet && <source type="image/jpeg" srcSet={jpgSrcSet} sizes="(max-width: 768px) 92vw, 44vw" />}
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
        />
      </picture>
    );
  }

  return (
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
    />
  );
}

export function CombinedAboutPage({ onNavigate, stories, updatesSection = null }) {
  const content = usePublicContent();
  const metrics = useHeadlineMetrics();
  const link = (event, href) => onNavigate(event, href);
  const titleCardLink = content('about.title-card.link-destination');
  const context = [
    { value: content('about.context.context_stats-1-value'), label: 'people across the Solomon Islands' },
    { value: '~1,000', label: 'islands across the archipelago' },
    { value: '~75%', label: 'of the population lives in rural areas' },
  ];

  const peoplePhoto = content('about.founders.photo-library') || content('about.founders.3');
  const contextPhoto = content('about.context.photo-library');
  const educationPhoto = content('work.education.photo-library') || content('work.education.15');
  const waterPhoto = content('work.water.photo-library') || content('work.water.13');
  const jobsPhoto = content('work.jobs.photo-library') || content('work.jobs.9');

  return (
    <div className="srca-about">
      <section className="srca-about__hero" aria-labelledby="about-heading">
        <img
          src={content('about.title-card.approved-photo') || content('about.title-card.photo')}
          alt={content('about.title-card.photo-description')}
          loading="eager"
          decoding="async"
        />
        <div className="srca-about__hero-content">
          <p className="srca-about__eyebrow">{content('about.title-card.label')}</p>
          <h1 id="about-heading">{content('about.title-card.heading')}</h1>
          <p>{content('about.title-card.intro')}</p>
          <a href={titleCardLink} onClick={(event) => link(event, titleCardLink)}>
            {content('about.title-card.link-text')} <span aria-hidden="true">↓</span>
          </a>
        </div>
      </section>

      <section id="sr-story" className="srca-about__section" aria-labelledby="story-heading">
        <div className="srca-about__inner">
          <p className="srca-about__eyebrow">Who we are</p>
          <h2 id="story-heading">{content('about.about.2')}</h2>
          <p>{content('about.about.3')}</p>
          <blockquote>“{content('shared.identity.mission')}”</blockquote>
        </div>
      </section>

      <section id="sr-people" className="srca-about__section srca-about__people" aria-labelledby="founders-heading">
        <div className="srca-about__inner srca-about__split">
          <div>
            <p className="srca-about__eyebrow">Our people</p>
            <h2 id="founders-heading">{content('about.founders.2')}</h2>
            {content('about.founders.8').trim() && <h3>{content('about.founders.8')}</h3>}
            <p>{content('about.founders.9')}</p>
            {content('about.founders.10').trim() && <p>{content('about.founders.10')}</p>}
            {content('about.founders.board').trim() && (
              <div>
                <h3>Board and leadership</h3>
                <p>{content('about.founders.board')}</p>
              </div>
            )}
            <p>{content('about.transparency.8')}</p>
          </div>
          <div>
            <LibraryPhoto
              src={peoplePhoto}
              fallbackSrc="/assets/banners/wash-tank-884.webp"
              alt={content('about.founders.4')}
              focal={content('about.founders.focal') || 'center 45%'}
              className="srca-about__photo"
            />
            {content('about.founders.5').trim() && <p className="srca-about__note">{content('about.founders.5')}</p>}
          </div>
        </div>
      </section>

      <section id="sr-islands" className="srca-about__section srca-about__context" aria-labelledby="context-heading">
        <div className="srca-about__inner">
          <div className="srca-about__split">
            <div>
              <p className="srca-about__eyebrow">The place we call home</p>
              <h2 id="context-heading">{content('about.context.2')}</h2>
              <p>{content('about.context.3')}</p>
            </div>
            <div>
              <LibraryPhoto
                src={contextPhoto}
                fallbackSrc="/assets/about/islands.webp"
                alt="Homes and a wooden jetty along a green Solomon Islands shoreline"
                focal={content('about.context.focal') || 'center 50%'}
                className="srca-about__photo"
              />
            </div>
          </div>
          <div className="srca-about__stats">
            {context.map(({ value, label }) => (
              <div key={label}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <p className="srca-about__note">
            Country context from the November 2026 client presentation; underlying sources include World Bank 2024.
            These are not {ORG_SHORT_NAME} impact totals.
          </p>
        </div>
      </section>

      {/* A2 & A3: Cut straight from "What our team does each week" into pillars 01-03 with no divider box or lines */}
      <section id="sr-work" className="srca-about__section srca-about__work" aria-labelledby="work-heading">
        <div className="srca-about__inner">
          <header className="srca-about__work-intro">
            <p className="srca-about__eyebrow">What we do</p>
            <h2 id="work-heading">{content('work.work.2')}</h2>
            <p>{content('work.work.3')}</p>
          </header>

          <article id="education" className="srca-about__chapter" aria-labelledby="education-heading">
            <div className="srca-about__split">
              <div>
                <LibraryPhoto
                  src={educationPhoto}
                  fallbackSrc="/assets/banners/businesses-cafe-844.webp"
                  alt={content('work.education.16')}
                  focal={content('work.education.focal') || 'center 45%'}
                  className="srca-about__photo"
                />
                {content('work.education.17').trim() && <p className="srca-about__note">{content('work.education.17')}</p>}
              </div>
              <div>
                <span className="srca-about__number">01</span>
                <h3 id="education-heading">{content('work.education.2')}</h3>
                <p>{content('work.education.3')}</p>
                {content('work.education.blurb').trim() && <p>{content('work.education.blurb')}</p>}
                <ul>
                  <li>School fees from Nursery through Form 7</li>
                  <li>Uniforms, books, and classroom supplies for families without household income</li>
                  <li>Ongoing mentoring for academic and spiritual growth</li>
                </ul>
                {content('work.education.19').trim() && content('work.education.20').trim() && (
                  <p>
                    <strong>{content('work.education.19')}:</strong> {content('work.education.20')}
                  </p>
                )}
                <a href={content('work.education.14')} onClick={(event) => link(event, content('work.education.14'))}>
                  Ask about education →
                </a>
              </div>
            </div>
          </article>

          <article id="water-shelter" className="srca-about__chapter" aria-labelledby="water-heading">
            <div className="srca-about__split">
              <div>
                <span className="srca-about__number">02</span>
                <h3 id="water-heading">{content('work.water.2')}</h3>
                <p>{content('work.water.3')}</p>
                {content('work.water.blurb').trim() && <p>{content('work.water.blurb')}</p>}
                {content('work.water.17').trim() && content('work.water.18').trim() && (
                  <p>
                    <strong>{content('work.water.17')}:</strong> {content('work.water.18')}
                  </p>
                )}
                <p>Local {ORG_SHORT_NAME} crews carry out the building and repairs, creating local work at the same time.</p>
                <a href={content('work.water.22')} onClick={(event) => link(event, content('work.water.22'))}>
                  Ask about water and shelter →
                </a>
              </div>
              <div>
                <LibraryPhoto
                  src={waterPhoto}
                  fallbackSrc="/assets/about/water.webp"
                  alt={content('work.water.14')}
                  focal={content('work.water.focal') || 'center 60%'}
                  className="srca-about__photo"
                />
                {content('work.water.15').trim() && <p className="srca-about__note">{content('work.water.15')}</p>}
              </div>
            </div>
            <div className="srca-about__pair">
              <figure>
                <LibraryPhoto
                  src="/assets/about/home-before.webp"
                  fallbackSrc="/assets/about/home-before.webp"
                  alt="Exterior of a timber house needing roof and wall repairs"
                  focal="center 50%"
                  className="srca-about__photo"
                />
                <figcaption>A home needing repairs</figcaption>
              </figure>
              <figure>
                <LibraryPhoto
                  src="/assets/about/home-after.webp"
                  fallbackSrc="/assets/about/home-after.webp"
                  alt="Exterior of a repaired home with blue wall panels"
                  focal="center 50%"
                  className="srca-about__photo"
                />
                <figcaption>A completed home repair</figcaption>
              </figure>
            </div>
          </article>

          <article id="jobs" className="srca-about__chapter" aria-labelledby="jobs-heading">
            <div className="srca-about__split">
              <div>
                <LibraryPhoto
                  src={jobsPhoto}
                  fallbackSrc="/assets/about/jobs.webp"
                  alt={content('work.jobs.10')}
                  focal={content('work.jobs.focal') || 'center 45%'}
                  className="srca-about__photo"
                />
                {content('work.jobs.11').trim() && <p className="srca-about__note">{content('work.jobs.11')}</p>}
                <p className="srca-about__note">
                  Photo: small business training. This image does not show a confirmed pilot workplace.
                </p>
              </div>
              <div>
                <span className="srca-about__number">03</span>
                <h3 id="jobs-heading">{content('work.jobs.2')}</h3>
                <p>{content('work.jobs.3')}</p>
                {content('work.jobs.blurb').trim() && <p>{content('work.jobs.blurb')}</p>}
                {content('work.jobs.13').trim() && content('work.jobs.14').trim() && (
                  <p>
                    <strong>{content('work.jobs.13')}:</strong> {content('work.jobs.14')}
                  </p>
                )}
                <p id="business-profiles" className="srca-about__businesses-link">
                  {ORG_SHORT_NAME} is starting pilot workplaces we own and run —{' '}
                  <a href="/businesses" onClick={(event) => link(event, '/businesses')}>
                    see where each business stands on Our businesses →
                  </a>
                </p>
                <a href={content('work.jobs.39')} onClick={(event) => link(event, content('work.jobs.39'))}>
                  Talk about jobs and partnerships →
                </a>
              </div>
            </div>
          </article>
        </div>
      </section>

      {updatesSection}
      {stories}

      <section id="sr-trust" className="srca-about__section" aria-labelledby="transparency-heading">
        <div className="srca-about__inner">
          <p className="srca-about__eyebrow">Results and accountability</p>
          <h2 id="transparency-heading">{content('about.transparency.2')}</h2>
          <p>{content('about.transparency.3')}</p>
          {metrics.metrics.length > 0 && (
            <>
              <div className="srca-about__results">
                {metrics.metrics.map((metric) => (
                  <div key={metric.key}>
                    <strong>{formatMetricValue(metric.value, metric.suffix)}</strong>
                    <span>{metric.title}</span>
                    {metric.label && <small>{metric.label}</small>}
                  </div>
                ))}
              </div>
              <p className="srca-about__note">As of {metrics.asOf} · Source: {metrics.source}</p>
            </>
          )}
          <div className="srca-about__account">
            <div>
              <h3>How we serve</h3>
              <p>{content('about.transparency.6')}</p>
            </div>
            <div>
              <h3>How we are accountable</h3>
              {content('about.transparency.legal-details').trim() && (
                <details>
                  <summary>Legal status and governance</summary>
                  <p>{content('about.transparency.legal-details')}</p>
                  {content('about.transparency.14').trim() && <p>{content('about.transparency.14')}</p>}
                </details>
              )}
              <details>
                <summary>Funding and partners</summary>
                <p>{content('about.transparency.10')}</p>
                {content('about.transparency.partners').trim() && <p>{content('about.transparency.partners')}</p>}
              </details>
              <details>
                <summary>Reports and verified results</summary>
                <p>Approved field entries supply live results and stories.</p>
                {content('about.transparency.13').trim() && <p>{content('about.transparency.13')}</p>}
                {content('about.transparency.15').trim() && <p>{content('about.transparency.15')}</p>}
              </details>
            </div>
          </div>
        </div>
      </section>

      <section id="sr-contact" className="srca-about__section srca-about__cta" aria-labelledby="contact-callout-heading">
        <div className="srca-about__inner">
          <p className="srca-about__eyebrow">Get involved</p>
          <h2 id="contact-callout-heading">{content('about.closing-callout.1')}</h2>
          <p>{content('about.closing-callout.2')}</p>
          <a href={content('about.closing-callout.4')} onClick={(event) => link(event, content('about.closing-callout.4'))}>
            {content('about.closing-callout.3')} →
          </a>
        </div>
      </section>
    </div>
  );
}
