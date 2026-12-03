import React, { useEffect, useState } from 'react';
import { PageCopy } from './PublicContent.jsx';
import './page-banner.css';

const APPROVED_PHOTO_CATALOG = {
  '/assets/about/islands.webp': {
    src: '/assets/about/islands.webp',
    width: 1000,
    height: 750,
    consentId: 'srca-client-approved',
    capNativeWidth: false,
  },
  '/assets/banners/businesses-cafe-844.webp': {
    src: '/assets/banners/businesses-cafe-844.jpg',
    srcSet: '/assets/banners/businesses-cafe-800.jpg 800w, /assets/banners/businesses-cafe-844.jpg 844w',
    webpSrcSet: '/assets/banners/businesses-cafe-800.webp 800w, /assets/banners/businesses-cafe-844.webp 844w',
    sizes: '(min-width: 845px) 844px, 100vw',
    width: 844,
    height: 1245,
    consentId: 'srca-client-approved',
    capNativeWidth: true,
  },
  '/assets/banners/wash-tank-884.webp': {
    src: '/assets/banners/wash-tank-884.jpg',
    srcSet: '/assets/banners/wash-tank-800.jpg 800w, /assets/banners/wash-tank-884.jpg 884w',
    webpSrcSet: '/assets/banners/wash-tank-800.webp 800w, /assets/banners/wash-tank-884.webp 884w',
    sizes: '(min-width: 885px) 884px, 100vw',
    width: 884,
    height: 1084,
    consentId: 'srca-client-approved',
    capNativeWidth: true,
  },
  '/assets/banners/block-crew-884.webp': {
    src: '/assets/banners/block-crew-884.jpg',
    srcSet: '/assets/banners/block-crew-800.jpg 800w, /assets/banners/block-crew-884.jpg 884w',
    webpSrcSet: '/assets/banners/block-crew-800.webp 800w, /assets/banners/block-crew-884.webp 884w',
    sizes: '(min-width: 885px) 884px, 100vw',
    width: 884,
    height: 1245,
    consentId: 'srca-client-approved',
    capNativeWidth: true,
  },
  '/assets/about/team.webp': {
    src: '/assets/about/team.webp',
    width: 1000,
    height: 750,
    consentId: 'srca-client-approved',
    capNativeWidth: false,
  },
  '/assets/about/water.webp': {
    src: '/assets/about/water.webp',
    width: 1000,
    height: 750,
    consentId: 'srca-client-approved',
    capNativeWidth: false,
  },
  '/assets/about/jobs.webp': {
    src: '/assets/about/jobs.webp',
    width: 1000,
    height: 750,
    consentId: 'srca-client-approved',
    capNativeWidth: false,
  },
};

const VALID_SCRIMS = new Set(['soft', 'standard', 'strong']);
const FOCAL_PATTERN = /^[a-z0-9%\s.-]{3,32}$/i;

/**
 * Resolve admin-editable banner fields safely against the approved media catalog.
 */
export function resolveBannerProps(content, pageKey, defaults = {}) {
  const uploadField = defaults.uploadField || pageKey + '.banner.upload';
  const uploadedImage = content(uploadField) || content(pageKey + '.banner.upload');
  const rawChoice = (content(`${pageKey}.banner.image`) || defaults.image || 'graphic:brand-watermark').trim();
  const rawAlt = (content(`${pageKey}.banner.alt`) || '').trim();
  const rawFocal = (content(`${pageKey}.banner.focal`) || defaults.focal || 'center 50%').trim();
  const rawScrim = (content(`${pageKey}.banner.scrim`) || defaults.scrim || 'standard').trim();

  const objectPosition = FOCAL_PATTERN.test(rawFocal) ? rawFocal : (defaults.focal || 'center 50%');
  const scrim = VALID_SCRIMS.has(rawScrim) ? rawScrim : (defaults.scrim || 'standard');
  if (uploadedImage) return { image: { src: uploadedImage, alt: rawAlt }, objectPosition, scrim, uploadField };

  if (rawChoice === 'graphic:solomon-archipelago' || rawChoice === 'graphic:brand-watermark') {
    return {
      image: null,
      graphic: rawChoice.slice('graphic:'.length),
      objectPosition,
      scrim,
      capNativeWidth: false,
      uploadField,
    };
  }

  const entry = APPROVED_PHOTO_CATALOG[rawChoice] || APPROVED_PHOTO_CATALOG[defaults.image];
  if (entry) {
    return {
      image: { ...entry, alt: rawAlt },
      graphic: 'brand-watermark',
      objectPosition,
      scrim,
      capNativeWidth: Boolean(entry.capNativeWidth),
      uploadField,
    };
  }

  return {
    image: null,
    graphic: 'brand-watermark',
    objectPosition,
    scrim,
    uploadField,
    capNativeWidth: false,
  };
}

