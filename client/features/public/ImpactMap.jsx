import { PageCopy, usePublicContent } from './PublicContent.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import './impact-map.css';
import { publicMarkersFromResponse } from './mapData.js';
import { ORG_SHORT_NAME } from '../../../server/lib/org-brand.js';

const SOLOMON_BOUNDS = [[-12.5, 155], [-5, 171]];
// City-level coordinates for Honiara only (never a street address).
const HONIARA_BASE_COORDS = { latitude: -9.4333, longitude: 159.95 };
const displayDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function pinTooltip(marker) {
  const tooltip = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = marker.title;
  tooltip.append(title);
  if (marker.isBaseMarker && marker.summary) {
    const baseLine = document.createElement('div');
    baseLine.textContent = marker.summary;
    tooltip.append(baseLine);
    return tooltip;
  }
  for (const { summary } of marker.activities.slice(0, 3)) {
    const activity = document.createElement('div');
    activity.textContent = summary;
    tooltip.append(activity);
  }
  if (marker.activities.length > 3) {
    const more = document.createElement('div');
    more.textContent = 'Select the pin to see all activities.';
    tooltip.append(more);
  }
  return tooltip;
}

export function ImpactMap() {
  const content = usePublicContent();
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [mapReady, setMapReady] = useState(false);
  const mapElement = useRef(null);
  const mapInstance = useRef(null);
  const markerLayer = useRef(null);
  const leaflet = useRef(null);

  const approvedMarkers = useMemo(() => publicMarkersFromResponse(payload), [payload]);
  const baseTitle = content('home.map.base-title').trim() || 'Honiara';
  const baseSummary = content('home.map.base-summary').trim();

  const baseMarker = useMemo(() => {
    if (!baseSummary) return null;
    return {
      id: 'src-honiara-base',
      title: baseTitle,
      latitude: HONIARA_BASE_COORDS.latitude,
      longitude: HONIARA_BASE_COORDS.longitude,
      summary: baseSummary,
      activities: [],
      isBaseMarker: true,
    };
  }, [baseTitle, baseSummary]);

  const markers = approvedMarkers.length > 0 ? approvedMarkers : (baseMarker ? [baseMarker] : []);
  const shouldHideSection = (payload !== null || error) && markers.length === 0;
  const selected = markers.find((item) => item.id === selectedId) || null;

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/map', { signal: controller.signal })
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
      });
      map.fitBounds(SOLOMON_BOUNDS);
      // OpenStreetMap supplies the base tiles. Approved report pins come from the site's own API.
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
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
    if (!L || !layer) return;
    layer.clearLayers();
    for (const marker of markers) {
      L.circleMarker([marker.latitude, marker.longitude], {
        radius: 9, color: '#17302c', weight: 2, fillColor: '#e6a546', fillOpacity: 1,
      }).addTo(layer)
        .bindTooltip(pinTooltip(marker), { direction: 'auto', className: 'impact-map-tooltip' })
        .on('click', () => setSelectedId(marker.id));
    }
  }, [markers, mapReady]);

  if (shouldHideSection) return null;

  const showingBaseOnly = approvedMarkers.length === 0 && Boolean(baseMarker);

  return (
    <div className="src-band src-band--cream">
      <div className="src-container">
        <section className="impact-map-section" id="impact-map" aria-labelledby="impact-map-title">
          <p className="eyebrow"><PageCopy fieldId="home.map.label" /></p>
          <h2 id="impact-map-title"><PageCopy fieldId="home.map.heading" /></h2>
          <p><PageCopy fieldId="home.map.body" /></p>
          <div className="impact-map-layout">
            <div className="impact-map-canvas" ref={mapElement} role="region" aria-label="Interactive map of the Solomon Islands; project locations are also listed beside the map" />
            <div className="impact-map-details" aria-live="polite">
              {showingBaseOnly ? (
                <>
                  <h3>Where our team is based</h3>
                  <ul className="impact-map-list">
                    <li>
                      <button
                        type="button"
                        aria-pressed={selectedId === baseMarker.id}
                        onClick={() => {
                          setSelectedId(baseMarker.id);
                          mapInstance.current?.setView([baseMarker.latitude, baseMarker.longitude], 9);
                        }}
                      >
                        <span>{baseMarker.title}</span>
                        <small>{ORG_SHORT_NAME} base</small>
                      </button>
                    </li>
                  </ul>
                  <p><PageCopy fieldId="home.map.base-summary" /></p>
                </>
              ) : markers.length > 0 ? (
                <>
                  <h3>Explore by town</h3>
                  <p>Select a town to zoom to its pin and see verified work there.</p>
                  <ul className="impact-map-list">{markers.map((marker) =>
                    <li key={marker.id}><button type="button" aria-pressed={selectedId === marker.id}
                      onClick={() => {
                        setSelectedId(marker.id);
                        mapInstance.current?.setView([marker.latitude, marker.longitude], 9);
                      }}><span>{marker.title}</span>
                      {marker.activities.length > 0 && <small>{marker.activities.length} {marker.activities.length === 1 ? 'activity' : 'activities'}</small>}
                    </button></li>)}</ul>
                  {selected && <article className="impact-map-selected">
                    <h3>{selected.title}</h3>
                    {selected.pillar && <p>{selected.pillar}</p>}
                    {selected.summary && <p>{selected.summary}</p>}
                    {selected.activities.length > 0 && <ul className="impact-map-activities">
                      {selected.activities.map(({ summary, date }, index) => <li key={index}>
                        <p>{summary}</p>
                        <time dateTime={date}>{displayDate.format(new Date(date + 'T00:00:00Z'))}</time>
                      </li>)}
                    </ul>}
                    {selected.photoUrl && <img src={selected.photoUrl} alt={`Approved public view of ${selected.title}`} loading="lazy" />}
                  </article>}
                </>
              ) : (
                <p>Loading map…</p>
              )}
            </div>
          </div>
          <p className="impact-map-note">Map tiles © OpenStreetMap contributors. Hover over a pin for a quick summary. Select a pin or town for details.</p>
        </section>
      </div>
    </div>
  );
}
