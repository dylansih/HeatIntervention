import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import HeatMap from './HeatMap.jsx';
import { CREW_NAME, TRADES } from '../config.js';
import { isHighRisk, nearestAreaName } from '../data/seed.js';

const KM = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 88.4);

function hashPhase(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return ((h >>> 0) % 1000) / 1000;
}

function enrich(points) {
  return points.map((p) => {
    let n = 0;
    for (const q of points) if (q !== p && KM(p, q) < 0.8) n++;
    return { ...p, _density: n, _phase: hashPhase(p.area) + (p.id.charCodeAt(p.id.length - 1) % 7) * 0.02 };
  });
}

function findHotspots(points, max = 6) {
  const sorted = [...points].sort((a, b) => b._density - a._density);
  const picks = [];
  for (const p of sorted) {
    if (picks.length >= max) break;
    if (picks.some((h) => KM(h, p) < 2.6)) continue;
    const members = points.filter((q) => KM(p, q) < 1.3);
    const lat = members.reduce((s, q) => s + q.lat, 0) / members.length;
    const lng = members.reduce((s, q) => s + q.lng, 0) / members.length;
    picks.push({
      lat,
      lng,
      count: members.length,
      alone: members.filter((q) => q.livesAlone).length,
      highRisk: members.filter(isHighRisk).length,
      trailer: members.filter((q) => q.housing === 'mobile' || q.housing === 'rv').length,
      name: nearestAreaName(lat, lng),
    });
  }
  return picks.sort((a, b) => b.count - a.count);
}

function Kpi({ label, value, sub, tone }) {
  return (
    <div className={`kpi ${tone || ''}`}>
      <div className="kpi-v">{value.toLocaleString()}</div>
      <div className="kpi-l">{label}</div>
      {sub && <div className="kpi-s">{sub}</div>}
    </div>
  );
}