/**
 * Quiet inline line-art graphic of the Solomon Islands archipelago in brand
 * blue and gold on deep navy, with the five-pointed star motif from the flag.
 * Derived from public-domain geographical archipelago coordinates (~3.5 KB).
 */
function SolomonArchipelagoGraphic() {
  return (
    <svg
      className="src-banner__graphic src-banner__graphic--archipelago"
      viewBox="0 0 1200 420"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="src-arch-glow" cx="76%" cy="46%" r="48%">
          <stop offset="0%" stopColor="#265B8A" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#12284C" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="420" fill="url(#src-arch-glow)" />

      {/* Subtle ocean latitude/longitude grid lines */}
      <g stroke="#7EB3E0" strokeOpacity="0.1" strokeWidth="1" fill="none">
        <line x1="420" y1="85" x2="1180" y2="85" strokeDasharray="3 8" />
        <line x1="420" y1="195" x2="1180" y2="195" strokeDasharray="3 8" />
        <line x1="420" y1="305" x2="1180" y2="305" strokeDasharray="3 8" />
        <line x1="620" y1="20" x2="620" y2="400" strokeDasharray="3 8" />
        <line x1="840" y1="20" x2="840" y2="400" strokeDasharray="3 8" />
        <line x1="1060" y1="20" x2="1060" y2="400" strokeDasharray="3 8" />
      </g>

      {/* Five-pointed star constellation motif (Solomon Islands five main island groups) */}
      <g fill="#E2A82E" fillOpacity="0.42">
        <polygon points="1030,44 1033,53 1043,53 1035,59 1038,68 1030,62 1022,68 1025,59 1017,53 1027,53" />
        <polygon points="1102,44 1105,53 1115,53 1107,59 1110,68 1102,62 1094,68 1097,59 1089,53 1099,53" />
        <polygon points="1066,76 1069,85 1079,85 1071,91 1074,100 1066,94 1058,100 1061,91 1053,85 1063,85" />
        <polygon points="1030,108 1033,117 1043,117 1035,123 1038,132 1030,126 1022,132 1025,123 1017,117 1027,117" />
        <polygon points="1102,108 1105,117 1115,117 1107,123 1110,132 1102,126 1094,132 1097,123 1089,117 1099,117" />
      </g>

      {/* Solomon Islands archipelago simplified line-art coastlines (NW -> SE chain) */}
      <g
        fill="#1E4668"
        fillOpacity="0.32"
        stroke="#E2A82E"
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* Shortland Islands */}
        <path d="M510 120 l16 -5 10 9 -9 10 -15 -4 z" />
        {/* Choiseul */}
        <path d="M555 104 l48 16 32 22 10 16 -14 8 -34 -14 -38 -24 -12 -15 z" />
        {/* Vella Lavella & Kolombangara (Western Province) */}
        <path d="M562 162 l18 6 8 18 -12 10 -16 -12 z" />
        <circle cx="603" cy="184" r="10" />
        {/* New Georgia & Vangunu / Marovo Lagoon */}
        <path d="M622 186 l34 10 24 20 8 15 -16 8 -28 -12 -26 -20 z" />
        {/* Santa Isabel */}
        <path d="M666 146 l54 22 46 28 14 14 -12 10 -38 -16 -50 -28 -24 -18 z" />
        {/* Russell Islands */}
        <path d="M748 240 l14 2 5 9 -12 6 -10 -7 z" />
        {/* Guadalcanal (Honiara on NW coast) */}
        <path d="M776 238 l46 4 44 18 18 18 -14 16 -44 4 -42 -16 -22 -24 z" />
        {/* Florida Islands (Nggela) */}
        <path d="M812 216 l24 4 8 9 -16 5 -20 -7 z" />
        {/* Malaita */}
        <path d="M846 176 l36 22 34 32 14 24 -12 10 -28 -22 -36 -34 -16 -20 z" />
        {/* Makira (San Cristobal) */}
        <path d="M926 286 l46 14 42 22 12 14 -16 8 -40 -14 -44 -20 -10 -14 z" />
        {/* Rennell & Bellona */}
        <path d="M838 338 l32 14 14 12 -10 8 -30 -12 -14 -12 z" />
        {/* Santa Cruz / Temotu (east, inset scale) */}
        <path d="M1076 284 l26 4 12 14 -14 12 -24 -8 -6 -14 z" />
      </g>

      {/* Subtle gold beacon marking Honiara on Guadalcanal */}
      <g aria-hidden="true">
        <circle cx="804" cy="244" r="8" fill="#E2A82E" fillOpacity="0.2" />
        <circle cx="804" cy="244" r="3.2" fill="#E2A82E" fillOpacity="0.88" />
      </g>
    </svg>
  );
}

