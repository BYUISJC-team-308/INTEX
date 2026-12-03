// Shared truthful seed records and public-projection filters for Our Businesses
// and the University Project Board.
//
// IMPORTANT — REPLACE SAMPLE PROJECTS BEFORE LAUNCH:
// All university projects below have `isSample: true` and are excluded from any
// production public API response (NODE_ENV === 'production' or includeSamples !== true).
// Business profiles below contain truthful client-pending pilot summaries with
// `null` for every unconfirmed start date, employee count, and financial figure.

import { ORG_SHORT_NAME } from './org-brand.js';

export const BUSINESS_STAGE_ORDER = ['exploring', 'planning', 'pilot_active', 'operating'];

export const BUSINESS_STAGES = {
  exploring: {
    code: 'exploring',
    label: 'In exploration',
    stageNumber: 1,
    stageTotal: 4,
    description: 'Feasibility and partner discussions underway.',
  },
  planning: {
    code: 'planning',
    label: 'Planning',
    stageNumber: 2,
    stageTotal: 4,
    description: 'Location, budget, and launch preparations underway.',
  },
  pilot_active: {
    code: 'pilot_active',
    label: 'Pilot running',
    stageNumber: 3,
    stageTotal: 4,
    description: `Six-month ${ORG_SHORT_NAME}-owned pilot in operation.`,
  },
  operating: {
    code: 'operating',
    label: 'Covering its own costs',
    stageNumber: 4,
    stageTotal: 4,
    description: 'Operating sustainably on earned revenue.',
  },
  paused: {
    code: 'paused',
    label: 'Paused',
    stageNumber: null,
    stageTotal: 4,
    description: 'Work paused while the local team reviews next steps.',
  },
};

export const SEEDED_BUSINESSES = [
  {
    slug: 'cafe-shave-ice',
    name: 'Café and shave ice shop',
    status: 'planning',
    pillar: 'Job creation',
    summary:
      `A small shop in Honiara led by the ${ORG_SHORT_NAME} women's team. Location search outside the hotels (such as Pematina Plaza or the port) is underway, with rent quotes and a financial forecast in progress.`,
    locationDescription: 'Honiara (location being finalized)',
    startDate: null,
    employeesCount: null,
    employeesAsOf: null,
    howItWorks:
      `${ORG_SHORT_NAME} owns and runs this six-month pilot so local women can hold a steady first job, learn daily shop operations, and build work experience before running a business of their own.`,
    monthlyRevenueSbd: null,
    monthlyCostsSbd: null,
    financialsAsOf: null,
    financialsSource: null,
    photos: [],
    updates: [],
    pendingClientConfirmation: true,
    approved: true,
    publishedAt: '2026-12-02T00:00:00.000Z',
  },
  {
    slug: 'farming-and-gardens',
    name: 'Farming and gardens',
    status: 'planning',
    pillar: 'Job creation',
    summary:
      'Raising chickens, pigs, and crops to sell in local markets around Honiara, where poultry demand is high and one supplier imports all day-old chicks.',
    locationDescription: 'Honiara and nearby Guadalcanal communities (site being finalized)',
    startDate: null,
    employeesCount: null,
    employeesAsOf: null,
    howItWorks:
      'This six-month pilot gives local workers regular hours and a dependable paycheck while testing what it takes to supply Honiara markets steadily.',
    monthlyRevenueSbd: null,
    monthlyCostsSbd: null,
    financialsAsOf: null,
    financialsSource: null,
    photos: [],
    updates: [],
    pendingClientConfirmation: true,
    approved: true,
    publishedAt: '2026-12-02T00:00:00.000Z',
  },
  {
    slug: 'her-project',
    name: 'HER Project (with World Vision)',
    status: 'exploring',
    pillar: 'Job creation',
    summary:
      'A possible pilot, not yet confirmed: women make and sell reusable sanitary pads alongside menstrual health education for girls in Makira Province.',
    locationDescription: 'Makira Province (in exploration)',
    startDate: null,
    employeesCount: null,
    employeesAsOf: null,
    howItWorks:
      'In early conversation with World Vision to see whether local production and health education can create steady work for women while meeting a practical need for schoolgirls.',
    monthlyRevenueSbd: null,
    monthlyCostsSbd: null,
    financialsAsOf: null,
    financialsSource: null,
    photos: [],
    updates: [],
    pendingClientConfirmation: true,
    approved: true,
    publishedAt: '2026-12-02T00:00:00.000Z',
  },
];

