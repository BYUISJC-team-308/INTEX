/** @typedef {keyof typeof entryTypes} EntryType */
/** @typedef {typeof pillars[number]} Pillar */

export const pillars = /** @type {const} */ (['Education', 'Basic human needs', 'Job creation', 'Other']);
export const entryTypes = Object.freeze({
  Visit: 'Record what happened at a project or business and any follow-up.',
  'People served': 'Record how many people received a service or attended an activity.',
  'Business metrics': 'Record employees, work hours, or monthly revenue.',
  Story: 'Record a person’s experience with their permission.',
});

export const fieldLabels = {
  project: 'Project or business',
  community: 'Community / location',
  visitDate: 'Date of visit',
  pillar: 'Impact pillar',
  otherPillar: 'Describe the other impact pillar',
  entryType: 'Entry type',
  notes: 'Visit notes',
  photos: 'Add photos',
  consent: 'I have permission to share the people and stories shown.',
  storyNames: 'People in this story',
  photoNames: 'Names in this photo, from left to right',
};

export const metrics = {
  peopleServed: { label: 'People served', name: 'People Served', whole: true },
  employees: { label: 'Employees / jobs', name: 'Employees', whole: true },
  hours: { label: 'Work hours created', name: 'Hours Logged', whole: false },
  revenue: { label: 'Monthly revenue (SBD)', name: 'Monthly Revenue', whole: false },
};

/** @type {Record<EntryType, (keyof typeof metrics)[]>} */
export const metricFields = {
  Visit: [],
  'People served': ['peopleServed'],
  'Business metrics': ['employees', 'hours', 'revenue'],
  Story: [],
};

export const photoLimit = 4;
export const reportSchemaVersion = 2;

export function localReportDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Validate the visible fields on both devices and at intake.
 * @param {{project: string, community: string, visitDate: string, pillar: string, entryType: string}} details
 * @param {{otherPillar?: string, consent?: boolean | null, storyNames?: string, photoNames?: string[], peopleServed?: string, employees?: string, hours?: string, revenue?: string}} values
 * @param {number} photoCount
 */
export function reportFormError(details, values, photoCount) {
  const { project, community, visitDate, pillar, entryType } = details;
  const parsedDate = new Date(visitDate + 'T00:00:00Z');
  if (!project.trim() || !community.trim() || !pillar) return 'Add the project, community, and impact pillar.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate) || visitDate.startsWith('0000') || !Number.isFinite(parsedDate.getTime())
    || parsedDate.toISOString().slice(0, 10) !== visitDate) return 'Enter a valid visit date (YYYY-MM-DD).';
  if (!pillars.some((item) => item === pillar) || !Object.hasOwn(entryTypes, entryType)) return 'Choose an impact pillar and entry type.';
  if (pillar === 'Other' && !values.otherPillar?.trim()) return 'Describe the other impact pillar.';
  const selectedMetrics = metricFields[/** @type {EntryType} */ (entryType)];
  if (selectedMetrics.length && !selectedMetrics.some((key) => values[key]?.trim())) {
    return entryType === 'People served' ? 'Enter the number of people served.' : 'Add at least one business metric.';
  }
  for (const key of selectedMetrics) {
    const value = values[key]?.trim();
    if (!value) continue;
    const pattern = metrics[key].whole ? /^\d+$/ : /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;
    if (!pattern.test(value) || Number(value) > 9999999999.99) {
      return `${metrics[key].label} must be a non-negative ${metrics[key].whole ? 'whole number' : 'number with up to two decimal places'}.`;
    }
  }
  if ((entryType === 'Story' || photoCount > 0) && !values.consent) return 'Confirm permission for the story or photos.';
  if (entryType === 'Story' && !values.storyNames?.trim()) return 'Record who gave permission for the story.';
  if (photoCount && (values.photoNames?.length !== photoCount || values.photoNames.some((names) => !names.trim()))) {
    return 'Add names for each photo, or enter “No people shown”.';
  }
  return '';
}
