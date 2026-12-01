import { useEffect, useRef } from 'react';
import L from 'leaflet';
import county from '../data/santa-clara-county.json';
import { housingLabel, tradeLabel } from '../config.js';

/*
  County risk map.
  - Neutral base: warm tan inside the county, soft blue wash outside.
  - Canvas overlay draws (1) a density glow so clusters read "hotter",
    (2) a small pulsing red dot per enrollee home, and
    (3) radar-style pulses on the top hotspots to pull the eye there first.
*/

const RAMP_STOPS = [
  [0.0, [255, 150, 130, 0]],
  [0.12, [255, 125, 105, 0.22]],
  [0.35, [242, 78, 66, 0.42]],
  [0.65, [214, 34, 44, 0.6]],
  [1.0, [160, 0, 24, 0.78]],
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

const metersPerPixel = (map) => (40075016.686 * Math.cos((map.getCenter().lat * Math.PI) / 180)) / 2 ** (map.getZoom() + 8);

export default function HeatMap({ points, hotspots, sites, showDots, showSites, heatActive, onReady, focus }) {
  const el = useRef(null);
  const canvasRef = useRef(null);
  const mapRef = useRef(null);
  const data = useRef({ points, hotspots, showDots });
  data.current = { points, hotspots, showDots };
  const heatCache = useRef(null);
  const siteLayer = useRef(null);

  // map + layers
  useEffect(() => {
    const map = L.map(el.current, {
      zoomControl: true,
      attributionControl: true,
      minZoom: 9,
      maxZoom: 16,
      zoomSnap: 0.5,
    });
    map.attributionControl.setPrefix(false);
    map.zoomControl.setPosition('bottomright');

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      attribution: '© OpenStreetMap contributors © CARTO',
      className: 'tan-tiles',
    }).addTo(map);

    // Outside-county wash (world ring with the county as a hole)
    const ring = county.geometry.coordinates[0].map(([lng, lat]) => [lat, lng]);
    L.polygon(
      [
        [[-85, -180], [-85, 180], [85, 180], [85, -180]],
        ring,
      ],
      { stroke: false, fillColor: '#cfe2ea', fillOpacity: 0.72, interactive: false }
    ).addTo(map);
    L.polygon(ring, { color: '#8b5e4a', weight: 1.4, opacity: 0.7, dashArray: '5 5', fill: false, interactive: false }).addTo(map);

    map.createPane('labels');
    map.getPane('labels').style.zIndex = 420;
    map.getPane('labels').style.pointerEvents = 'none';
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      pane: 'labels',
      opacity: 0.75,
    }).addTo(map);

    map.fitBounds([[36.98, -122.16], [37.46, -121.55]], { paddingTopLeft: [0, 110] });
    mapRef.current = map;
    siteLayer.current = L.layerGroup().addTo(map);

    // Overlay canvas
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf;
    let hidden = false;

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
        const cp = map.latLngToContainerPoint([p.lat, p.lng]);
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
      const anchor = map.containerPointToLatLng([0, 0]);
      heatCache.current = { canvas: off, anchor, pad, scale, w, h };
    };

    const draw = (t) => {
      raf = requestAnimationFrame(draw);
      const { clientWidth: w, clientHeight: h } = el.current;
      ctx.clearRect(0, 0, w, h);
      if (hidden) return;
      if (!heatCache.current) buildHeat();
      const hc = heatCache.current;
      const a = map.latLngToContainerPoint(hc.anchor);

      // 1. density glow, breathing slowly
      const breathe = 0.5 + 0.5 * Math.sin((t / 2600) * Math.PI * 2);
      ctx.globalAlpha = 0.72 + 0.28 * breathe;
      ctx.drawImage(hc.canvas, a.x - hc.w * hc.pad, a.y - hc.h * hc.pad, hc.w * (1 + 2 * hc.pad), hc.h * (1 + 2 * hc.pad));
      ctx.globalAlpha = 1;

      const zoom = map.getZoom();
      const dotR = Math.max(1.5, Math.min(4.2, (zoom - 8.2) * 1.1));

      // 2. hotspot radar pulses (biggest clusters draw the eye first)
      const hs = data.current.hotspots || [];
      const maxCount = Math.max(1, ...hs.map((x) => x.count));
      hs.forEach((spot, i) => {
        const c = map.latLngToContainerPoint([spot.lat, spot.lng]);
        const strength = spot.count / maxCount;
        const base = Math.max(24, Math.min(70, 900 / metersPerPixel(map))) * (0.55 + 0.65 * Math.sqrt(strength));
        for (let k = 0; k < 2; k++) {
          const p = ((t / 2400 + k * 0.5 + i * 0.13) % 1);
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
          const c = map.latLngToContainerPoint([p.lat, p.lng]);
          if (c.x < -20 || c.y < -20 || c.x > w + 20 || c.y > h + 20) continue;
          if (p.isMe) { me = c; me.label = `${p.name || 'Demo user'} (you)`; continue; }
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
    const ro = new ResizeObserver(() => { map.invalidateSize(); resize(); });
    ro.observe(el.current);
    map.on('zoomstart', () => { hidden = true; });
    map.on('zoomend', () => { hidden = false; heatCache.current = null; });
    map.on('moveend', () => { heatCache.current = null; });

    // click a dot to see the (anonymized) enrollee
    map.on('click', (e) => {
      if (!data.current.showDots) return;
      let best = null;
      let bd = 81;
      for (const p of data.current.points) {
        const c = map.latLngToContainerPoint([p.lat, p.lng]);
        const d = (c.x - e.containerPoint.x) ** 2 + (c.y - e.containerPoint.y) ** 2;
        if (d < bd) { bd = d; best = p; }
      }
      if (!best) return;
      L.popup({ className: 'pt-popup', offset: [0, -4] })
        .setLatLng([best.lat, best.lng])
        .setContent(
          `<b>${best.isMe ? 'You (demo user)' : 'Enrollee #' + best.id.slice(1)}</b>
           <div>${tradeLabel(best.trade)} · ${best.age}</div>
           <div>${housingLabel(best.housing)}${best.livesAlone ? ' · <span class="alone">lives alone</span>' : ''}</div>
           <div class="muted">${best.area} · ${best._density} enrollees within 800 m</div>`
        )
        .openOn(map);
    });

    onReady?.(map);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // rebuild glow whenever the point set changes
  useEffect(() => { heatCache.current = null; }, [points]);

  // jobsite markers
  useEffect(() => {
    const layer = siteLayer.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showSites) return;
    for (const s of sites) {
      const icon = L.divIcon({
        className: '',
        html: `<div class="site-marker ${heatActive && s.team ? 'dispatched' : ''}">${heatActive && s.team ? '🐕' : '🦺'}<span>${s.workers}</span></div>`,
        iconSize: null,
      });
      L.marker([s.lat, s.lng], { icon, zIndexOffset: 500 })
        .bindTooltip(
          `<b>${s.name}</b><br>${s.area} · ${s.workers} enrolled workers<br>Shift ends ${s.shiftEnd}` +
            (heatActive && s.team ? `<br><b>🐾 ${s.team.dog} & ${s.team.handler} arrive ${s.arrival}</b>` : ''),
          { direction: 'top', offset: [0, -10] }
        )
        .addTo(layer);
    }
  }, [sites, showSites, heatActive]);

  useEffect(() => {
    if (focus && mapRef.current) mapRef.current.flyTo([focus.lat, focus.lng], focus.zoom ?? 12.5, { duration: 0.8 });
  }, [focus]);

  return (
    <div className="heatmap">
      <div ref={el} className="heatmap-leaflet" />
      <canvas ref={canvasRef} className="heatmap-canvas" />
    </div>
  );
}
