import React, { useEffect, useState } from 'react';
import { PageCopy, usePublicContent } from './PublicContent.jsx';
import { PageBanner, resolveBannerProps } from './PageBanner.jsx';
import { PhotoPlaceholder, SoftCtaBand } from './PublicLayout.jsx';
import './businesses-university.css';

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const MONEY_FORMAT = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

const PROGRESS_STAGES = [
  { code: 'exploring', label: 'Exploring' },
  { code: 'planning', label: 'Planning' },
  { code: 'pilot_active', label: 'Pilot running' },
  { code: 'operating', label: 'Covering its own costs' },
];

function formatDate(isoDate) {
  if (!isoDate) return null;
  const parsed = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return DATE_FORMAT.format(parsed);
}

function statusBadgeClass(status) {
  if (status === 'exploring') return 'src-badge src-badge--explore';
  if (status === 'paused') return 'src-badge src-badge--closed';
  return 'src-badge';
}

export function BusinessesPage({ onNavigate, businessPosts }) {
  const content = usePublicContent();
  const [state, setState] = useState({ loading: true, error: false, businesses: [] });

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/businesses', { signal: controller.signal, cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Businesses unavailable');
        return response.json();
      })
      .then((result) => {
        if (!controller.signal.aborted) {
          setState({
            loading: false,
            error: false,
            businesses: Array.isArray(result.businesses) ? result.businesses : [],
          });
        }
      })
      .catch((caught) => {
        if (caught.name !== 'AbortError' && !controller.signal.aborted) {
          setState({ loading: false, error: true, businesses: [] });
        }
      });
    return () => controller.abort();
  }, []);

  const banner = resolveBannerProps(content, 'businesses', {
    image: '/assets/banners/businesses-cafe-844.webp',
    focal: 'center 60%',
    scrim: 'standard',
  });

  return (
    <>
      <PageBanner
        copyFields={{ eyebrow: 'businesses.businesses-intro.1', title: 'businesses.businesses-intro.2', subtitle: 'businesses.businesses-intro.3' }}
        headingId="businesses-heading"
        eyebrow={content('businesses.businesses-intro.1')}
        title={content('businesses.businesses-intro.2')}
        subtitle={content('businesses.businesses-intro.3')}
        {...banner}
      />

      <section className="src-band src-band--cream" aria-label="Business profiles">
        <div className="src-container">
          <p className="src-muted src-measure"><PageCopy fieldId="businesses.businesses-intro.4" /></p>

          {state.loading && (
            <p role="status" className="src-muted">
              Loading business profiles…
            </p>
          )}

          {state.error && (
            <p role="alert" className="src-muted">
              Business profiles are temporarily unavailable. Please try again shortly, or reach out on our contact page.
            </p>
          )}

          {!state.loading && !state.error && state.businesses.length === 0 && (
            <div className="src-detail-section src-measure">
              <p>There are no published business profiles yet.</p>
              <a
                className="src-link"
                href="/contact?type=business&from=businesses"
                onClick={(e) => onNavigate(e, '/contact?type=business&from=businesses')}
              >
                Get in contact about local jobs and pilots →
              </a>
            </div>
          )}

          {!state.loading && !state.error && state.businesses.length > 0 && (
            <div className="src-catalog-grid src-catalog-grid--three">
              {state.businesses.map((business) => {
                const startLabel = formatDate(business.startDate) || 'Start date to be announced';
                const employeeLabel =
                  business.employeesCount !== null && business.employeesAsOf
                    ? `${business.employeesCount} people employed (as of ${formatDate(business.employeesAsOf)})`
                    : 'Hiring plans in progress';
                return (
                  <article className="src-card src-catalog-card" key={business.slug}>
                    <div className="src-meta-row">
                      <span className={statusBadgeClass(business.status)}>{business.statusLabel}</span>
                    </div>
                    <h2>{business.name}</h2>
                    <p className="src-muted"><PageCopy fieldId={`businesses.profile.${business.slug}.summary`} fallback={business.summary} /></p>
                    <p className="src-small src-muted">
                      {startLabel} · {employeeLabel}
                    </p>
                    <div className="src-catalog-card__foot">
                      <a
                        className="src-link"
                        href={`/businesses/${business.slug}`}
                        onClick={(e) => onNavigate(e, `/businesses/${business.slug}`)}
                      >
                        View profile →
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {businessPosts}
      <SoftCtaBand
        eyebrow="Work with our team"
        heading="Connect with our Honiara team."
        body="Write to our team in Honiara if you have local business experience or want to learn how these pilots are progressing."
        buttonLabel="Get in contact"
        href="/contact?type=business&from=businesses"
        onNavigate={onNavigate}
      />
    </>
  );
}

export function BusinessDetailPage({ slug, onNavigate }) {
  const content = usePublicContent();
  const [state, setState] = useState({ loading: true, notFound: false, error: false, business: null });

  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, notFound: false, error: false, business: null });
    fetch(`/api/public/businesses/${encodeURIComponent(slug)}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((response) => {
        if (response.status === 404) {
          if (!controller.signal.aborted) {
            setState({ loading: false, notFound: true, error: false, business: null });
          }
          return null;
        }
        if (!response.ok) throw new Error('Business unavailable');
        return response.json();
      })
      .then((result) => {
        if (result && !controller.signal.aborted) {
          setState({ loading: false, notFound: false, error: false, business: result.business || null });
        }
      })
      .catch((caught) => {
        if (caught.name !== 'AbortError' && !controller.signal.aborted) {
          setState({ loading: false, notFound: false, error: true, business: null });
        }
      });
    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    if (state.business?.name) {
      document.title = `${state.business.name} — Our Businesses — Solomon Rise & Care Association`;
    }
  }, [state.business]);

  if (state.loading) {
    return (
      <section className="src-band src-band--cream">
        <div className="src-container src-measure">
          <p role="status" className="src-muted">Loading business profile…</p>
        </div>
      </section>
    );
  }

  if (state.notFound || state.error || !state.business) {
    return (
      <section className="src-band src-band--cream">
        <div className="src-container src-measure">
          <p className="src-eyebrow">Our businesses</p>
          <h1>{state.notFound ? 'Business profile not found' : 'Business profile unavailable'}</h1>
          <p className="src-lead">
            {state.notFound
              ? 'We could not find a published business profile at that address.'
              : 'We could not load this profile right now. Please try again in a moment.'}
          </p>
          <a
            className="src-link"
            href="/businesses"
            onClick={(e) => onNavigate(e, '/businesses')}
          >
            ← Back to Our Businesses
          </a>
        </div>
      </section>
    );
  }

  const business = state.business;
  const progress = business.selfSustainingProgress;
  const formattedStart = formatDate(business.startDate);
  const formattedEmpAsOf = formatDate(business.employeesAsOf);
  const currentStageIndex = PROGRESS_STAGES.findIndex((item) => item.code === progress.stageCode);

  const profilePhotoField = `businesses.profile.${business.slug}.photo`;
  const profilePhoto = content(profilePhotoField);
  const profilePhotoAlt = content(profilePhotoField + '-alt')?.trim() || business.photos[0]?.alt || business.name;
  const banner = resolveBannerProps(content, 'businesses', {
    uploadField: `businesses.profile.${business.slug}.banner-upload`,
    image: '/assets/banners/businesses-cafe-844.webp',
    focal: 'center 60%',
    scrim: 'strong',
  });

  return (
    <>
      <PageBanner
        headingId="business-detail-heading"
        copyFields={{ subtitle: `businesses.profile.${business.slug}.summary` }}
        eyebrow={business.pillar}
        title={business.name}
        subtitle={content(`businesses.profile.${business.slug}.summary`) || business.summary}
        backLink={
          <a
            className="src-link"
            href="/businesses"
            onClick={(e) => onNavigate(e, '/businesses')}
          >
            ← Back to Our Businesses
          </a>
        }
        {...banner}
        scrim="strong"
        compact
      />

      <section className="src-band src-band--cream" aria-label={`${business.name} profile details`}>
        <div className="src-container">
          <div className="src-pillar-split">
            <div>
              <div className="src-meta-row">
                <span className={statusBadgeClass(business.status)}>{business.statusLabel}</span>
                <span className="src-small src-muted">{business.pillar}</span>
              </div>

              {business.pendingClientConfirmation && (
                <p className="src-small src-muted">
                  Early pilot profile — start date, headcount, and location details will be updated once confirmed by our Honiara team.
                </p>
              )}

              <dl className="src-facts-dl">
                <div>
                  <dt>People employed</dt>
                  <dd>
                    {business.employeesCount !== null && formattedEmpAsOf ? (
                      <>
                        {business.employeesCount}
                        <small>As of {formattedEmpAsOf} · Source: Approved SR&amp;C reports</small>
                      </>
                    ) : (
                      'Hiring plans in progress'
                    )}
                  </dd>
                </div>

                <div>
                  <dt>Start date</dt>
                  <dd>{formattedStart || 'Start date to be announced'}</dd>
                </div>

                <div>
                  <dt>Location</dt>
                  <dd>{business.locationDescription}</dd>
                </div>
              </dl>

              <div className="src-detail-section">
                <h2>Progress toward self-sustaining</h2>
                {progress.stageCode === 'paused' ? (
                  <p>
                    <strong>Paused:</strong> {progress.stageDescription}
                  </p>
                ) : (
                  <ol className="src-stage-track" aria-label="Business stage progress">
                    {PROGRESS_STAGES.map((stage, index) => {
                      const isCurrent = index === currentStageIndex;
                      const isReached = currentStageIndex >= 0 && index < currentStageIndex;
                      const cls = isCurrent
                        ? 'src-stage-step src-stage-step--current'
                        : isReached
                          ? 'src-stage-step src-stage-step--reached'
                          : 'src-stage-step';
                      return (
                        <li
                          key={stage.code}
                          className={cls}
                          aria-current={isCurrent ? 'step' : undefined}
                        >
                          <span className="src-stage-step__num">Stage {index + 1}</span>
                          <span className="src-stage-step__label">{stage.label}</span>
                        </li>
                      );
                    })}
                  </ol>
                )}

                <p className="src-muted">{progress.stageDescription}</p>

                {progress.financials ? (
                  <p>
                    <strong>Monthly revenue vs. monthly costs:</strong>{' '}
                    SBD {MONEY_FORMAT.format(progress.financials.monthlyRevenueSbd)} revenue vs.{' '}
                    SBD {MONEY_FORMAT.format(progress.financials.monthlyCostsSbd)} costs{' '}
                    <span className="src-small src-muted">
                      (as of {formatDate(progress.financials.asOf)} · Source: {progress.financials.source})
                    </span>
                  </p>
                ) : (
                  <p className="src-small src-muted">
                    Numbers will appear here as the pilot reports them.
                  </p>
                )}
              </div>

              <div className="src-detail-section src-prose">
                <h2>How it fits “a job first, then a business”</h2>
                <p><PageCopy fieldId={`businesses.profile.${business.slug}.how-it-works`} fallback={business.howItWorks} /></p>
              </div>

              {business.updates.length > 0 && (
                <div className="src-detail-section">
                  <h2>Approved updates</h2>
                  <ul className="src-plain-list">
                    {business.updates.map((item, idx) => (
                      <li key={`${item.date}-${idx}`}>
                        <strong>{formatDate(item.date) || item.date}:</strong> {item.summary}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="src-actions">
                <a
                  className="src-btn src-btn--primary"
                  href={`/contact?type=business&from=business-${business.slug}`}
                  onClick={(e) => onNavigate(e, `/contact?type=business&from=business-${business.slug}`)}
                >
                  Get in contact
                </a>
              </div>
            </div>

            <div>
              {profilePhoto || business.photos.length > 0 ? (
                <>
                {profilePhoto && <figure className="src-figure">
                  <img className="src-photo-slot src-photo-replacement" src={profilePhoto} alt={profilePhotoAlt}
                    data-preview-field={profilePhotoField} loading="lazy" />
                </figure>}
                {(profilePhoto ? business.photos.slice(1) : business.photos).map((photo, index) => (
                  <figure className="src-figure" key={photo.url} data-consent-id={photo.consentId}>
                    <img
                      className="src-photo-slot src-photo-replacement"
                      data-preview-field={!profilePhoto && index === 0 ? profilePhotoField : undefined}
                      src={photo.url}
                      alt={photo.alt}
                      loading="lazy"
                    />
                    {photo.caption && <figcaption className="src-figcaption">{photo.caption}</figcaption>}
                  </figure>
                ))}
                </>
              ) : (
                <div data-preview-field={profilePhotoField}><PhotoPlaceholder
                  token={`[BUSINESS_PHOTO_${business.slug.toUpperCase().replace(/-/g, '_')}]`}
                  title={business.name}
                  description={`Approved workplace photo for ${business.name} once the pilot is active (consent record required)`}
                  caption="Photo pending confirmed pilot launch and recorded consent ID."
                  aspect="4:3"
                /></div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
