import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { housingLabel, tradeLabel } from '../config.js';
import { loadStyle, firstSymbolId } from '../map/style.js';
import { COUNTY_BOUNDS, MAX_BOUNDS, addCountyLayers } from '../map/county.js';

/*
  County risk map.
  - Real street basemap (Google-like colors), locked to Santa Clara County,
    with the county border outlined and everything outside softly washed out.
  - A canvas overlay draws (1) a density glow so clusters read "hotter",
    (2) a small pulsing red dot per enrollee home, and
    (3) radar-style pulses on the top hotspots to pull the eye there first.
*/

const RAMP_STOPS = [
  [0.0, [255, 150, 130, 0]],
  [0.12, [255, 120, 100, 0.24]],
  [0.35, [240, 70, 60, 0.44]],
  [0.65, [214, 30, 44, 0.62]],
  [1.0, [160, 0, 24, 0.8]],
];

function buildRamp() {
  const ramp = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let j = 0;
    while (j < RAMP_STOPS.length - 2 && t > RAMP_STOPS[j + 1][0]) j++;
    const [t0, c0] = RAMP_STOPS[j];
    const [t1, c1] = RAMP_STOPS[j + 1];
    const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    for (let c = 0; c < 4; c++) {
      const v = c0[c] + (c1[c] - c0[c]) * k;
      ramp[i * 4 + c] = c === 3 ? v * 255 : v;
    }
  }
  return ramp;
}
const RAMP = buildRamp();

// MapLibre uses 512px tiles
const metersPerPixel = (map) => (40075016.686 * Math.cos((map.getCenter().lat * Math.PI) / 180)) / 2 ** (map.getZoom() + 9);

const PADDING = { top: 120, left: 30, right: 30, bottom: 30 };

