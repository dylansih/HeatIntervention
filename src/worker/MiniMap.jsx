import { useEffect, useRef } from 'react';
import L from 'leaflet';

// Small tap-to-pin map used inside the phone during sign-up.
export default function MiniMap({ value, onChange, kind = 'home', center = [37.33, -121.89], zoom = 11 }) {
  const el = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    const m = L.map(el.current, {
      center: value ? [value.lat, value.lng] : center,
      zoom: value ? 14 : zoom,
      zoomControl: false,
      attributionControl: false,
    });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(m);
    m.on('click', (e) => cb.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    map.current = m;
    const t = setTimeout(() => m.invalidateSize(), 50);
    return () => {
      clearTimeout(t);
      m.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!value) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    const icon = L.divIcon({
      className: '',
      html: `<div class="pin pin-${kind}"><span>${kind === 'home' ? '🏠' : '🦺'}</span></div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 34],
    });
    if (!marker.current) marker.current = L.marker([value.lat, value.lng], { icon }).addTo(m);
    else marker.current.setLatLng([value.lat, value.lng]);
    if (m.getZoom() < 13) m.setView([value.lat, value.lng], 14, { animate: false });
    else m.panTo([value.lat, value.lng], { animate: false });
  }, [value, kind]);

  return (
    <div className="minimap">
      <div ref={el} className="minimap-inner" />
      {!value && <div className="minimap-hint">Tap the map to drop a pin</div>}
    </div>
  );
}
