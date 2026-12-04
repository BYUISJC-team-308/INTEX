import { ORG_SHORT_NAME } from './org-brand.js';
import { PHOTO_BY_SRC, isPhotoPublishable } from './photo-library.js';

export const UPDATE_PILLARS = ['Clean water & shelter', 'Education', 'Job creation'];
export const UPDATE_STATUSES = ['draft', 'published', 'withdrawn'];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyUpdateTitle(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Strips raw HTML tags, scripts, embeds, and external markdown images so only
 * plain paragraphs, one subheading level (##), lists, bold, italic, and safe
 * internal/HTTPS links are stored or rendered.
 */
export function sanitizeUpdateBody(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/\0/g, '')
    // Remove script/style/iframe/object/embed tags and contents completely
    .replace(/<(script|style|iframe|object|embed|svg)[\s\S]*?<\/\1>/gi, '')
    // Remove markdown image embeds ![alt](url) to forbid external images inside body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    // Strip any remaining raw HTML tags
    .replace(/<[^>]+>/g, '')
    // Neutralize javascript:/data: links in markdown syntax
    .replace(/\[([^\]]+)\]\(\s*(?:javascript|data|vbscript):[^)]*\)/gi, '$1')
    .trim();
}

export function isSafeUpdateLink(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('\0') || /[\s"'<>]/.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\')) return true;
  if (trimmed.startsWith('https://')) return true;
  return false;
}

/**
 * Parses sanitized update body into structured blocks for safe React rendering
 * (zero dangerouslySetInnerHTML). Supports: paragraphs, ## subheadings, bullet
 * and numbered lists, **bold**, *italic*, and safe [label](url) links.
 */
export function parseUpdateBlocks(rawBody) {
  const clean = sanitizeUpdateBody(rawBody);
  if (!clean) return [];
  const lines = clean.split('\n');
  const blocks = [];
  let listBuffer = null;
  let paraBuffer = [];

  const flushPara = () => {
    if (paraBuffer.length) {
      blocks.push({ type: 'paragraph', text: paraBuffer.join(' ') });
      paraBuffer = [];
    }
  };
  const flushList = () => {
    if (listBuffer) {
      blocks.push(listBuffer);
      listBuffer = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushPara();
      flushList();
      continue;
    }
    const headingMatch = /^#{1,6}\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      flushPara();
      flushList();
      blocks.push({ type: 'subheading', text: headingMatch[1].trim() });
      continue;
    }
    const ulMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    if (ulMatch) {
      flushPara();
      if (!listBuffer || listBuffer.ordered) {
        flushList();
        listBuffer = { type: 'list', ordered: false, items: [] };
      }
      listBuffer.items.push(ulMatch[1].trim());
      continue;
    }
    const olMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (olMatch) {
      flushPara();
      if (!listBuffer || !listBuffer.ordered) {
        flushList();
        listBuffer = { type: 'list', ordered: true, items: [] };
      }
      listBuffer.items.push(olMatch[1].trim());
      continue;
    }
    flushList();
    paraBuffer.push(trimmed);
  }
  flushPara();
  flushList();
  return blocks;
}

export function tokenizeInlineFormatting(text) {
  const tokens = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ type: 'bold', value: raw.slice(2, -2) });
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push({ type: 'italic', value: raw.slice(1, -1) });
    } else {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(raw);
      if (linkMatch && isSafeUpdateLink(linkMatch[2])) {
        tokens.push({ type: 'link', label: linkMatch[1], href: linkMatch[2].trim() });
      } else {
        tokens.push({ type: 'text', value: linkMatch ? linkMatch[1] : raw });
      }
    }
    lastIndex = match.index + raw.length;
  }
  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return tokens;
}

export function buildAutoExcerpt(body, providedExcerpt = '') {
  const cleanExcerpt = sanitizeUpdateBody(providedExcerpt).replace(/\s+/g, ' ').trim();
  if (cleanExcerpt) return cleanExcerpt.slice(0, 320);
  const plain = sanitizeUpdateBody(body)
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= 200) return plain;
  const cut = plain.slice(0, 197);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 120 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

