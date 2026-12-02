// Defensive display filter. The server must still enforce publication and consent.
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
    pillar: typeof entry.pillar === 'string' ? entry.pillar : '',
    summary: typeof entry.summary === 'string' ? entry.summary : '',
    activities: Array.isArray(entry.activities) ? entry.activities.filter((item) =>
      typeof item?.summary === 'string' && item.summary.length > 0
      && typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
      && Number.isFinite(Date.parse(item.date + 'T00:00:00Z'))
    ).map(({ summary, date }) => ({ summary, date })) : [],
    latitude: entry.latitude,
    longitude: entry.longitude,
    photoUrl: entry.photoConsentGranted === true
      && typeof entry.photoUrl === 'string'
      && /^\/media\/public\/[a-zA-Z0-9/_-]+\.(?:jpg|jpeg|png|webp)$/.test(entry.photoUrl)
      ? entry.photoUrl : null,
  }));
}
