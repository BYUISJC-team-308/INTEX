// C9 evaluation only. Inputs are synthetic labels and predictions; this module
// neither sends data to an AI service nor writes to the CRM.
const TYPES = new Set(['donor', 'funder', 'university', 'business', 'volunteer/mentor', 'other']);
const PILLARS = new Set(['Education', 'Basic Human Needs', 'Job Creation']);
const VALUES = new Set(['amount-stated', 'in-kind', 'interest', 'not-applicable', 'unknown']);
const QUEUES = new Set(['fundraising', 'partnerships', 'field', 'general', 'spam-review']);
const FIELDS = ['type', 'pillars', 'valueHint', 'spam', 'ownerQueue'];

function validLabel(field, value) {
  if (field === 'type') return TYPES.has(value);
  if (field === 'pillars') return Array.isArray(value) && value.every((item) => PILLARS.has(item))
    && new Set(value).size === value.length;
  if (field === 'valueHint') return VALUES.has(value);
  if (field === 'spam') return typeof value === 'boolean';
  return QUEUES.has(value);
}

function sameLabel(field, a, b) {
  if (field !== 'pillars') return a === b;
  return a.length === b.length && a.every((item) => b.includes(item));
}

export function validateEvaluationCases(cases) {
  if (!Array.isArray(cases) || cases.length < 30) {
    throw new TypeError('C9 requires at least 30 synthetic labeled inquiries');
  }
  const ids = new Set();
  for (const item of cases) {
    if (!item || item.synthetic !== true || typeof item.id !== 'string'
      || !/^C9-[0-9]{3}$/.test(item.id) || ids.has(item.id)
      || Object.keys(item).some((key) => !['id', 'synthetic', 'message', 'expected', 'replyReviewGoal'].includes(key))
      || typeof item.message !== 'string' || item.message.length < 20 || item.message.length > 500
      || /@|https?:\/\/|www\.|\b\d{3}[-. ]?\d{3}[-. ]?\d{4}\b/i.test(item.message)
      || typeof item.replyReviewGoal !== 'string' || !item.replyReviewGoal.trim()) {
      throw new TypeError('C9 fixture ID, synthetic marker, message, or reply goal is invalid');
    }
    ids.add(item.id);
    if (!item.expected || Object.keys(item.expected).some((key) => !FIELDS.includes(key))
      || FIELDS.some((field) => !validLabel(field, item.expected[field]))) {
      throw new TypeError(`Invalid expected labels for ${item.id}`);
    }
  }
  return true;
}

export function scoreInquiryPredictions(cases, predictions) {
  validateEvaluationCases(cases);
  if (!Array.isArray(predictions)) throw new TypeError('Predictions must be an array');
  const byId = new Map(cases.map((item) => [item.id, item]));
  const seen = new Set();
  const stats = Object.fromEntries(FIELDS.map((field) => [field, { correct: 0, attempted: 0, total: cases.length }]));
  const spam = { truePositive: 0, trueNegative: 0, falsePositive: 0, falseNegative: 0, unscored: cases.length };
  for (const prediction of predictions) {
    if (!prediction || !byId.has(prediction.id) || seen.has(prediction.id)
      || Object.keys(prediction).some((key) => key !== 'id' && !FIELDS.includes(key))) {
      throw new TypeError('Predictions require unique known IDs and allowlisted labels only');
    }
    seen.add(prediction.id);
    const expected = byId.get(prediction.id).expected;
    for (const field of FIELDS) {
      const value = prediction[field];
      if (value == null) continue; // Explicit abstention and omitted fields lower coverage.
      if (!validLabel(field, value)) throw new TypeError(`Invalid predicted ${field} for ${prediction.id}`);
      const metric = stats[field];
      metric.attempted += 1;
      if (sameLabel(field, value, expected[field])) metric.correct += 1;
      if (field === 'spam') {
        spam.unscored -= 1;
        if (value && expected.spam) spam.truePositive += 1;
        else if (!value && !expected.spam) spam.trueNegative += 1;
        else if (value) spam.falsePositive += 1;
        else spam.falseNegative += 1;
      }
    }
  }
  for (const field of FIELDS) {
    const metric = stats[field];
    metric.coverage = metric.attempted / metric.total;
    metric.accuracyOnAttempted = metric.attempted ? metric.correct / metric.attempted : null;
    metric.accuracyOnAllCases = metric.correct / metric.total;
  }
  return { caseCount: cases.length, predictionCount: seen.size, fields: stats, spamConfusion: spam };
}
