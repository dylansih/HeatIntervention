// Simulated enrollees for the demo. NOT real people or real addresses.
// Clusters are placed roughly where Santa Clara County's mobile-home parks,
// RV encampments and lower-income outdoor-worker neighborhoods are, so the
// map tells a believable story during the presentation.

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(264);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const gauss = () => {
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const weighted = (weights) => {
  const entries = Object.entries(weights);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [k, w] of entries) {
    if ((r -= w) <= 0) return k;
  }
  return entries[entries.length - 1][0];
};

const KM_LAT = 1 / 111;
const KM_LNG = 1 / 88.4; // at ~37.3°N

// name, center, spread (km), enrollees, housing mix, share living alone
export const AREAS = [
  { name: 'Monterey Rd corridor', lat: 37.2905, lng: -121.84, sd: 1.1, n: 95, housing: { mobile: 7, apartment: 2, shared: 1 }, alone: 0.5 },
  { name: 'Blossom Valley / Seven Trees', lat: 37.255, lng: -121.835, sd: 0.9, n: 55, housing: { mobile: 5, apartment: 3, house: 1, shared: 1 }, alone: 0.42 },
  { name: 'East San José (Alum Rock)', lat: 37.37, lng: -121.835, sd: 1.2, n: 80, housing: { mobile: 2, apartment: 5, house: 2, shared: 2 }, alone: 0.3 },
  { name: 'Mayfair', lat: 37.352, lng: -121.852, sd: 0.7, n: 40, housing: { apartment: 4, house: 3, shared: 3 }, alone: 0.25 },
  { name: 'Gilroy (east side)', lat: 37.005, lng: -121.565, sd: 1.0, n: 70, housing: { mobile: 5, apartment: 3, house: 2, shared: 1 }, alone: 0.4 },
  { name: 'Morgan Hill', lat: 37.13, lng: -121.65, sd: 1.0, n: 35, housing: { mobile: 4, apartment: 3, house: 3 }, alone: 0.38 },
  { name: 'San Martín', lat: 37.085, lng: -121.61, sd: 1.0, n: 15, housing: { mobile: 6, house: 3, rv: 1 }, alone: 0.45 },
  { name: 'Milpitas', lat: 37.428, lng: -121.895, sd: 0.9, n: 30, housing: { mobile: 5, apartment: 4, shared: 1 }, alone: 0.35 },
  { name: 'Sunnyvale (Fair Oaks)', lat: 37.392, lng: -122.012, sd: 0.8, n: 25, housing: { mobile: 5, apartment: 4, shared: 1 }, alone: 0.4 },
  { name: 'Mountain View (Crittenden Ln)', lat: 37.418, lng: -122.078, sd: 0.6, n: 22, housing: { rv: 7, apartment: 2, shared: 1 }, alone: 0.6 },
  { name: 'Palo Alto (El Camino)', lat: 37.418, lng: -122.133, sd: 0.6, n: 10, housing: { rv: 7, shared: 3 }, alone: 0.6 },
  { name: 'Downtown San José', lat: 37.319, lng: -121.874, sd: 0.9, n: 40, housing: { apartment: 5, shared: 4, rv: 1 }, alone: 0.45 },
  { name: 'Evergreen', lat: 37.317, lng: -121.788, sd: 1.1, n: 18, housing: { mobile: 3, house: 4, apartment: 3 }, alone: 0.3 },
  { name: 'Santa Clara', lat: 37.365, lng: -121.955, sd: 1.0, n: 20, housing: { apartment: 5, shared: 3, mobile: 2 }, alone: 0.35 },
  { name: 'Campbell', lat: 37.286, lng: -121.945, sd: 1.0, n: 12, housing: { apartment: 6, mobile: 2, house: 2 }, alone: 0.35 },
  { name: 'Coyote Valley', lat: 37.215, lng: -121.745, sd: 1.8, n: 8, housing: { mobile: 4, rv: 4, house: 2 }, alone: 0.6 },
];

