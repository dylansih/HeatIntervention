import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import { loadStyle, firstSymbolId } from '../map/style.js';
import { MAX_BOUNDS, addCountyLayers } from '../map/county.js';

// Small tap-to-pin map used inside the phone during sign-up.
export default function MiniMap({ value, onChange, kind = 'home', center = [37.33, -121.89], zoom = 9.5 }) {
  const el = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const cb = useRef(onChange);
  cb.current = onChange;
  const val = useRef(value);
  val.current = value;

  const placeMarker = (v) => {
    const m = map.current;
    if (!m) return;
    if (!v) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (!marker.current) {
      const node = document.createElement('div');
      node.innerHTML = `<div class="pin pin-${kind}"><span>${kind === 'home' ? '🏠' : '🦺'}</span></div>`;
      marker.current = new maplibregl.Marker({ element: node, anchor: 'bottom' }).setLngLat([v.lng, v.lat]).addTo(m);
    } else marker.current.setLngLat([v.lng, v.lat]);
    m.jumpTo({ center: [v.lng, v.lat], zoom: Math.max(m.getZoom(), 13) });
  };

  useEffect(() => {
    let cancelled = false;
    loadStyle().then((style) => {
      if (cancelled) return;
      const v = val.current;
      const m = new maplibregl.Map({
        container: el.current,
        style: typeof style === 'string' ? style : structuredClone(style),
        center: v ? [v.lng, v.lat] : [center[1], center[0]],
        zoom: v ? 13 : zoom,
        maxBounds: MAX_BOUNDS,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: false,
      });
      m.touchZoomRotate.disableRotation();
      m.on('load', () => addCountyLayers(m, firstSymbolId(m)));
      m.on('click', (e) => cb.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
      map.current = m;
      if (v) placeMarker(v);
    });
    return () => {
      cancelled = true;
      marker.current = null;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    placeMarker(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.lat, value?.lng]);

  return (
    <div className="minimap">
      <div ref={el} className="minimap-inner" />
      {!value && <div className="minimap-hint">Tap the map to drop a pin</div>}
    </div>
  );
}
