import { usePublicContent } from './PublicContent.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import './impact-map.css';
import { publicMarkersFromResponse } from './mapData.js';

const SOLOMON_BOUNDS = [[-12.5, 155], [-5, 171]];
const displayDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function pinTooltip(marker) {
  const tooltip = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = marker.title;
  tooltip.append(title);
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
  const markers = useMemo(() => publicMarkersFromResponse(payload), [payload]);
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
  }, []);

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

  return <section className="section impact-map-section" id="impact-map" aria-labelledby="impact-map-title">
    <p className="eyebrow">{content("home.map.label")}</p>
    <h2 id="impact-map-title">{content("home.map.heading")}</h2>
    <p>{content("home.map.body")}</p>
    <div className="impact-map-layout">
      <div className="impact-map-canvas" ref={mapElement} role="region" aria-label="Interactive map of the Solomon Islands; project details are also listed beside the map" />
      <div className="impact-map-details" aria-live="polite">
        {error ? <p>Map information is temporarily unavailable.</p>
          : payload === null ? <p>Loading map information…</p>
            : markers.length === 0 ? <p>{content("home.map.empty")}</p>
              : <>
                <h3>Explore by town</h3>
                <p>Select a town to zoom to its pin and see what the charity did there.</p>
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
              </>}
      </div>
    </div>
    <p className="impact-map-note">Map tiles © OpenStreetMap contributors. Hover over a pin for a quick summary. Select a pin or town for details.</p>
  </section>;
}
