// One-off: pull the Santa Clara County (FIPS 06085) outline from us-atlas into src/data.
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
const topo = JSON.parse(readFileSync(new URL('../node_modules/us-atlas/counties-10m.json', import.meta.url)));
const fc = feature(topo, topo.objects.counties);
const sc = fc.features.find((f) => f.id === '06085');
const round = (c) => (typeof c[0] === 'number' ? [+c[0].toFixed(5), +c[1].toFixed(5)] : c.map(round));
sc.geometry.coordinates = round(sc.geometry.coordinates);
writeFileSync(new URL('../src/data/santa-clara-county.json', import.meta.url), JSON.stringify({ type: 'Feature', properties: { name: 'Santa Clara County' }, geometry: sc.geometry }));
console.log(sc.geometry.type, JSON.stringify(sc.geometry.coordinates).length);