// REPLACE WITH REAL SR&C-APPROVED PROBLEMS BEFORE LAUNCH.
// These three sample records exist only to demonstrate the board, project detail,
// and application flow outside production.
export const SAMPLE_UNIVERSITY_PROJECTS = [
  {
    id: 'sample-offline-field-checklist',
    slug: 'sample-offline-field-checklist',
    title: 'Offline-first WASH maintenance checklist for low-cost Android phones',
    pillar: 'Clean water and shelter',
    summary:
      'Design a lightweight mobile checklist that works offline on budget Android phones when crews inspect home WASH stations.',
    problemDescription:
      'Local crews visit home water tanks and WASH stations in areas around Honiara where mobile data is slow or expensive. Paper notes take time to copy into spreadsheets later, and heavy web apps fail on low-cost phones.',
    desiredOutcome:
      'A simple, fast checklist workflow that stores drafts on the phone without internet and syncs cleanly in small payloads once the worker reaches town.',
    constraints:
      'Must run smoothly on low-cost Android phones, keep page and asset sizes small, work with spotty power and offline stretches, and avoid video or large downloads.',
    srCSupport: null,
    skillsWanted: ['Mobile web / Android', 'Offline-first UX'],
    milestonesOutline:
      'Milestone 1: Paper-to-mobile workflow and offline test plan.\nMilestone 2: Working prototype tested on a low-end phone in airplane mode.\nMilestone 3: Handoff guide for Honiara staff.',
    status: 'open',
    deadline: null,
    isSample: true,
    approved: true,
    publishedAt: '2026-12-02T00:00:00.000Z',
  },
  {
    id: 'sample-cafe-forecast-model',
    slug: 'sample-cafe-forecast-model',
    title: 'Simple daily cost and break-even workbook for a small café pilot',
    pillar: 'Job creation',
    summary:
      "Build a plain, easy-to-update daily sales and ingredient cost workbook for the women's team planning a small café in Honiara.",
    problemDescription:
      'Before signing a lease, a small café team needs a clear way to compare rent, ingredient prices, power costs, and daily sales targets without complex accounting software.',
    desiredOutcome:
      'An offline-usable spreadsheet or lightweight calculator with clear local SBD inputs so staff can update prices and see when daily sales cover daily costs.',
    constraints:
      'Must work offline without paid subscriptions, use clear everyday language, and stay easy to edit on a basic laptop or phone.',
    srCSupport: null,
    skillsWanted: ['Small-business finance', 'Spreadsheet modeling'],
    milestonesOutline:
      'Milestone 1: Cost categories and sample SBD template.\nMilestone 2: Break-even scenarios tested with local price inputs.\nMilestone 3: Short training guide for the café team.',
    status: 'open',
    deadline: null,
    isSample: true,
    approved: true,
    publishedAt: '2026-12-02T00:00:00.000Z',
  },
  {
    id: 'sample-poultry-feed-costing',
    slug: 'sample-poultry-feed-costing',
    title: 'Sourcing and batch costing sheet for small-scale local poultry',
    pillar: 'Job creation',
    summary:
      'Map feed, chick sourcing, and per-batch costs for a small local poultry pilot supplying Honiara markets.',
    problemDescription:
      'Poultry demand in Honiara is high, and one supplier imports all day-old chicks. Small farms need a clear way to track chick costs, feed supply, losses, and market pricing across each growing cycle.',
    desiredOutcome:
      'A practical batch-costing guide and simple tracking template that helps local growers plan feed orders and price birds fairly.',
    constraints:
      'Must avoid assumptions about steady electricity or cold storage, keep files small to download, and rely only on verifiable local inputs.',
    srCSupport: null,
    skillsWanted: ['Supply chain & costing', 'Agribusiness operations'],
    milestonesOutline:
      'Milestone 1: Cost drivers and supply-risk checklist.\nMilestone 2: Batch tracking sheet for one growing cycle.\nMilestone 3: Review and handoff notes.',
    status: 'open',
    deadline: null,
    isSample: true,
    approved: true,
    publishedAt: '2026-12-02T00:00:00.000Z',
  },
];

