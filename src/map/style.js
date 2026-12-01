// Basemap: free OpenFreeMap vector tiles (no API key), recolored to read like Google Maps.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

const C = {
  land: '#f5f5f3',
  urban: '#f1f3f4',
  park: '#cdeccb',
  wood: '#d7eed2',
  water: '#a6d4f6',
  waterLabel: '#4a7ab3',
  building: '#e8e9ed',
  buildingLine: '#dcdee3',
  motorway: '#a9b5d1',
  motorwayCase: '#93a1c2',
  major: '#c9d0e0',
  majorCase: '#b4bdd3',
  street: '#ffffff',
  streetCase: '#d9dce3',
  rail: '#cdd1d8',
  label: '#3c4043',
  roadLabel: '#5f6368',
};

const HIDE = [/^poi_/, /^road_one_way/, /^building-3d$/, /hatching$/, /^aeroway_taxiway$/];

function recolor(style) {
  const layers = [];
  for (const l of style.layers) {
    if (HIDE.some((re) => re.test(l.id))) continue;
    const p = (l.paint = { ...(l.paint || {}) });
    const id = l.id;
    if (id === 'background') p['background-color'] = C.land;
    else if (id === 'natural_earth') p['raster-opacity'] = 0.15;
    else if (id === 'landuse_residential') p['fill-color'] = C.urban;
    else if (id === 'park') { p['fill-color'] = C.park; p['fill-outline-color'] = C.park; }
    else if (id === 'park_outline') p['line-color'] = C.park;
    else if (id === 'landcover_wood') { p['fill-color'] = C.wood; p['fill-opacity'] = 0.9; }
    else if (id === 'landcover_grass' || id === 'landuse_pitch' || id === 'landuse_track' || id === 'landuse_cemetery') p['fill-color'] = C.wood;
    else if (id === 'landuse_hospital' || id === 'landuse_school') p['fill-color'] = '#eceff1';
    else if (id === 'water') p['fill-color'] = C.water;
    else if (id.startsWith('waterway') && l.type === 'line') p['line-color'] = C.water;
    else if (id === 'aeroway_fill') p['fill-color'] = '#e8eaed';
    else if (id === 'aeroway_runway') p['line-color'] = '#dadce0';
    else if (id === 'building') { p['fill-color'] = C.building; p['fill-outline-color'] = C.buildingLine; }
    else if (l.type === 'line' && /(road|bridge|tunnel)_/.test(id)) {
      const casing = id.endsWith('casing');
      if (/rail/.test(id)) p['line-color'] = C.rail;
      else if (/motorway/.test(id)) p['line-color'] = casing ? C.motorwayCase : C.motorway;
      else if (/trunk_primary/.test(id)) p['line-color'] = casing ? C.majorCase : C.major;
      else if (/path_pedestrian/.test(id)) p['line-color'] = casing ? '#e3e5e8' : '#ffffff';
      else p['line-color'] = casing ? C.streetCase : C.street;
      if (/link/.test(id) && !/motorway/.test(id)) p['line-color'] = casing ? C.majorCase : C.major;
    } else if (id.startsWith('boundary')) p['line-color'] = '#b8bcc4';
    else if (l.type === 'symbol') {
      if (id.startsWith('water')) p['text-color'] = C.waterLabel;
      else if (id.startsWith('highway-name')) { p['text-color'] = C.roadLabel; p['text-halo-color'] = '#ffffff'; }
      else if (id.startsWith('label_')) { p['text-color'] = C.label; p['text-halo-color'] = '#ffffff'; p['text-halo-width'] = 1.5; }
      else if (id === 'airport') p['text-color'] = C.roadLabel;
    }
    // drop anything that doesn't belong to this layer type (e.g. line-color on a label layer)
    const prefixes = l.type === 'symbol' ? ['text-', 'icon-'] : [`${l.type}-`];
    for (const k of Object.keys(p)) if (!prefixes.some((pre) => k.startsWith(pre))) delete p[k];
    layers.push(l);
  }
  return { ...style, layers };
}

let cached;
export function loadStyle() {
  if (!cached) {
    cached = fetch(STYLE_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`style ${r.status}`);
        return r.json();
      })
      .then(recolor)
      .catch((e) => {
        console.warn('Falling back to stock basemap style', e);
        cached = null;
        return STYLE_URL;
      });
  }
  return cached;
}

// First label layer, so overlays can sit under the place names.
export function firstSymbolId(map) {
  return map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
}