export const WORKSITES = [
  { id: 'ws1', name: 'N. First St tower', area: 'North San José', lat: 37.405, lng: -121.94, shiftEnd: '3:30 PM' },
  { id: 'ws2', name: 'Downtown mixed-use', area: 'Downtown San José', lat: 37.333, lng: -121.889, shiftEnd: '3:30 PM' },
  { id: 'ws3', name: 'Tasman Dr. campus', area: 'Santa Clara', lat: 37.406, lng: -121.972, shiftEnd: '4:00 PM' },
  { id: 'ws4', name: 'North Bayshore housing', area: 'Mountain View', lat: 37.415, lng: -122.075, shiftEnd: '3:30 PM' },
  { id: 'ws5', name: 'Moffett Park offices', area: 'Sunnyvale', lat: 37.408, lng: -122.015, shiftEnd: '4:00 PM' },
  { id: 'ws6', name: 'Transit Area condos', area: 'Milpitas', lat: 37.41, lng: -121.893, shiftEnd: '3:30 PM' },
  { id: 'ws7', name: 'Berryessa station site', area: 'North San José', lat: 37.37, lng: -121.874, shiftEnd: '4:00 PM' },
  { id: 'ws8', name: 'Coyote Valley warehouse', area: 'Coyote Valley', lat: 37.23, lng: -121.76, shiftEnd: '3:00 PM' },
  { id: 'ws9', name: 'Hill Rd subdivision', area: 'Morgan Hill', lat: 37.142, lng: -121.67, shiftEnd: '3:00 PM' },
  { id: 'ws10', name: 'Glen Loma homes', area: 'Gilroy', lat: 37.02, lng: -121.595, shiftEnd: '3:00 PM' },
  { id: 'ws11', name: 'Re-roof, Stevens Creek', area: 'Cupertino', lat: 37.323, lng: -122.032, shiftEnd: '3:30 PM' },
  { id: 'ws12', name: 'Evergreen townhomes', area: 'Evergreen', lat: 37.305, lng: -121.77, shiftEnd: '3:30 PM' },
];

const FIRST = ['Miguel', 'José', 'Juan', 'Luis', 'Carlos', 'Jesús', 'Francisco', 'Antonio', 'Alejandro', 'Roberto', 'David', 'Michael', 'James', 'Daniel', 'Kevin', 'Tuan', 'Minh', 'Rogelio', 'Raúl', 'Pedro', 'Manuel', 'Eduardo', 'Marco', 'Víctor', 'Ramón', 'Óscar', 'Héctor', 'Arturo', 'Andre', 'Chris', 'Nam', 'Bao', 'Sione', 'Tevita', 'María', 'Rosa', 'Javier', 'Ernesto', 'Ricky', 'Samuel'];
const LAST = 'ABCDEFGHJLMNOPRSTVZ';
const TRADE_W = { roofer: 4, framer: 4, concrete: 3, laborer: 6, landscaper: 3, solar: 2, electrician: 1, handyman: 4 };
const AGE_W = { '18–29': 3, '30–44': 4, '45–54': 3, '55–64': 2, '65+': 0.6 };
const LANG_W = { Español: 55, English: 30, 'Tiếng Việt': 8, 'Lea faka-Tonga': 3, Other: 4 };

function nearestWorksites(lat, lng) {
  return [...WORKSITES]
    .map((w) => ({ w, d: (w.lat - lat) ** 2 + ((w.lng - lng) * 0.8) ** 2 }))
    .sort((a, b) => a.d - b.d)
    .map((x) => x.w);
}

export function isHighRisk(p) {
  return p.livesAlone && (p.housing === 'mobile' || p.housing === 'rv' || p.age === '55–64' || p.age === '65+');
}

function makeWorker(i, lat, lng, area, housingW, aloneP) {
  const near = nearestWorksites(lat, lng);
  const ws = rand() < 0.65 ? near[0] : rand() < 0.6 ? near[1] : pick(near.slice(0, 5));
  const housing = weighted(housingW);
  return {
    id: `w${i}`,
    name: `${pick(FIRST)} ${LAST[Math.floor(rand() * LAST.length)]}.`,
    trade: weighted(TRADE_W),
    age: weighted(AGE_W),
    language: weighted(LANG_W),
    housing,
    livesAlone: rand() < aloneP + (housing === 'rv' ? 0.15 : 0),
    homeVisits: rand() < 0.85,
    area,
    lat,
    lng,
    worksiteId: ws.id,
    joined: Date.now() - Math.floor(rand() * 60) * 864e5,
  };
}

export function generateSeedWorkers() {
  const out = [];
  let i = 0;
  for (const a of AREAS) {
    for (let k = 0; k < a.n; k++) {
      const lat = a.lat + gauss() * a.sd * KM_LAT;
      const lng = a.lng + gauss() * a.sd * KM_LNG;
      out.push(makeWorker(i++, lat, lng, a.name, a.housing, a.alone));
    }
  }
  // Sparse scatter across the valley floor so isolated dots exist too.
  for (let k = 0; k < 40; k++) {
    const lat = 37.24 + rand() * 0.17;
    const lng = -122.05 + rand() * 0.3;
    const near = AREAS.map((a) => ({ a, d: (a.lat - lat) ** 2 + (a.lng - lng) ** 2 })).sort((x, y) => x.d - y.d)[0].a;
    out.push(makeWorker(i++, lat, lng, near.name, { apartment: 4, house: 3, shared: 2, mobile: 1 }, 0.3));
  }
  return out;
}

export function nearestAreaName(lat, lng) {
  return AREAS.map((a) => ({ a, d: (a.lat - lat) ** 2 + ((a.lng - lng) * 0.8) ** 2 })).sort((x, y) => x.d - y.d)[0].a.name;
}

export function nearestWorksite(lat, lng) {
  return nearestWorksites(lat, lng)[0];
}
