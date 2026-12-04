import { PageCopy, usePublicContent } from './PublicContent.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import './impact-map.css';
import { publicMarkersFromResponse } from './mapData.js';
import { illustrativeMapPhoto } from './mapPhotos.js';
import { ORG_SHORT_NAME } from '../../../server/lib/org-brand.js';

const SOLOMON_BOUNDS = [[-12.5, 155], [-5, 171]];
const HONIARA_BASE_COORDS = { latitude: -9.4333, longitude: 159.95 };
const displayDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function markerTheme(marker) {
  const pillar = marker.pillars?.[0]?.toLowerCase() || '';
  if (pillar.includes('education')) return 'education';
  if (pillar.includes('job')) return 'jobs';
  return 'needs';
}

function pinTooltip(marker) {
  const tooltip = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = marker.title;
  tooltip.append(title);
  const detail = document.createElement('div');
  detail.textContent = marker.isBaseMarker
    ? marker.summary
    : `${marker.reportCount} verified ${marker.reportCount === 1 ? 'report' : 'reports'}`;
  tooltip.append(detail);
  return tooltip;
}

export function ImpactMap() {
  const content = usePublicContent();
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [activePillar, setActivePillar] = useState('all');
  const [mapReady, setMapReady] = useState(false);
  const mapElement = useRef(null);
  const mapInstance = useRef(null);
  const markerLayer = useRef(null);
  const leaflet = useRef(null);

  const approvedMarkers = useMemo(() => publicMarkersFromResponse(payload), [payload]);
  const baseTitle = content('home.map.base-title').trim() || 'Honiara';
  const baseSummary = content('home.map.base-summary').trim();
  const baseMarker = useMemo(() => baseSummary ? {
    id: 'src-honiara-base', title: baseTitle, ...HONIARA_BASE_COORDS,
    summary: baseSummary, reportCount: 0, pillars: [], activities: [], isBaseMarker: true,
  } : null, [baseTitle, baseSummary]);
  const markers = approvedMarkers.length > 0 ? approvedMarkers : (baseMarker ? [baseMarker] : []);
  const pillars = useMemo(() => [...new Set(approvedMarkers.flatMap((marker) => marker.pillars))].sort(), [approvedMarkers]);
  const visibleMarkers = activePillar === 'all'
    ? markers : markers.filter((marker) => marker.pillars.includes(activePillar));
  const shouldHideSection = (payload !== null || error) && markers.length === 0;
  const selected = visibleMarkers.find((item) => item.id === selectedId) || visibleMarkers[0] || null;
  const reportTotal = approvedMarkers.reduce((total, marker) => total + marker.reportCount, 0);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/map', { signal: controller.signal, cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Map unavailable');
        return response.json();
      })
      .then(setPayload)
      .catch((caught) => { if (caught.name !== 'AbortError') setError(true); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (shouldHideSection) return undefined;
    let cancelled = false;
    import('leaflet').then((module) => {
      if (cancelled || !mapElement.current) return;
      const L = module.default || module;
      leaflet.current = L;
      const map = L.map(mapElement.current, {
        scrollWheelZoom: false,
        maxBounds: [[-16, 148], [1, 174]],
        zoomControl: false,
      });
      map.fitBounds(SOLOMON_BOUNDS);
      L.control.zoom({ position: 'bottomright' }).addTo(map);
      // OpenStreetMap supplies basemap tiles. Report markers come from our consent-filtered API.
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 14,
      }).addTo(map);
      markerLayer.current = L.layerGroup().addTo(map);
      mapInstance.current = map;
      setMapReady(true);
    }).catch(() => { if (!cancelled) setError(true); });
    return () => {
      cancelled = true;
      mapInstance.current?.remove();
      mapInstance.current = null;
      markerLayer.current = null;
      leaflet.current = null;
    };
  }, [shouldHideSection]);

  useEffect(() => {
    const L = leaflet.current;
    const layer = markerLayer.current;
    const map = mapInstance.current;
    if (!L || !layer || !map) return;
    layer.clearLayers();
    for (const marker of visibleMarkers) {
      const icon = L.divIcon({
        className: 'impact-marker-shell',
        html: `<span class="impact-marker impact-marker--${markerTheme(marker)}"><b>${marker.reportCount || '•'}</b></span>`,
        iconSize: [42, 48], iconAnchor: [21, 45], tooltipAnchor: [0, -38],
      });
      L.marker([marker.latitude, marker.longitude], { icon, title: marker.title })
        .addTo(layer)
        .bindTooltip(pinTooltip(marker), { direction: 'top', className: 'impact-map-tooltip' })
        .on('click', () => setSelectedId(marker.id));
    }
    if (visibleMarkers.length === 1) map.setView([visibleMarkers[0].latitude, visibleMarkers[0].longitude], 8);
    else if (visibleMarkers.length > 1) {
      map.fitBounds(L.latLngBounds(visibleMarkers.map((marker) => [marker.latitude, marker.longitude])), {
        padding: [45, 45], maxZoom: 8,
      });
    }
  }, [visibleMarkers, mapReady]);

  if (shouldHideSection) return null;
  const showingBaseOnly = approvedMarkers.length === 0 && Boolean(baseMarker);
  const illustrativePhoto = illustrativeMapPhoto(selected);
  const chooseMarker = (marker) => {
    setSelectedId(marker.id);
    mapInstance.current?.setView([marker.latitude, marker.longitude], 9);
  };

  return <div className="src-band src-band--cream">
    <div className="src-container">
      <section className="impact-map-section" id="impact-map" aria-labelledby="impact-map-title">
        <div className="impact-map-heading">
          <div>
            <p className="eyebrow"><PageCopy fieldId="home.map.label" /></p>
            <h2 id="impact-map-title"><PageCopy fieldId="home.map.heading" /></h2>
            <p><PageCopy fieldId="home.map.body" /></p>
          </div>
          {!showingBaseOnly && approvedMarkers.length > 0 && <dl className="impact-map-stats">
            <div><dt>Locations</dt><dd>{approvedMarkers.length}</dd></div>
            <div><dt>Verified reports</dt><dd>{reportTotal}</dd></div>
            {payload?.asOf && <div><dt>Updated</dt><dd>{displayDate.format(new Date(`${payload.asOf}T00:00:00Z`))}</dd></div>}
          </dl>}
        </div>

        {pillars.length > 1 && <div className="impact-map-filters" aria-label="Filter map by program area">
          <button type="button" aria-pressed={activePillar === 'all'} onClick={() => setActivePillar('all')}>All work</button>
          {pillars.map((pillar) => <button key={pillar} type="button" aria-pressed={activePillar === pillar}
            onClick={() => setActivePillar(pillar)}>{pillar}</button>)}
        </div>}

        <div className="impact-map-layout">
          <div className="impact-map-canvas" ref={mapElement} role="region"
            aria-label="Interactive map of approved SR&C work across the Solomon Islands; the same locations are listed beside the map" />
          <aside className="impact-map-details" aria-live="polite">
            {showingBaseOnly ? <>
              <p className="impact-map-card-label">Where our team is based</p>
              <h3>{baseMarker.title}</h3>
              <p>{baseMarker.summary}</p>
              <button type="button" className="impact-map-focus" onClick={() => chooseMarker(baseMarker)}>Show on map</button>
            </> : selected ? <>
              {(selected.photoUrl || illustrativePhoto) && <figure className="impact-map-photo">
                <div className="impact-map-photo-frame">
                  <img src={selected.photoUrl || illustrativePhoto.src}
                    alt={selected.photoUrl ? `Approved field report from ${selected.title}` : illustrativePhoto.alt}
                    loading="lazy" />
                  {!selected.photoUrl && <span>Illustrative</span>}
                </div>
                <figcaption>{selected.photoUrl
                  ? 'Approved field-report photo'
                  : <>Client-provided {ORG_SHORT_NAME} program photo from {illustrativePhoto.location}; not tied to this report.</>}
                </figcaption>
              </figure>}
              <p className="impact-map-card-label">Selected location</p>
              <h3>{selected.title}</h3>
              <p className="impact-map-verified">✓ {selected.reportCount} verified {selected.reportCount === 1 ? 'report' : 'reports'}</p>
              {selected.pillars.length > 0 && <ul className="impact-map-pills" aria-label="Program areas">
                {selected.pillars.map((pillar) => <li key={pillar}>{pillar}</li>)}
              </ul>}
              <ol className="impact-map-activities">{selected.activities.map(({ summary, date, project }, index) => <li key={`${date}-${index}`}>
                <p>{summary}</p>
                <div>{project && <span>{project}</span>}<time dateTime={date}>{displayDate.format(new Date(`${date}T00:00:00Z`))}</time></div>
              </li>)}</ol>
            </> : <p>Loading verified locations…</p>}

            {!showingBaseOnly && visibleMarkers.length > 0 && <div className="impact-map-location-nav">
              <h4>Explore locations</h4>
              <ul>{visibleMarkers.map((marker) => <li key={marker.id}>
                <button type="button" aria-pressed={selected?.id === marker.id} onClick={() => chooseMarker(marker)}>
                  <span>{marker.title}</span><small>{marker.reportCount}</small>
                </button>
              </li>)}</ul>
            </div>}
          </aside>
        </div>
        <p className="impact-map-note">Pins use community-level locations, never private household coordinates. Photos marked illustrative are presentation examples, not evidence from the selected report. Map © OpenStreetMap contributors.</p>
      </section>
    </div>
  </div>;
}
