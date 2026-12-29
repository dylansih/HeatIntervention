import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { housingLabel, tradeLabel } from '../config.js';
import { loadStyle, firstSymbolId } from '../map/style.js';
import { COUNTY_BOUNDS, MAX_BOUNDS, addCountyLayers } from '../map/county.js';

/*
  County risk map.
  Real street basemap locked to Santa Clara County, with the county outlined.
  Enrollee homes and the density shading are native map layers, so they are
  drawn in the same frame as the streets and stay locked in place while panning.
*/

const PADDING = { top: 120, left: 30, right: 30, bottom: 30 };

const toGeoJSON = (points) => ({
  type: 'FeatureCollection',
  features: points.map((p) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
    properties: {
      id: p.id,
      isMe: !!p.isMe,
      label: p.isMe ? `${p.name || 'Demo user'} (you)` : '',
    },
  })),
});

function addPointLayers(map, beforeLabels) {
  map.addSource('homes', { type: 'geojson', data: toGeoJSON([]) });

  // Density shading: transparent where homes are sparse, deeper red where they cluster.
  map.addLayer(
    {
      id: 'homes-density',
      type: 'heatmap',
      source: 'homes',
      maxzoom: 17,
      paint: {
        'heatmap-weight': 1,
        'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 11, 0.85, 14, 1.2],
        'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 8, 13, 10, 22, 12, 34, 15, 60],
        'heatmap-color': [
          'interpolate', ['linear'], ['heatmap-density'],
          0, 'rgba(230, 60, 60, 0)',
          0.15, 'rgba(235, 80, 70, 0.12)',
          0.4, 'rgba(222, 50, 55, 0.3)',
          0.7, 'rgba(200, 25, 40, 0.48)',
          1, 'rgba(160, 5, 25, 0.62)',
        ],
        'heatmap-opacity': 0.9,
      },
    },
    beforeLabels
  );

  map.addLayer({
    id: 'homes-dots',
    type: 'circle',
    source: 'homes',
    filter: ['!', ['get', 'isMe']],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 1.6, 10, 2.4, 12, 3.4, 15, 5],
      'circle-color': '#d3172e',
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 8, 0.4, 12, 1],
      'circle-stroke-opacity': 0.9,
    },
  });

  map.addLayer({
    id: 'homes-me',
    type: 'circle',
    source: 'homes',
    filter: ['get', 'isMe'],
    paint: {
      'circle-radius': 7,
      'circle-color': '#ffc928',
      'circle-stroke-color': '#5a0b0b',
      'circle-stroke-width': 2,
    },
  });

  map.addLayer({
    id: 'homes-me-label',
    type: 'symbol',
    source: 'homes',
    filter: ['get', 'isMe'],
    layout: {
      'text-field': ['get', 'label'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 12,
      'text-anchor': 'left',
      'text-offset': [0.9, -0.6],
      'text-allow-overlap': true,
    },
    paint: { 'text-color': '#5a0b0b', 'text-halo-color': '#ffffff', 'text-halo-width': 2 },
  });
}

export default function HeatMap({ points, sites, showDots, showSites, heatActive, focus }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const ready = useRef(false);
  const latest = useRef({ points, showDots });
  latest.current = { points, showDots };
  const markers = useRef([]);
  const siteProps = useRef({ sites, showSites, heatActive });
  siteProps.current = { sites, showSites, heatActive };
  const drawSites = useRef(() => {});
  const syncPoints = useRef(() => {});

  useEffect(() => {
    let cancelled = false;
    let map;

    syncPoints.current = () => {
      if (!map || !ready.current) return;
      map.getSource('homes').setData(toGeoJSON(latest.current.points));
      const vis = latest.current.showDots ? 'visible' : 'none';
      ['homes-dots', 'homes-me', 'homes-me-label'].forEach((id) => map.setLayoutProperty(id, 'visibility', vis));
    };

    drawSites.current = () => {
      const m = mapRef.current;
      markers.current.forEach((mk) => mk.remove());
      markers.current = [];
      const { sites: list, showSites: show, heatActive: hot } = siteProps.current;
      if (!m || !show) return;
      for (const s of list) {
        const node = document.createElement('div');
        const live = hot && s.team;
        node.innerHTML = `<div class="site-marker ${live ? 'dispatched' : ''}">${live ? '🐕' : '🦺'}<span>${s.workers}</span></div>`;
        const popup = new maplibregl.Popup({ closeButton: false, offset: 16, className: 'site-pop' }).setHTML(
          `<b>${s.name}</b><br>${s.area} · ${s.workers} enrolled workers<br>Shift ends ${s.shiftEnd}` +
            (live ? `<br><b>🐾 ${s.team.dog} & ${s.team.handler} arrive ${s.arrival}</b>` : '')
        );
        node.addEventListener('mouseenter', () => popup.setLngLat([s.lng, s.lat]).addTo(m));
        node.addEventListener('mouseleave', () => popup.remove());
        markers.current.push(new maplibregl.Marker({ element: node }).setLngLat([s.lng, s.lat]).addTo(m));
      }
    };

    loadStyle().then((style) => {
      if (cancelled) return;
      map = new maplibregl.Map({
        container: el.current,
        style: typeof style === 'string' ? style : structuredClone(style),
        bounds: COUNTY_BOUNDS,
        fitBoundsOptions: { padding: PADDING },
        maxBounds: MAX_BOUNDS,
        maxZoom: 16,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: { compact: true },
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
      mapRef.current = map;

      map.on('load', () => {
        const labels = firstSymbolId(map);
        addCountyLayers(map, labels);
        addPointLayers(map, labels);
        ready.current = true;
        syncPoints.current();
      });
      drawSites.current();

      // click a dot to see the (anonymized) enrollee
      map.on('click', (e) => {
        if (!ready.current || !latest.current.showDots) return;
        const box = [[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]];
        const hit = map.queryRenderedFeatures(box, { layers: ['homes-me', 'homes-dots'] })[0];
        if (!hit) return;
        const p = latest.current.points.find((q) => q.id === hit.properties.id);
        if (!p) return;
        new maplibregl.Popup({ className: 'pt-popup', offset: 8, maxWidth: '260px' })
          .setLngLat([p.lng, p.lat])
          .setHTML(
            `<b>${p.isMe ? `${p.name} (you)` : 'Enrollee #' + p.id.slice(1)}</b>
             <div>${tradeLabel(p.trade)} · ${p.age}</div>
             <div>${housingLabel(p.housing)}${p.livesAlone ? ' · <span class="alone">lives alone</span>' : ''}</div>
             <div class="muted">${p.area} · ${p._density} enrollees within 800 m</div>`
          )
          .addTo(map);
      });
      map.on('mousemove', (e) => {
        if (!ready.current) return;
        const hit = latest.current.showDots && map.queryRenderedFeatures(e.point, { layers: ['homes-me', 'homes-dots'] }).length;
        map.getCanvas().style.cursor = hit ? 'pointer' : '';
      });
    });

    return () => {
      cancelled = true;
      ready.current = false;
      markers.current.forEach((mk) => mk.remove());
      markers.current = [];
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => { syncPoints.current(); }, [points, showDots]);
  useEffect(() => { drawSites.current(); }, [sites, showSites, heatActive]);

  useEffect(() => {
    if (focus && mapRef.current) mapRef.current.flyTo({ center: [focus.lng, focus.lat], zoom: focus.zoom ?? 11.5, duration: 900 });
  }, [focus]);

  return (
    <div className="heatmap">
      <div ref={el} className="heatmap-gl" />
    </div>
  );
}
