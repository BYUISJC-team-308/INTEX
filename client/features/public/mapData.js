// Defensive display filter. The server must still enforce publication and consent.
export function publicMarkersFromResponse(payload) {
  if (!payload || !Array.isArray(payload.entries)) return [];
  return payload.entries.filter((entry) =>
    entry?.status === 'approved'
    && entry.consentGranted === true
    && entry.visibility === 'public'
    && entry.locationPrecision === 'community'
    && entry.withdrawnAt == null
    && typeof entry.id === 'string'
    && typeof entry.title === 'string'
    && Number.isFinite(entry.latitude)
    && Number.isFinite(entry.longitude)
    && entry.latitude >= -12.5 && entry.latitude <= -5
    && entry.longitude >= 155 && entry.longitude <= 168.5
  ).map((entry) => ({
    id: entry.id,
    title: entry.title,
    pillar: typeof entry.pillar === 'string' ? entry.pillar : '',
    summary: typeof entry.summary === 'string' ? entry.summary : '',
    latitude: entry.latitude,
    longitude: entry.longitude,
    photoUrl: entry.photoConsentGranted === true
      && typeof entry.photoUrl === 'string'
      && /^\/media\/public\/[a-zA-Z0-9/_-]+\.(?:jpg|jpeg|png|webp)$/.test(entry.photoUrl)
      ? entry.photoUrl : null,
  }));
}
