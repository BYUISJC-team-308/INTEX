import React from 'react';
import { PageCopy, usePublicContent } from './PublicContent.jsx';
import { PageBanner, resolveBannerProps } from './PageBanner.jsx';
import { isPreviewLink } from '../../../server/lib/website-value.js';

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function formatDocDate(isoDate) {
  if (!isoDate) return '';
  const parsed = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return String(isoDate);
  return DATE_FORMAT.format(parsed);
}

export function readAccountabilityDocuments(content) {
  const docs = [];
  for (const index of [1, 2, 3]) {
    const title = (content(`accountability.docs.${index}-title`) || '').trim();
    const date = (content(`accountability.docs.${index}-date`) || '').trim();
    const rawUrl = (content(`accountability.docs.${index}-url`) || '').trim();
    const url = rawUrl && isPreviewLink(rawUrl) ? rawUrl : '';
    if (title && url) {
      docs.push({ id: `doc-${index}`, index, title, date, url });
    }
  }
  return docs;
}

/**
 * Accountability stays completely hidden publicly (page, nav, footer) until staff
 * publish real financial summary text or at least one valid document record.
 */
export function hasAccountabilityContent(content) {
  const moneyBody = (content('accountability.money.body') || '').trim();
  const docs = readAccountabilityDocuments(content);
  return Boolean(moneyBody || docs.length > 0);
}

export function AccountabilityPage({ onNavigate }) {
  const content = usePublicContent();
  const moneyHeading = content('accountability.money.heading').trim() || 'Where funds go';
  const moneyBody = content('accountability.money.body').trim();
  const docs = readAccountabilityDocuments(content);
  const availabilityHeading = content('accountability.availability.heading').trim();
  const availabilityBody = content('accountability.availability.body').trim();
  const governanceSummary = content('accountability.availability.governance').trim();
  const banner = resolveBannerProps(content, 'accountability', {
    image: 'graphic:brand-watermark',
    focal: 'center 50%',
    scrim: 'soft',
  });

  return (
    <>
      <PageBanner
        copyFields={{ eyebrow: 'accountability.intro.eyebrow', title: 'accountability.intro.heading', subtitle: 'accountability.intro.subtitle' }}
        headingId="accountability-heading"
        eyebrow={content('accountability.intro.eyebrow')}
        title={content('accountability.intro.heading')}
        subtitle={content('accountability.intro.subtitle')}
        {...banner}
        compact
      />

      <section className="src-band src-band--cream" aria-label="Accountability details">
        <div className="src-container src-measure">
          {moneyBody && (
            <div className="src-prose">
              <h2 data-preview-field="accountability.money.heading">{moneyHeading}</h2>
              <p><PageCopy fieldId="accountability.money.body" /></p>
            </div>
          )}

          {docs.length > 0 && (
            <div className={moneyBody ? 'src-detail-section' : ''}>
              <h2><PageCopy fieldId="accountability.docs.heading" /></h2>
              <ul className="src-credits-list" style={{ listStyle: 'none', padding: 0 }}>
                {docs.map((doc) => (
                  <li className="src-credits-item" key={doc.id}>
                    <a
                      className="src-link"
                      data-preview-field={`accountability.docs.${doc.index}-title`}
                      href={doc.url}
                      target={doc.url.startsWith('https://') ? '_blank' : undefined}
                      rel={doc.url.startsWith('https://') ? 'noreferrer' : undefined}
                    >
                      {doc.title}
                    </a>
                    {doc.date && (
                      <p className="src-small src-muted" data-preview-field={`accountability.docs.${doc.index}-date`} style={{ margin: '0.25rem 0 0' }}>
                        Published {formatDocDate(doc.date)}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {governanceSummary && (
            <div className="src-detail-section src-prose">
              <h2><PageCopy fieldId="accountability.availability.governance-heading" /></h2>
              <p><PageCopy fieldId="accountability.availability.governance" /></p>
            </div>
          )}

          {availabilityBody && (
            <aside className="src-detail-section src-prose" aria-labelledby="accountability-availability-heading">
              <h2 id="accountability-availability-heading" data-preview-field="accountability.availability.heading">
                {availabilityHeading || 'Records not yet available'}
              </h2>
              <p><PageCopy fieldId="accountability.availability.body" /></p>
            </aside>
          )}

          {!moneyBody && docs.length === 0 && (
            <p className="src-muted">
              This page is hidden from the public site until staff publish a financial summary or document in Website Content.
            </p>
          )}

          <p style={{ marginTop: 'var(--space-4)' }}>
            <a className="src-link" href="/about#sr-trust" onClick={(e) => onNavigate(e, '/about#sr-trust')}>
              <PageCopy fieldId="accountability.availability.about-link" />
            </a>
          </p>
        </div>
      </section>
    </>
  );
}