export function buildSelfSustainingProgress({
  status,
  monthlyRevenueSbd = null,
  monthlyCostsSbd = null,
  financialsAsOf = null,
  financialsSource = null,
}) {
  const stage = BUSINESS_STAGES[status] || BUSINESS_STAGES.exploring;
  const hasFinancials =
    monthlyRevenueSbd !== null &&
    monthlyRevenueSbd !== undefined &&
    monthlyCostsSbd !== null &&
    monthlyCostsSbd !== undefined &&
    Boolean(financialsAsOf);

  return {
    stageCode: stage.code,
    stageLabel: stage.label,
    stageNumber: stage.stageNumber,
    stageTotal: stage.stageTotal,
    stageDescription: stage.description,
    financials: hasFinancials
      ? {
          monthlyRevenueSbd: Number(monthlyRevenueSbd),
          monthlyCostsSbd: Number(monthlyCostsSbd),
          asOf: financialsAsOf,
          source: financialsSource || `Approved ${ORG_SHORT_NAME} field reports`,
        }
      : null,
  };
}

/**
 * Strip internal columns and enforce the approved-data + consent boundary for public business profiles.
 */
export function projectPublicBusiness(record) {
  if (!record || record.approved !== true || !record.publishedAt) return null;
  const status = BUSINESS_STAGES[record.status] ? record.status : 'exploring';
  const employeesCount =
    Number.isInteger(record.employeesCount) && record.employeesCount >= 0 && record.employeesAsOf
      ? record.employeesCount
      : null;

  const photos = Array.isArray(record.photos)
    ? record.photos
        .filter(
          (photo) =>
            photo &&
            photo.approved === true &&
            !photo.withdrawnAt &&
            typeof photo.consentId === 'string' &&
            photo.consentId.trim() !== '' &&
            (!photo.isMinor || photo.guardianConsentRecorded === true)
        )
        .map((photo) => ({
          url: photo.url,
          alt: photo.alt,
          caption: photo.caption || null,
          consentId: photo.consentId,
        }))
    : [];

  const updates = Array.isArray(record.updates)
    ? record.updates
        .filter((item) => item && item.approved === true && item.publishedAt && item.date && item.summary)
        .map((item) => ({
          date: item.date,
          summary: item.summary,
        }))
    : [];

  return {
    slug: record.slug,
    name: record.name,
    status,
    statusLabel: BUSINESS_STAGES[status].label,
    pillar: record.pillar || 'Job creation',
    summary: record.summary,
    locationDescription: record.locationDescription,
    startDate: record.startDate || null,
    employeesCount,
    employeesAsOf: employeesCount !== null ? record.employeesAsOf : null,
    selfSustainingProgress: buildSelfSustainingProgress({
      status,
      monthlyRevenueSbd: record.monthlyRevenueSbd,
      monthlyCostsSbd: record.monthlyCostsSbd,
      financialsAsOf: record.financialsAsOf,
      financialsSource: record.financialsSource,
    }),
    howItWorks: record.howItWorks,
    photos,
    updates,
    pendingClientConfirmation: Boolean(record.pendingClientConfirmation),
    publishedAt: record.publishedAt,
  };
}

/**
 * Strip internal columns and enforce approval + sample-exclusion policy for university projects.
 */
export function projectPublicUniversityProject(record, { includeSamples = false } = {}) {
  if (!record) return null;
  const isPublished = record.approved === true || Boolean(record.publishedAt);
  if (!isPublished || !['open', 'closed', 'awarded'].includes(record.status)) return null;
  if (record.isSample && !includeSamples) return null;

  return {
    id: record.id ?? record.slug,
    slug: record.slug,
    title: record.title,
    pillar: record.pillar || 'General',
    summary: record.summary || record.problemDescription,
    problemDescription: record.problemDescription,
    desiredOutcome: record.desiredOutcome || null,
    constraints: record.constraints || null,
    srCSupport: record.srCSupport || null,
    skillsWanted: Array.isArray(record.skillsWanted) ? record.skillsWanted.filter(Boolean) : [],
    milestonesOutline: record.milestonesOutline || null,
    status: record.status,
    deadline: record.deadline || null,
    isSample: Boolean(record.isSample),
    publishedAt: record.publishedAt || null,
  };
}