/**
 * Intentional safe fallback graphic: very faint hibiscus-and-star watermark
 * on the deep navy-to-blue gradient banner.
 */
function BrandWatermarkGraphic() {
  return (
    <svg
      className="src-banner__graphic src-banner__graphic--watermark"
      viewBox="0 0 1200 400"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <g
        transform="translate(930 205)"
        fill="none"
        stroke="#F5F1E6"
        strokeOpacity="0.09"
        strokeWidth="2"
      >
        {/* Subtle five-petal island blossom outline */}
        <path d="M0 -18 C-28 -78 -82 -78 -72 -24 C-64 16 -22 18 0 0" />
        <path d="M0 -18 C28 -78 82 -78 72 -24 C64 16 22 18 0 0" />
        <path d="M14 -4 C76 -26 108 20 62 56 C24 84 2 46 0 0" />
        <path d="M-14 -4 C-76 -26 -108 20 -62 56 C-24 84 -2 46 0 0" />
        <path d="M0 12 C34 62 18 112 -26 98 C-62 86 -36 32 0 0" />
        <circle cx="0" cy="0" r="10" stroke="#E2A82E" strokeOpacity="0.2" />
      </g>
      {/* Quiet five-pointed star accent */}
      <g fill="#E2A82E" fillOpacity="0.16">
        <polygon points="1080,68 1084,79 1096,79 1086,86 1090,97 1080,90 1070,97 1074,86 1064,79 1076,79" />
        <polygon points="1034,96 1036.5,103 1044,103 1038,107 1040,114 1034,110 1028,114 1030,107 1024,103 1031.5,103" />
      </g>
    </svg>
  );
}

/**
 * Shared public page-header banner with WCAG AA scrim, navy base layer (no white
 * flash during View Transitions), photo or graphic backdrop, and automatic safe
 * fallback if an image fails to load.
 */
export function PageBanner({
  headingId,
  uploadField,
  copyFields,
  eyebrow = '',
  title,
  subtitle = '',
  meta = null,
  backLink = null,
  image = null,
  graphic = 'brand-watermark',
  objectPosition = 'center 50%',
  scrim = 'standard',
  compact = false,
  capNativeWidth = false,
}) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [image?.src]);

  const showImage = Boolean(image?.src && !imageFailed);

  const bannerClasses = [
    'src-banner',
    compact ? 'src-banner--compact' : '',
    `src-banner--scrim-${scrim}`,
    capNativeWidth && showImage ? 'src-banner--capped-photo' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={bannerClasses} aria-labelledby={headingId}>
      <div className="src-banner__backdrop" aria-hidden="true" data-preview-field={uploadField}>
        {showImage ? (
          <picture className="src-banner__picture">
            {image.webpSrcSet && (
              <source
                srcSet={image.webpSrcSet}
                sizes={image.sizes || '100vw'}
                type="image/webp"
              />
            )}
            <img
              src={image.src}
              srcSet={image.srcSet}
              sizes={image.sizes || '100vw'}
              alt={image.alt || ''}
              width={image.width || 1600}
              height={image.height || 900}
              style={{ objectPosition }}
              fetchPriority="high"
              decoding="async"
              data-consent-id={image.consentId ?? ''}
              onError={() => setImageFailed(true)}
            />
          </picture>
        ) : graphic === 'solomon-archipelago' ? (
          <SolomonArchipelagoGraphic />
        ) : (
          <BrandWatermarkGraphic />
        )}
      </div>

      <div className="src-banner__scrim" aria-hidden="true" data-preview-field={uploadField} />

      <div className="src-container src-banner__content">
        <div className="src-banner__copy">
          {backLink && <div className="src-banner__back">{backLink}</div>}
          {eyebrow && <p className="src-eyebrow" data-preview-field={copyFields?.eyebrow}>{eyebrow}</p>}
          <h1 id={headingId} data-preview-field={copyFields?.title}>{title}</h1>
          {subtitle && <p className="src-lead" data-preview-field={copyFields?.subtitle}>
            {copyFields?.subtitle ? <PageCopy fieldId={copyFields.subtitle} fallback={subtitle} /> : subtitle}
          </p>}
          {meta && <div className="src-banner__meta">{meta}</div>}
        </div>
      </div>
    </section>
  );
}