export function validateUpdateDraft(input) {
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  const body = sanitizeUpdateBody(input?.body);
  if (!title || title.length > 180) return { error: 'Enter an update title (up to 180 characters).' };
  if (!body || body.length > 12000) return { error: 'Enter the update body text.' };

  const slug = slugifyUpdateTitle(input?.slug || title);
  if (!slug || !SLUG_RE.test(slug) || slug.length < 2) {
    return { error: 'Provide a valid URL slug using lowercase letters, numbers, and hyphens.' };
  }

  const pillar = typeof input?.pillar === 'string' && input.pillar.trim() ? input.pillar.trim() : null;
  if (pillar && !UPDATE_PILLARS.includes(pillar)) {
    return { error: 'Choose a valid pillar or leave it blank.' };
  }

  const coverImageUrl = typeof input?.coverImageUrl === 'string' && input.coverImageUrl.trim()
    ? input.coverImageUrl.trim() : null;
  if (coverImageUrl && !PHOTO_BY_SRC.has(coverImageUrl)) {
    return { error: 'Choose a cover photo from the approved photo library.' };
  }
  const libraryPhoto = coverImageUrl ? PHOTO_BY_SRC.get(coverImageUrl) : null;
  const coverImageAlt = coverImageUrl
    ? (typeof input?.coverImageAlt === 'string' ? input.coverImageAlt.trim() : '')
    : null;
  const coverImageCaption = coverImageUrl && typeof input?.coverImageCaption === 'string' && input.coverImageCaption.trim()
    ? input.coverImageCaption.trim().slice(0, 300)
    : null;
  const coverImageFocal = typeof input?.coverImageFocal === 'string' && input.coverImageFocal.trim()
    ? input.coverImageFocal.trim().slice(0, 40)
    : (libraryPhoto?.defaultFocal || 'center 50%');

  const requestedConsent = typeof input?.coverImageConsentStatus === 'string' ? input.coverImageConsentStatus : null;
  const coverImageConsentStatus = !coverImageUrl
    ? 'not_required'
    : (requestedConsent && ['confirmed', 'pending', 'not_required', 'withdrawn'].includes(requestedConsent)
        ? requestedConsent
        : (libraryPhoto?.consentStatus || 'pending'));

  return {
    value: {
      title,
      slug,
      excerpt: buildAutoExcerpt(body, input?.excerpt || ''),
      body,
      pillar,
      coverImageUrl,
      coverImageAlt,
      coverImageCaption,
      coverImageFocal,
      coverImageConsentStatus,
    },
  };
}

export function updatePublishIssue(update) {
  if (!update?.title?.trim() || !update?.body?.trim()) {
    return 'Add both a title and body text before publishing.';
  }
  if (update.coverImageUrl) {
    if (!update.coverImageAlt || !update.coverImageAlt.trim()) {
      return 'Add alt text describing what is visible in the cover photo before publishing.';
    }
    const photo = PHOTO_BY_SRC.get(update.coverImageUrl);
    if (!photo) {
      return 'Choose a cover photo from the approved photo library.';
    }
    const consentStatus = update.coverImageConsentStatus || photo.consentStatus;
    if (consentStatus === 'withdrawn') {
      return 'This photo has withdrawn consent and cannot be published.';
    }
    if (consentStatus === 'pending' || (photo.containsChildren && consentStatus !== 'confirmed')) {
      return 'Guardian consent is not recorded for this photo. Choose another photo or confirm consent first.';
    }
    if (!isPhotoPublishable(photo, { [photo.id]: consentStatus })) {
      return 'This photo cannot be published until consent is confirmed.';
    }
  }
  return '';
}

/**
 * Four honest, evergreen sample posts grounded strictly in the client's
 * November 2026 slide deck (Section 6 & Section 12).
 * Two have adult cover photos and two do not, demonstrating both row layouts.
 * All four are flagged `isSample: true` and removable in one click by an admin.
 */