function HeatControl() {
  const { state, actions, workers, plan } = useStore();
  const [temp, setTemp] = useState(state.heat.tempF);
  if (state.heat.active) {
    const issued = new Date(state.heat.issuedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return (
      <section className="panel heat-on">
        <div className="heat-on-top">
          <span className="live-dot light">ALERT ACTIVE</span>
          <span className="heat-temp">{state.heat.tempF}°F</span>
        </div>
        <p>
          Issued {issued}. SMS alert sent to <b>{workers.length.toLocaleString()}</b> enrolled workers.
          <b> {plan.teams.length}</b> dog teams dispatched to <b>{plan.sites.length}</b> jobsites and <b>{plan.homeVisits.length}</b> home check-ins.
        </p>
        <button className="btn outline-light" onClick={() => actions.setHeat(false)}>End heat alert</button>
      </section>
    );
  }
  return (
    <section className="panel heat-off">
      <h3>Extreme heat alert</h3>
      <p className="muted">No active alert. Issuing one texts every enrolled worker and dispatches the {CREW_NAME} for end-of-shift and home visits.</p>
      <div className="temp-row">
        <label>Forecast high</label>
        <input type="range" min="95" max="115" value={temp} onChange={(e) => setTemp(+e.target.value)} />
        <b>{temp}°F</b>
      </div>
      <button className="btn primary block" onClick={() => actions.setHeat(true, temp)}>
        Issue alert & dispatch crews
      </button>
    </section>
  );
}

function CheckIns() {
  const { state, workers, me } = useStore();
  if (!state.heat.active) return null;
  const n = workers.length;
  const mineOk = state.checkIn === 'ok' ? 1 : 0;
  const mineHelp = state.checkIn === 'help' ? 1 : 0;
  const ok = Math.round((n - (me ? 1 : 0)) * 0.68) + mineOk;
  const help = 3 + mineHelp;
  const pending = n - ok - help;
  return (
    <section className="panel">
      <h3>Check-ins today</h3>
      <div className="stack-bar">
        <span className="ok" style={{ flex: ok }} />
        <span className="help" style={{ flex: help * 4 }} />
        <span className="pending" style={{ flex: pending }} />
      </div>
      <div className="stack-legend">
        <span><i className="ok" /> I'm OK · {ok}</span>
        <span><i className="help" /> Needs help · {help}</span>
        <span><i className="pending" /> No reply yet · {pending}</span>
      </div>
      {mineHelp ? <p className="alert-line">⚠️ {me?.name || 'Demo user'} just tapped "I need help". Nearest team notified.</p> : null}
    </section>
  );
}

function Dispatch({ onFocus }) {
  const { state, plan } = useStore();
  if (!state.heat.active) return null;
  return (
    <section className="panel">
      <h3>Dispatch plan · {plan.teams.length} dog teams</h3>
      <div className="teams">
        {plan.teams.map((t) => (
          <button key={t.id} className="team" onClick={() => t.sites[0] && onFocus({ lat: t.sites[0].lat, lng: t.sites[0].lng, zoom: 13 })}>
            <div className="team-head">
              <span className="dog">🐕</span>
              <b>{t.dog}</b>
              <span className="muted">with {t.handler}</span>
            </div>
            {t.sites.map((s) => (
              <div key={s.id} className="stop">
                <span className="time">{s.arrival}</span>
                <span>{s.name} <span className="muted">· {s.workers} workers</span></span>
              </div>
            ))}
            {t.homes.length > 0 && (
              <div className="stop home">
                <span className="time">{t.homeWindow.split(' – ')[0]}</span>
                <span>{t.homes.length} home check-ins <span className="muted">· {t.areas.slice(0, 2).join(', ')}{t.areas.length > 2 ? '…' : ''}</span></span>
              </div>
            )}
          </button>
        ))}
      </div>
    </section>
  );
}

export default function AdminDashboard() {
  const { state, workers, plan } = useStore();
  const [filter, setFilter] = useState('all');
  const [showDots, setShowDots] = useState(true);
  const [showSites, setShowSites] = useState(true);
  const [focus, setFocus] = useState(null);

  const enriched = useMemo(() => enrich(workers), [workers]);
  const visible = useMemo(
    () =>
      enriched.filter((p) =>
        filter === 'alone' ? p.livesAlone : filter === 'risk' ? isHighRisk(p) : filter === 'trailer' ? p.housing === 'mobile' || p.housing === 'rv' : true
      ),
    [enriched, filter]
  );
  const hotspots = useMemo(() => findHotspots(visible), [visible]);
  const sites = useMemo(
    () => plan.sites.map((s) => ({ ...s, team: plan.teams.find((t) => t.sites.some((x) => x.id === s.id)) })),
    [plan]
  );

  const stats = useMemo(() => {
    const alone = workers.filter((w) => w.livesAlone).length;
    const risk = workers.filter(isHighRisk).length;
    const trailer = workers.filter((w) => w.housing === 'mobile' || w.housing === 'rv').length;
    const trades = TRADES.map((t) => ({ ...t, n: workers.filter((w) => w.trade === t.id).length })).sort((a, b) => b.n - a.n);
    return { alone, risk, trailer, trades };
  }, [workers]);
  const maxHot = Math.max(1, ...hotspots.map((h) => h.count));
  const maxTrade = Math.max(1, ...stats.trades.map((t) => t.n));

  return (
    <div className="admin">
      <div className="admin-map">
        <HeatMap
          points={visible}
          hotspots={hotspots}
          sites={sites}
          showDots={showDots}
          showSites={showSites}
          heatActive={state.heat.active}
          focus={focus}
        />
        <div className="map-title">
          <small>SANTA CLARA COUNTY PUBLIC HEALTH · EXTREME HEAT PROGRAM</small>
          <h1>Where high-risk outdoor workers live</h1>
        </div>
        <div className="map-controls">
          <div className="seg small">
            {[
              ['all', 'All enrollees'],
              ['alone', 'Living alone'],
              ['trailer', 'Trailers & RVs'],
              ['risk', 'Highest risk'],
            ].map(([id, label]) => (
              <button key={id} className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>{label}</button>
            ))}
          </div>
          <label className="check"><input type="checkbox" checked={showDots} onChange={(e) => setShowDots(e.target.checked)} /> Individual homes</label>
          <label className="check"><input type="checkbox" checked={showSites} onChange={(e) => setShowSites(e.target.checked)} /> Jobsites</label>
        </div>
        <div className="legend">
          <div><span className="lg-dot" /> Enrolled worker's home</div>
          <div><span className="lg-glow" /> Glow = density of at-risk residents</div>
          <div><span className="lg-ring" /> Pulsing rings = top hotspots</div>
          <div><span className="lg-site">🦺</span> Active jobsite (enrolled count)</div>
          <div className="muted tiny">Simulated demo data · {visible.length.toLocaleString()} shown</div>
        </div>
      </div>

      <aside className="admin-side">
        <HeatControl />

        <section className="kpis">
          <Kpi label="Enrolled workers" value={workers.length} />
          <Kpi label="Live alone" value={stats.alone} sub={`${Math.round((stats.alone / workers.length) * 100)}%`} />
          <Kpi label="Trailer / RV homes" value={stats.trailer} />
          <Kpi label="Highest risk" value={stats.risk} sub="alone + trailer/RV or 55+" tone="red" />
        </section>

        <CheckIns />
        <Dispatch onFocus={setFocus} />

        <section className="panel">
          <h3>Hotspots · {filter === 'all' ? 'all enrollees' : filter === 'alone' ? 'living alone' : filter === 'trailer' ? 'trailers & RVs' : 'highest risk'}</h3>
          <div className="hotspots">
            {hotspots.map((h, i) => (
              <button key={h.name + i} className="hot" onClick={() => setFocus({ lat: h.lat, lng: h.lng })}>
                <span className="rank">{i + 1}</span>
                <span className="hot-main">
                  <b>{h.name}</b>
                  <span className="bar"><i style={{ width: `${(h.count / maxHot) * 100}%` }} /></span>
                  <small>{h.alone} live alone · {h.trailer} in trailers/RVs</small>
                </span>
                <span className="hot-n">{h.count}</span>
              </button>
            ))}
          </div>
          <p className="muted tiny">Within ~1.3 km of each hotspot center. Click to zoom.</p>
        </section>

        <section className="panel">
          <h3>Who's enrolled</h3>
          <div className="trades">
            {stats.trades.map((t) => (
              <div key={t.id} className="trade">
                <span>{t.emoji} {t.label}</span>
                <span className="bar"><i style={{ width: `${(t.n / maxTrade) * 100}%` }} /></span>
                <b>{t.n}</b>
              </div>
            ))}
          </div>
        </section>

        <section className="panel muted-panel">
          <b>Privacy by design</b>
          <p className="muted">Uncheck "Individual homes" for the planning view: only neighborhood-level density, no individual locations. Exact addresses are visible to dispatch staff only.</p>
        </section>
      </aside>
    </div>
  );
}
