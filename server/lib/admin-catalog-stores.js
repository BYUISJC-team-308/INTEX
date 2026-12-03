import { BUSINESS_STAGES, SEEDED_BUSINESSES } from './public-catalog-seed.js';
import { PHOTO_BY_SRC, isPhotoPublishable } from './photo-library.js';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_BUSINESS_STATUSES = new Set(Object.keys(BUSINESS_STAGES));
const VALID_PILLARS = new Set(['Education', 'Clean water & shelter', 'Job creation', 'Basic Human Needs']);
const VALID_PROBLEM_STATUSES = new Set(['draft', 'open', 'closed', 'awarded']);

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function validateBusinessInput(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const summary = typeof body?.summary === 'string' ? body.summary.trim() : '';
  if (!name || name.length > 150) return { error: 'Enter a business name (up to 150 characters).' };
  if (!summary || summary.length > 600) return { error: 'Enter a plain summary (up to 600 characters).' };

  const slug = slugify(body?.slug || name);
  if (!slug || !SLUG_RE.test(slug) || slug.length < 2) {
    return { error: 'Provide a valid URL slug (lowercase letters, numbers, hyphens).' };
  }

  const status = typeof body?.status === 'string' ? body.status.trim() : 'planning';
  if (!VALID_BUSINESS_STATUSES.has(status)) return { error: 'Choose a valid business status.' };

  const pillar = typeof body?.pillar === 'string' && body.pillar.trim() ? body.pillar.trim() : 'Job creation';
  if (!VALID_PILLARS.has(pillar)) return { error: 'Choose a valid pillar.' };

  const locationDescription = typeof body?.locationDescription === 'string' && body.locationDescription.trim()
    ? body.locationDescription.trim().slice(0, 240)
    : 'Honiara, Solomon Islands';
  const howItWorks = typeof body?.howItWorks === 'string' && body.howItWorks.trim()
    ? body.howItWorks.trim().slice(0, 2000)
    : summary;

  const startDate = typeof body?.startDate === 'string' && body.startDate.trim() ? body.startDate.trim() : null;
  if (startDate && !DATE_RE.test(startDate)) return { error: 'Use YYYY-MM-DD for start date.' };

  const rawEmp = body?.employeesCount;
  let employeesCount = null;
  if (rawEmp !== null && rawEmp !== undefined && String(rawEmp).trim() !== '') {
    const parsed = Number(rawEmp);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100000) {
      return { error: 'Enter a whole number (0 or more) for employee count.' };
    }
    employeesCount = parsed;
  }
  const employeesAsOf = employeesCount !== null
    ? (typeof body?.employeesAsOf === 'string' && DATE_RE.test(body.employeesAsOf.trim())
        ? body.employeesAsOf.trim()
        : new Date().toISOString().slice(0, 10))
    : null;

  const selfSustainingProgress = typeof body?.selfSustainingProgress === 'string' && body.selfSustainingProgress.trim()
    ? body.selfSustainingProgress.trim().slice(0, 600)
    : null;

  const photos = Array.isArray(body?.photos)
    ? body.photos
        .filter((p) => p && typeof p.url === 'string' && PHOTO_BY_SRC.has(p.url.trim()))
        .map((p) => {
          const lib = PHOTO_BY_SRC.get(p.url.trim());
          return {
            url: lib.src,
            alt: typeof p.alt === 'string' && p.alt.trim() ? p.alt.trim().slice(0, 300) : lib.defaultAlt,
            caption: typeof p.caption === 'string' && p.caption.trim() ? p.caption.trim().slice(0, 300) : null,
            focal: typeof p.focal === 'string' && p.focal.trim() ? p.focal.trim().slice(0, 40) : lib.defaultFocal,
            consentId: lib.id,
            consentStatus: p.consentStatus || lib.consentStatus,
            isMinor: lib.containsChildren,
            guardianConsentRecorded: !lib.containsChildren || p.consentStatus === 'confirmed',
            approved: isPhotoPublishable(lib, { [lib.id]: p.consentStatus || lib.consentStatus }),
            withdrawnAt: p.consentStatus === 'withdrawn' ? new Date().toISOString() : null,
          };
        })
    : [];

  const updates = Array.isArray(body?.updates)
    ? body.updates
        .filter((u) => u && typeof u.summary === 'string' && u.summary.trim() && DATE_RE.test(String(u.date || '')))
        .map((u) => ({
          date: String(u.date),
          summary: u.summary.trim().slice(0, 1000),
          approved: true,
          publishedAt: new Date().toISOString(),
        }))
    : [];

  return {
    value: {
      name,
      slug,
      status,
      pillar,
      summary,
      howItWorks,
      locationDescription,
      startDate,
      employeesCount,
      employeesAsOf,
      selfSustainingProgress,
      photos,
      updates,
    },
  };
}

