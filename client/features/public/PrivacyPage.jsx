import React from 'react';
import { PageCopy, usePublicContent } from './PublicContent.jsx';
import { PageBanner, resolveBannerProps } from './PageBanner.jsx';

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeZone: 'UTC' });

function formatPolicyDate(isoDate) {
  if (!isoDate) return '';
  const parsed = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return String(isoDate);
  return DATE_FORMAT.format(parsed);
}

export function PrivacyPage({ onNavigate }) {
  const content = usePublicContent();
  const updatedRaw = content('privacy.policy.updated').trim();
  const updatedDisplay = formatPolicyDate(updatedRaw);
  const contactEmail = content('privacy.policy.contact-email').trim();
  const banner = resolveBannerProps(content, 'privacy', {
    image: 'graphic:brand-watermark',
    focal: 'center 50%',
    scrim: 'soft',
  });

  return (
    <>
      <PageBanner
        copyFields={{ eyebrow: 'privacy.policy.eyebrow', title: 'privacy.policy.heading', subtitle: 'privacy.policy.subtitle' }}
        headingId="privacy-heading"
        eyebrow={content('privacy.policy.eyebrow')}
        title={content('privacy.policy.heading')}
        subtitle={content('privacy.policy.subtitle')}
        meta={updatedDisplay ? <span data-preview-field="privacy.policy.updated">Last updated: {updatedDisplay}</span> : null}
        {...banner}
        compact
      />

      <section className="src-band src-band--cream" aria-label="Privacy policy details">
        <div className="src-container src-measure">
          <div className="src-prose">
            <h2><PageCopy fieldId="privacy.policy.collect-heading" /></h2>
            <p><PageCopy fieldId="privacy.policy.collect" /></p>

            <h2><PageCopy fieldId="privacy.policy.why-heading" /></h2>
            <p><PageCopy fieldId="privacy.policy.why" /></p>

            <h2><PageCopy fieldId="privacy.policy.retention-heading" /></h2>
            <p><PageCopy fieldId="privacy.policy.retention" /></p>

            <h2><PageCopy fieldId="privacy.policy.cookies-heading" /></h2>
            <p><PageCopy fieldId="privacy.policy.cookies" /></p>

            <h2><PageCopy fieldId="privacy.policy.rights-heading" /></h2>
            <p>
              {contactEmail ? (
                <>
                  To ask what information we hold about you, request a correction, or ask us to delete your details,
                  email <a className="src-link" data-preview-field="privacy.policy.contact-email" href={`mailto:${contactEmail}`}>{contactEmail}</a> or{' '}
                  <a
                    className="src-link"
                    href="/contact?from=privacy"
                    onClick={(e) => onNavigate(e, '/contact?from=privacy')}
                  >
                    <PageCopy fieldId="privacy.policy.contact-link" />
                  </a>.
                </>
              ) : (
                <>
                  To ask what information we hold about you, request a correction, or ask us to delete your details,
                  please{' '}
                  <a
                    className="src-link"
                    href="/contact?from=privacy"
                    onClick={(e) => onNavigate(e, '/contact?from=privacy')}
                  >
                    <PageCopy fieldId="privacy.policy.contact-link" />
                  </a>.
                </>
              )}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
