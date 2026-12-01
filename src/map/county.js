import county from '../data/santa-clara-county.json';

export const COUNTY = county;
const ring = county.geometry.coordinates[0];

const lngs = ring.map((c) => c[0]);
const lats = ring.map((c) => c[1]);
export const COUNTY_BOUNDS = [
  [Math.min(...lngs), Math.min(...lats)],
  [Math.max(...lngs), Math.max(...lats)],
];

// How far the user can pan: the county plus a margin of neighbors.
export const MAX_BOUNDS = [
  [COUNTY_BOUNDS[0][0] - 0.45, COUNTY_BOUNDS[0][1] - 0.3],
  [COUNTY_BOUNDS[1][0] + 0.45, COUNTY_BOUNDS[1][1] + 0.3],
];

// Everything outside the county, for a soft wash that makes the county pop.
export const OUTSIDE_MASK = {
  type: 'Feature',
  properties: {},
  geometry: {
    type: 'Polygon',
    coordinates: [
      [[-179, -85], [179, -85], [179, 85], [-179, 85], [-179, -85]],
      [...ring].reverse(),
    ],
  },
};

export function addCountyLayers(map, beforeId) {
  map.addSource('county', { type: 'geojson', data: COUNTY });
  map.addSource('county-mask', { type: 'geojson', data: OUTSIDE_MASK });
  map.addLayer({ id: 'county-mask', type: 'fill', source: 'county-mask', paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.5 } }, beforeId);
  map.addLayer({ id: 'county-halo', type: 'line', source: 'county', paint: { 'line-color': '#ffffff', 'line-width': 6, 'line-opacity': 0.9 } }, beforeId);
  map.addLayer({
    id: 'county-line',
    type: 'line',
    source: 'county',
    paint: { 'line-color': '#7a1616', 'line-width': 2.2, 'line-dasharray': [3, 1.5] },
  }, beforeId);
}