export const SAMPLE_UPDATES = [
  {
    id: 1001,
    slug: 'what-a-home-wash-station-includes',
    title: 'What a home WASH station includes',
    pillar: 'Clean water & shelter',
    excerpt: `Every home WASH station built by local ${ORG_SHORT_NAME} crews includes a rainwater tank, toilet, shower, and sink right beside the family's home.`,
    body: `Many homes in and around Honiara do not have reliable clean water or basic sanitation on site. Families spend time carrying water from elsewhere and have limited protection during heavy rains and illness.

## Built directly at members' homes

Each WASH station built by local ${ORG_SHORT_NAME} crews includes four practical parts: a rainwater tank, a toilet, a shower, and a sink. Placing the station right beside the home helps families manage daily drinking water, washing, and sanitation safely.

As of November 2026, ${ORG_SHORT_NAME} program data records 105 WASH stations built at members' homes, serving more than 450 people. Because local crews handle the framing, block laying, and plumbing themselves, each station also creates steady local work.`,
    coverImageUrl: '/assets/banners/wash-tank-884.webp',
    coverImageAlt: 'Local crew members building timber framing beside a large home water tank',
    coverImageCaption: 'Local crew members framing around a home water tank.',
    coverImageFocal: 'center 45%',
    coverImageConsentStatus: 'confirmed',
    status: 'published',
    isSample: true,
    publishedAt: '2026-12-03T08:00:00.000Z',
    revision: 1,
    versions: [],
  },
  {
    id: 1002,
    slug: 'how-school-fees-keep-children-in-class',
    title: 'How school fees keep children in class',
    pillar: 'Education',
    excerpt: `In the Solomon Islands, families pay school fees from Nursery through Form 7. As of November 2026, ${ORG_SHORT_NAME} program data records 977 children and youth kept in school.`,
    body: `In the Solomon Islands, families pay school fees for their children to attend class. For households without steady income, those fees can be more than parents can manage, and children can miss entire terms as a result.

## Support from Nursery through Form 7

${ORG_SHORT_NAME} is an authorized provider of Church P-13 education funds. As of November 2026, ${ORG_SHORT_NAME} program data records 977 children and youth kept in school this year across Nursery through Form 7, the local equivalent of K–12.

Alongside school fees, our team helps families who have no household income with uniforms, books, and classroom supplies, paired with steady mentoring for academic and spiritual growth.`,
    coverImageUrl: null,
    coverImageAlt: null,
    coverImageCaption: null,
    coverImageFocal: 'center 50%',
    coverImageConsentStatus: 'not_required',
    status: 'published',
    isSample: true,
    publishedAt: '2026-12-02T08:00:00.000Z',
    revision: 1,
    versions: [],
  },
  {
    id: 1003,
    slug: 'why-we-start-with-a-job-before-a-business',
    title: 'Why we start with a job before a business',
    pillar: 'Job creation',
    excerpt: `After more than 600 microloans showed that most borrowers had never held a job before, ${ORG_SHORT_NAME} shifted to hiring people into local workplaces first.`,
    body: `About 9,000 young Solomon Islanders enter the job market each year, while only about 2,100 formal jobs are created (World Bank, Solomon Islands Economic Update, June 2026). Earlier, ${ORG_SHORT_NAME} provided more than 600 microloans to Church members who had completed the Church's business class. Many of those businesses did not last, and most borrowers had never held a job before.

## Two six-month pilot workplaces

Because of that lesson, ${ORG_SHORT_NAME} now starts with a job first, then a business. As of November 2026, ${ORG_SHORT_NAME} program data records 110 local employees working on our crews and programs.

We are also setting up two six-month pilot businesses that ${ORG_SHORT_NAME} owns and runs: a café and shave ice shop led by our women's team (with location search, rent quotes, and a forecast underway), and farming and gardens raising chickens, pigs, and crops for local markets.`,
    coverImageUrl: '/assets/home/job-crew-work.webp',
    coverImageAlt: 'Four team members mixing concrete with shovels beside a newly poured concrete slab in the Solomon Islands',
    coverImageCaption: 'Local crew members mixing concrete beside a new foundation slab.',
    coverImageFocal: 'center 36%',
    coverImageConsentStatus: 'confirmed',
    status: 'published',
    isSample: true,
    publishedAt: '2026-12-01T08:00:00.000Z',
    revision: 1,
    versions: [],
  },
  {
    id: 1004,
    slug: 'how-home-repairs-create-local-work',
    title: 'How home repairs also create local work',
    pillar: 'Clean water & shelter',
    excerpt: `Local ${ORG_SHORT_NAME} building crews repair and reinforce homes against cyclones for widows, the elderly, and single parents while creating steady paychecks.`,
    body: `Cyclones and heavy weather can leave older timber homes unsafe, especially for households without adult earners. Local Church leaders, Relief Society sisters, and ministering visits help identify which neighbors need repairs most.

## Safe homes and steady local crews

Local ${ORG_SHORT_NAME} crews repair and rebuild homes for widows, elderly community members, and single parents, reinforcing roofs and framing against cyclones and other disasters. Alongside shelter repairs, ${ORG_SHORT_NAME} program data records food support for 65 widows and single mothers who have no way to earn a living and no family able to help.

Hiring local builders to complete each repair keeps skills and paychecks in the community while helping families stay safe at home.`,
    coverImageUrl: null,
    coverImageAlt: null,
    coverImageCaption: null,
    coverImageFocal: 'center 50%',
    coverImageConsentStatus: 'not_required',
    status: 'published',
    isSample: true,
    publishedAt: '2026-11-30T08:00:00.000Z',
    revision: 1,
    versions: [],
  },
];