export function createInMemoryBusinessesStore(seed = SEEDED_BUSINESSES) {
  let nextId = 101;
  let nextVersionId = 1;
  const items = seed.map((item, idx) => ({
    id: nextId++,
    ...item,
    displayOrder: (idx + 1) * 10,
    archivedAt: null,
    selfSustainingProgress: item.selfSustainingProgress ?? null,
    revision: 1,
    versions: [],
  }));

  function sorted(includeArchived = false) {
    return items
      .filter((item) => includeArchived || !item.archivedAt)
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id);
  }

  return {
    listPublic() {
      return sorted(false).filter((item) => item.approved && item.publishedAt);
    },
    getPublicBySlug(slug) {
      return sorted(false).find((item) => item.slug === slug && item.approved && item.publishedAt) || null;
    },
    listAdmin() {
      return sorted(true);
    },
    getById(id) {
      return items.find((item) => item.id === Number(id)) || null;
    },
    create(draft, actor) {
      if (items.some((item) => item.slug === draft.slug)) return { conflict: 'slug_exists' };
      const now = new Date().toISOString();
      const maxOrder = items.reduce((max, item) => Math.max(max, item.displayOrder), 0);
      const record = {
        id: nextId++,
        ...draft,
        monthlyRevenueSbd: null,
        monthlyCostsSbd: null,
        financialsAsOf: null,
        financialsSource: null,
        pendingClientConfirmation: false,
        approved: false,
        publishedAt: null,
        displayOrder: maxOrder + 10,
        archivedAt: null,
        revision: 1,
        updatedAt: now,
        versions: [{
          versionId: nextVersionId++,
          revision: 1,
          actionLabel: 'Created business profile',
          actor: actor || 'staff',
          createdAt: now,
          snapshot: { ...draft },
        }],
      };
      items.push(record);
      return { record };
    },
    update(id, draft, actor) {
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
        actionLabel: 'Edited business profile',
        actor: actor || 'staff',
        createdAt: now,
        snapshot: { ...draft },
      });
      return { record };
    },
    reorder(id, direction) {
      const active = sorted(false);
      const index = active.findIndex((item) => item.id === Number(id));
      if (index === -1) return { notFound: true };
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= active.length) return { record: active[index] };
      const currentOrder = active[index].displayOrder;
      active[index].displayOrder = active[targetIndex].displayOrder;
      active[targetIndex].displayOrder = currentOrder;
      return { record: active[index] };
    },
    setPublished(id, shouldPublish, actor) {
      const record = items.find((item) => item.id === Number(id));
      if (!record) return { notFound: true };
      const now = new Date().toISOString();
      record.approved = shouldPublish;
      record.publishedAt = shouldPublish ? (record.publishedAt || now) : null;
      record.revision += 1;
      record.updatedAt = now;
      record.versions.unshift({
        versionId: nextVersionId++,
        revision: record.revision,
        actionLabel: shouldPublish ? 'Published business profile' : 'Unpublished business profile',
        actor: actor || 'staff',
        createdAt: now,
        snapshot: { name: record.name, slug: record.slug, status: record.status, summary: record.summary, howItWorks: record.howItWorks },
      });
      return { record };
    },
    setArchived(id, archived, actor) {
      const record = items.find((item) => item.id === Number(id));
      if (!record) return { notFound: true };
      const now = new Date().toISOString();
      record.archivedAt = archived ? now : null;
      if (archived) {
        record.approved = false;
        record.publishedAt = null;
      }
      record.revision += 1;
      record.updatedAt = now;
      record.versions.unshift({
        versionId: nextVersionId++,
        revision: record.revision,
        actionLabel: archived ? 'Archived business profile' : 'Restored business profile',
        actor: actor || 'staff',
        createdAt: now,
        snapshot: { name: record.name, slug: record.slug, status: record.status, summary: record.summary, howItWorks: record.howItWorks },
      });
      return { record };
    },
  };
}

export const DEFAULT_REVIEW_RUBRIC = {
  id: 1,
  name: 'Standard Project Review Rubric',
  description: 'Default four-part review rubric for university student team applications.',
  isDefault: true,
  archivedAt: null,
  criteria: [
    {
      id: 1,
      key: 'project_fit',
      name: 'Fit with the project',
      description: 'Addresses the stated local problem and respects low-cost phone and data limits.',
      maxPoints: 5,
      weight: 1,
      displayOrder: 1,
    },
    {
      id: 2,
      key: 'feasibility',
      name: 'Feasibility',
      description: 'Realistic scope, budget request, and milestone schedule for the student team.',
      maxPoints: 5,
      weight: 1,
      displayOrder: 2,
    },
    {
      id: 3,
      key: 'team_readiness',
      name: 'Team readiness',
      description: 'Clear roles, relevant skills, and a workable plan for handoff to Honiara staff.',
      maxPoints: 5,
      weight: 1,
      displayOrder: 3,
    },
    {
      id: 4,
      key: 'community_benefit',
      name: 'Community benefit',
      description: 'Practical day-to-day usefulness for families or local work crews.',
      maxPoints: 5,
      weight: 1,
      displayOrder: 4,
    },
  ],
};