export default function HeatMap({ points, hotspots, sites, showDots, showSites, heatActive, focus }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const data = useRef({ points, hotspots, showDots });
  data.current = { points, hotspots, showDots };
  const heatCache = useRef(null);
  const markers = useRef([]);
  const siteProps = useRef({ sites, showSites, heatActive });
  siteProps.current = { sites, showSites, heatActive };
  const drawSites = useRef(() => {});

  useEffect(() => {
    let cancelled = false;
    let raf;
    let map;
    let ro;
    const canvas = document.createElement('canvas');
    canvas.className = 'heatmap-canvas';
    const ctx = canvas.getContext('2d');

    // jobsite markers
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
        addCountyLayers(map, firstSymbolId(map));
      });
      drawSites.current();

      // overlay canvas lives inside the map so markers & popups stack above it
      map.getCanvasContainer().appendChild(canvas);

      const resize = () => {
        const { clientWidth: w, clientHeight: h } = el.current;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        heatCache.current = null;
      };

      const buildHeat = () => {
        const { clientWidth: w, clientHeight: h } = el.current;
        const pad = 0.3;
        const scale = 0.5;
        const W = Math.ceil(w * (1 + 2 * pad) * scale);
        const H = Math.ceil(h * (1 + 2 * pad) * scale);
        const off = document.createElement('canvas');
        off.width = W;
        off.height = H;
        const o = off.getContext('2d');
        const r = Math.max(26, Math.min(90, 1100 / metersPerPixel(map))) * scale;
        for (const p of data.current.points) {
          const cp = map.project([p.lng, p.lat]);
          const x = (cp.x + w * pad) * scale;
          const y = (cp.y + h * pad) * scale;
          if (x < -r || y < -r || x > W + r || y > H + r) continue;
          const g = o.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(0,0,0,0.13)');
          g.addColorStop(0.45, 'rgba(0,0,0,0.07)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          o.fillStyle = g;
          o.fillRect(x - r, y - r, r * 2, r * 2);
        }
        const img = o.getImageData(0, 0, W, H);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
          const a = d[i + 3];
          if (!a) continue;
          const idx = Math.min(255, Math.round(a * 1.25)) * 4;
          d[i] = RAMP[idx];
          d[i + 1] = RAMP[idx + 1];
          d[i + 2] = RAMP[idx + 2];
          d[i + 3] = RAMP[idx + 3];
        }
        o.putImageData(img, 0, 0);
        // anchor = geographic point under the image's top-left corner
        const anchor = map.unproject([-w * pad, -h * pad]);
        heatCache.current = { canvas: off, anchor, zoom: map.getZoom(), pad, w, h };
      };

      const draw = (t) => {
        raf = requestAnimationFrame(draw);
        const { clientWidth: w, clientHeight: h } = el.current;
        ctx.clearRect(0, 0, w, h);
        if (!heatCache.current) buildHeat();
        const hc = heatCache.current;
        const a = map.project(hc.anchor);
        const s = 2 ** (map.getZoom() - hc.zoom);

        // 1. density glow, breathing slowly
        const breathe = 0.5 + 0.5 * Math.sin((t / 2600) * Math.PI * 2);
        ctx.globalAlpha = 0.72 + 0.28 * breathe;
        ctx.drawImage(hc.canvas, a.x, a.y, hc.w * (1 + 2 * hc.pad) * s, hc.h * (1 + 2 * hc.pad) * s);
        ctx.globalAlpha = 1;

        const zoom = map.getZoom() + 1; // Leaflet-equivalent zoom for sizing
        const dotR = Math.max(1.5, Math.min(4.2, (zoom - 8.2) * 1.1));

        // 2. hotspot radar pulses (biggest clusters draw the eye first)
        const hs = data.current.hotspots || [];
        const maxCount = Math.max(1, ...hs.map((x) => x.count));
        hs.forEach((spot, i) => {
          const c = map.project([spot.lng, spot.lat]);
          const strength = spot.count / maxCount;
          const base = Math.max(24, Math.min(70, 900 / metersPerPixel(map))) * (0.55 + 0.65 * Math.sqrt(strength));
          for (let k = 0; k < 2; k++) {
            const p = (t / 2400 + k * 0.5 + i * 0.13) % 1;
            ctx.beginPath();
            ctx.arc(c.x, c.y, base * (0.5 + p * 1.4), 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(200, 16, 40, ${(1 - p) * 0.55 * (0.35 + 0.65 * strength)})`;
            ctx.lineWidth = 1.5 + 1.5 * strength;
            ctx.stroke();
          }
        });

        // 3. individual homes
        if (data.current.showDots) {
          let me = null;
          for (const p of data.current.points) {
            const c = map.project([p.lng, p.lat]);
            if (c.x < -20 || c.y < -20 || c.x > w + 20 || c.y > h + 20) continue;
            if (p.isMe) {
              me = { x: c.x, y: c.y, label: `${p.name || 'Demo user'} (you)` };
              continue;
            }
            const ph = (t / 1900 + p._phase) % 1;
            const ring = dotR + ph * (3 + 1.6 * Math.sqrt(p._density));
            ctx.beginPath();
            ctx.arc(c.x, c.y, ring, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(230, 30, 50, ${(1 - ph) * (0.08 + Math.min(0.22, p._density / 80))})`;
            ctx.fill();
            ctx.beginPath();
            ctx.arc(c.x, c.y, dotR, 0, Math.PI * 2);
            ctx.fillStyle = '#d3172e';
            ctx.fill();
            ctx.lineWidth = 0.8;
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.stroke();
          }
          if (me) {
            const ph = (t / 1400) % 1;
            ctx.beginPath();
            ctx.arc(me.x, me.y, 6 + ph * 14, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(255, 190, 40, ${1 - ph})`;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(me.x, me.y, 6, 0, Math.PI * 2);
            ctx.fillStyle = '#ffc928';
            ctx.fill();
            ctx.strokeStyle = '#5a0b0b';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = '#5a0b0b';
            ctx.strokeStyle = 'rgba(255,255,255,0.9)';
            ctx.lineWidth = 3;
            ctx.strokeText(me.label, me.x + 10, me.y - 8);
            ctx.fillText(me.label, me.x + 10, me.y - 8);
          }
        }
      };

      resize();
      raf = requestAnimationFrame(draw);
      ro = new ResizeObserver(() => resize());
      ro.observe(el.current);
      map.on('moveend', () => { heatCache.current = null; });

      // click a dot to see the (anonymized) enrollee
      map.on('click', (e) => {
        if (!data.current.showDots) return;
        let best = null;
        let bd = 81;
        for (const p of data.current.points) {
          const c = map.project([p.lng, p.lat]);
          const d = (c.x - e.point.x) ** 2 + (c.y - e.point.y) ** 2;
          if (d < bd) { bd = d; best = p; }
        }
        if (!best) return;
        new maplibregl.Popup({ className: 'pt-popup', offset: 8, maxWidth: '260px' })
          .setLngLat([best.lng, best.lat])
          .setHTML(
            `<b>${best.isMe ? `${best.name} (you)` : 'Enrollee #' + best.id.slice(1)}</b>
             <div>${tradeLabel(best.trade)} · ${best.age}</div>
             <div>${housingLabel(best.housing)}${best.livesAlone ? ' · <span class="alone">lives alone</span>' : ''}</div>
             <div class="muted">${best.area} · ${best._density} enrollees within 800 m</div>`
          )
          .addTo(map);
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      markers.current.forEach((mk) => mk.remove());
      markers.current = [];
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  // rebuild glow whenever the point set changes
  useEffect(() => { heatCache.current = null; }, [points]);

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