export function createInMemoryUpdatesStore(seed = SAMPLE_UPDATES) {
  let nextId = Math.max(2000, ...seed.map((item) => item.id + 1));
  let nextVersionId = 1;
  const items = seed.map((item) => ({
    ...item,
    versions: Array.isArray(item.versions) ? [...item.versions] : [],
  }));
  return {
    listPublic({ page = 1, pageSize = 10 } = {}) {
      const published = items
        .filter((item) => item.status === 'published')
        .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')) || b.id - a.id);
      const total = published.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const safePage = Math.min(Math.max(1, page), totalPages);
      const offset = (safePage - 1) * pageSize;
      return {
        available: true,
        updates: published.slice(offset, offset + pageSize).map(toPublicUpdate),
        total,
        page: safePage,
        totalPages,
      };
    },
    getPublicBySlug(slug) {
      const match = items.find((item) => item.slug === slug && item.status === 'published');
      return match ? toPublicUpdate(match) : null;
    },
    listAdmin() {
      return items
        .slice()
        .sort((a, b) => String(b.publishedAt || b.updatedAt || '').localeCompare(String(a.publishedAt || a.updatedAt || '')) || b.id - a.id);
    },
    getById(id) {
      return items.find((item) => item.id === Number(id)) || null;
    },
    create(draft, actor) {
      if (items.some((item) => item.slug === draft.slug)) return { conflict: 'slug_exists' };
      const now = new Date().toISOString();
      const record = {
        id: nextId++,
        ...draft,
        status: 'draft',
        isSample: false,
        publishedAt: null,
        revision: 1,
        updatedAt: now,
        versions: [],
      };
      record.versions.unshift({
        versionId: nextVersionId++,
        revision: 1,
        actionLabel: 'Created draft',
        actor: actor || 'staff',
        createdAt: now,
        snapshot: { ...draft, status: 'draft' },
      });
      items.unshift(record);
      return { record };
    },
    update(id, draft, actor, actionLabel = 'Saved draft') {
      const record = items.find((item) => item.id === Number(id));
      if (!record) return { notFound: true };
      if (items.some((item) => item.id !== record.id && item.slug === draft.slug)) {
        return { conflict: 'slug_exists' };
      }
      const now = new Date().toISOString();
      Object.assign(record, draft, { revision: record.revision + 1, updatedAt: now });
      record.versions.unshift({
        versionId: nextVersionId++,
        revision: record.revision,
        actionLabel,
        actor: actor || 'staff',
        createdAt: now,
        snapshot: { ...draft, status: record.status },
      });
      return { record };
    },
    setStatus(id, nextStatus, actor) {
      const record = items.find((item) => item.id === Number(id));
      if (!record) return { notFound: true };
      const now = new Date().toISOString();
      record.status = nextStatus;
      if (nextStatus === 'published' && !record.publishedAt) {
        record.publishedAt = now;
      }
      record.revision += 1;
      record.updatedAt = now;
      record.versions.unshift({
        versionId: nextVersionId++,
        revision: record.revision,
        actionLabel: nextStatus === 'published' ? 'Published update'
          : nextStatus === 'withdrawn' ? 'Withdrew update' : 'Unpublished update',
        actor: actor || 'staff',
        createdAt: now,
        snapshot: {
          title: record.title,
          slug: record.slug,
          excerpt: record.excerpt,
          body: record.body,
          pillar: record.pillar,
          coverImageUrl: record.coverImageUrl,
          coverImageAlt: record.coverImageAlt,
          coverImageCaption: record.coverImageCaption,
          coverImageFocal: record.coverImageFocal,
          coverImageConsentStatus: record.coverImageConsentStatus,
          status: record.status,
        },
      });
      return { record };
    },
    restoreVersion(id, versionId, actor) {
      const record = items.find((item) => item.id === Number(id));
      if (!record) return { notFound: true };
      const ver = record.versions.find((item) => item.versionId === Number(versionId));
      if (!ver) return { versionNotFound: true };
      const snap = ver.snapshot;
      const now = new Date().toISOString();
      Object.assign(record, {
        title: snap.title,
        slug: snap.slug,
        excerpt: snap.excerpt,
        body: snap.body,
        pillar: snap.pillar ?? null,
        coverImageUrl: snap.coverImageUrl ?? null,
        coverImageAlt: snap.coverImageAlt ?? null,
        coverImageCaption: snap.coverImageCaption ?? null,
        coverImageFocal: snap.coverImageFocal || 'center 50%',
        coverImageConsentStatus: snap.coverImageConsentStatus || 'not_required',
        status: 'draft',
        revision: record.revision + 1,
        updatedAt: now,
      });
      record.versions.unshift({
        versionId: nextVersionId++,
        revision: record.revision,
        actionLabel: `Restored revision ${ver.revision}`,
        actor: actor || 'staff',
        createdAt: now,
        snapshot: { ...snap, status: 'draft' },
      });
      return { record };
    },
    removeAllSamples() {
      let removed = 0;
      for (let i = items.length - 1; i >= 0; i -= 1) {
        if (items[i].isSample) {
          items.splice(i, 1);
          removed += 1;
        }
      }
      return removed;
    },
  };
}

export function toPublicUpdate(record) {
  const hasUsableImage = Boolean(
    record.coverImageUrl &&
    record.coverImageAlt &&
    record.coverImageConsentStatus !== 'pending' &&
    record.coverImageConsentStatus !== 'withdrawn'
  );
  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    excerpt: record.excerpt || buildAutoExcerpt(record.body),
    body: record.body,
    pillar: record.pillar || null,
    coverImage: hasUsableImage
      ? {
          url: record.coverImageUrl,
          alt: record.coverImageAlt,
          caption: record.coverImageCaption || null,
          focal: record.coverImageFocal || 'center 50%',
        }
      : null,
    publishedAt: record.publishedAt,
  };
}

export function storyUpdateSummary({ id, post, publishedAt }) {
  const cover = post.images?.[0];
  return {
    storyId: id, slug: 'story-' + id, title: post.title, excerpt: buildAutoExcerpt(post.body),
    publishedAt: publishedAt ? new Date(publishedAt).toISOString() : null,
    coverImage: cover ? { url: cover.src, alt: cover.alt, storyImage: cover } : null,
  };
}