export function validateRubricInput(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length < 2 || name.length > 120) {
    return { error: 'Enter a rubric name (2 to 120 characters).' };
  }
  const description = typeof body?.description === 'string' && body.description.trim()
    ? body.description.trim().slice(0, 600)
    : null;
  const rawCriteria = Array.isArray(body?.criteria) ? body.criteria : [];
  if (!rawCriteria.length || rawCriteria.length > 12) {
    return { error: 'Include between 1 and 12 review criteria.' };
  }
  const seenKeys = new Set();
  const criteria = [];
  for (let i = 0; i < rawCriteria.length; i += 1) {
    const item = rawCriteria[i];
    const cName = typeof item?.name === 'string' ? item.name.trim() : '';
    const cDesc = typeof item?.description === 'string' ? item.description.trim() : '';
    const maxPoints = Number(item?.maxPoints ?? 5);
    const weight = Number(item?.weight ?? 1);
    if (!cName || cName.length > 120) return { error: `Criterion ${i + 1} needs a name.` };
    if (!cDesc || cDesc.length > 500) return { error: `Criterion ${i + 1} needs a short description.` };
    if (!Number.isInteger(maxPoints) || maxPoints < 1 || maxPoints > 100) {
      return { error: `Criterion ${i + 1} max points must be a whole number from 1 to 100.` };
    }
    if (!Number.isFinite(weight) || weight <= 0 || weight > 100) {
      return { error: `Criterion ${i + 1} weight must be greater than 0.` };
    }
    const baseKey = slugify(item?.key || cName).replaceAll('-', '_').slice(0, 44) || `criterion_${i + 1}`;
    const key = seenKeys.has(baseKey) ? `${baseKey}_${i + 1}` : baseKey;
    seenKeys.add(key);
    criteria.push({
      key,
      name: cName,
      description: cDesc,
      maxPoints,
      weight: Math.round(weight * 100) / 100,
      displayOrder: i + 1,
    });
  }
  return { value: { name, description, isDefault: Boolean(body?.isDefault), criteria } };
}

export function validateUniversityProblemInput(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const description = typeof body?.problemDescription === 'string'
    ? body.problemDescription.trim()
    : (typeof body?.description === 'string' ? body.description.trim() : '');
  if (!title || title.length > 150) return { error: 'Enter a project title (up to 150 characters).' };
  if (!description || description.length > 4000) return { error: 'Enter a problem description.' };

  const slug = slugify(body?.slug || title);
  if (!slug || !SLUG_RE.test(slug) || slug.length < 2) {
    return { error: 'Provide a valid project slug.' };
  }

  const summary = typeof body?.summary === 'string' && body.summary.trim()
    ? body.summary.trim().slice(0, 400)
    : description.slice(0, 220);
  const pillar = typeof body?.pillar === 'string' && VALID_PILLARS.has(body.pillar.trim())
    ? body.pillar.trim() : 'Job creation';
  const desiredOutcome = typeof body?.desiredOutcome === 'string' && body.desiredOutcome.trim()
    ? body.desiredOutcome.trim().slice(0, 2000) : null;
  const constraints = typeof body?.constraints === 'string' && body.constraints.trim()
    ? body.constraints.trim().slice(0, 2000) : null;
  const srCSupport = typeof body?.srCSupport === 'string' && body.srCSupport.trim()
    ? body.srCSupport.trim().slice(0, 1000) : null;
  const milestonesOutline = typeof body?.milestonesOutline === 'string' && body.milestonesOutline.trim()
    ? body.milestonesOutline.trim().slice(0, 2000) : null;
  const status = typeof body?.status === 'string' && VALID_PROBLEM_STATUSES.has(body.status)
    ? body.status : 'draft';
  const deadline = typeof body?.deadline === 'string' && DATE_RE.test(body.deadline.trim())
    ? body.deadline.trim() : null;
  const skillsWanted = Array.isArray(body?.skillsWanted)
    ? [...new Set(body.skillsWanted.map((s) => String(s || '').trim()).filter(Boolean))].slice(0, 12)
    : typeof body?.skillsWanted === 'string'
      ? [...new Set(body.skillsWanted.split(',').map((s) => s.trim()).filter(Boolean))].slice(0, 12)
      : [];
  const isSample = Boolean(body?.isSample);
  const showRubricPublicly = Boolean(body?.showRubricPublicly);
  const rubricId = body?.rubricId ? Number(body.rubricId) : null;

  return {
    value: {
      title,
      slug,
      pillar,
      summary,
      problemDescription: description,
      desiredOutcome,
      constraints,
      srCSupport,
      milestonesOutline,
      skillsWanted,
      status,
      deadline,
      isSample,
      showRubricPublicly,
      rubricId: Number.isInteger(rubricId) && rubricId > 0 ? rubricId : null,
    },
  };
}
