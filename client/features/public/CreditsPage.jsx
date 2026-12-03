import React from 'react';
import { usePublicContent } from './PublicContent.jsx';
import { PageBanner, resolveBannerProps } from './PageBanner.jsx';
import { IMAGE_CREDITS } from './imageCredits.js';

export function CreditsPage({ onNavigate }) {
  const content = usePublicContent();
  const extraNote = content('credits.credits-intro.note').trim();
  const banner = resolveBannerProps(content, 'credits', {
    image: 'graphic:brand-watermark',
    focal: 'center 50%',
    scrim: 'soft',
  });

  return (
    <>
      <PageBanner
        copyFields={{ eyebrow: 'credits.credits-intro.eyebrow', title: 'credits.credits-intro.heading', subtitle: 'credits.credits-intro.subtitle' }}
        headingId="credits-heading"
        eyebrow={content('credits.credits-intro.eyebrow')}
        title={content('credits.credits-intro.heading')}
        subtitle={content('credits.credits-intro.subtitle')}
        {...banner}
        compact
      />

      <section className="src-band src-band--cream" aria-label="Image credits list">
        <div className="src-container">
          <div className="src-measure">
            <p className="src-muted">
              Most photographs on this site were supplied directly by Solomon Rise &amp; Care Association.
              Where external geographic references or graphics are used, their source and license are listed below.
            </p>
            {extraNote && <p className="src-muted">{extraNote}</p>}
          </div>

          <div className="src-credits-list">
            {IMAGE_CREDITS.map((entry) => (
              <article className="src-credits-item" key={entry.file}>
                <h2>{entry.title}</h2>
                <dl className="src-credits-dl">
                  <div>
                    <dt>Used on</dt>
                    <dd>{entry.page}</dd>
                  </div>
                  <div>
                    <dt>Photographer / creator</dt>
                    <dd>{entry.author}</dd>
                  </div>
                  <div>
                    <dt>Location</dt>
                    <dd>{entry.location}</dd>
                  </div>
                  <div>
                    <dt>License / permission</dt>
                    <dd>
                      {entry.licenseUrl ? (
                        <a href={entry.licenseUrl} target="_blank" rel="noreferrer">
                          {entry.license}
                        </a>
                      ) : (
                        entry.license
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Source</dt>
                    <dd>
                      {entry.sourceUrl ? (
                        <a href={entry.sourceUrl} target="_blank" rel="noreferrer">
                          {entry.source}
                        </a>
                      ) : (
                        entry.source
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Notes &amp; checked</dt>
                    <dd>
                      {entry.edits} (Checked {entry.dateChecked})
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>

          <p style={{ marginTop: 'var(--space-4)' }}>
            <a className="src-link" href="/" onClick={(e) => onNavigate(e, '/')}>
              ← Return home
            </a>
          </p>
        </div>
      </section>
    </>
  );
}
