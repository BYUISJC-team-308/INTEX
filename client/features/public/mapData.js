// Defensive display filter. The server must still enforce publication and consent.
export function publicPillarLabel(pillar) {
  if (pillar === 'Basic Human Needs') return 'Clean water & shelter';
  if (pillar === 'Job Creation') return 'Job creation';
  return pillar;
}

export function publicMarkersFromResponse(payload) {
  if (!payload || !Array.isArray(payload.entries)) return [];
  return payload.entries.filter((entry) =>
    entry?.status === 'approved'
    && entry.consentGranted === true
    && entry.visibility === 'public'
    && entry.locationPrecision === 'community'
    && entry.withdrawnAt == null
    && entry.deletedAt == null
    && typeof entry.id === 'string'
    && typeof entry.title === 'string'
    && Number.isFinite(entry.latitude)
    && Number.isFinite(entry.longitude)
    && entry.latitude >= -12.5 && entry.latitude <= -5
    && entry.longitude >= 155 && entry.longitude <= 171
  ).map((entry) => ({
    id: entry.id,
    title: entry.title,
    pillars: Array.isArray(entry.pillars)
      ? entry.pillars.filter((pillar) => typeof pillar === 'string' && pillar.length > 0 && pillar.length <= 80)
      : [],
    summary: typeof entry.summary === 'string' ? entry.summary : '',
    reportCount: Number.isInteger(entry.reportCount) && entry.reportCount > 0
      ? entry.reportCount : entry.activities?.length ?? 0,
    activities: Array.isArray(entry.activities) ? entry.activities.filter((item) =>
      typeof item?.summary === 'string' && item.summary.length > 0
      && typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
      && Number.isFinite(Date.parse(item.date + 'T00:00:00Z'))
    ).map(({ summary, date, project, pillars }) => ({
      summary,
      date,
      project: typeof project === 'string' && project.length <= 160 ? project : '',
      pillars: Array.isArray(pillars)
        ? pillars.filter((pillar) => typeof pillar === 'string' && pillar.length > 0 && pillar.length <= 80)
        : [],
    })) : [],
    latitude: entry.latitude,
    longitude: entry.longitude,
    photoUrl: entry.photoConsentGranted === true
      && typeof entry.photoUrl === 'string'
      && /^\/media\/public\/[a-zA-Z0-9/_-]+\.(?:jpg|jpeg|png|webp)$/.test(entry.photoUrl)
      ? entry.photoUrl : null,
  }));
}
