import { DOGS } from '../config.js';
import { WORKSITES, isHighRisk } from './seed.js';

const dist2 = (a, b) => (a.lat - b.lat) ** 2 + ((a.lng - b.lng) * 0.8) ** 2;

function addMinutes(timeStr, mins) {
  const m = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return timeStr;
  let h = (+m[1] % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0);
  let total = h * 60 + +m[2] + mins;
  h = Math.floor(total / 60) % 24;
  const mm = String(total % 60).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${mm} ${ap}`;
}

/**
 * Build today's dispatch plan for a heat event.
 * - Worksite stops: every active worksite with enrolled workers, timed to shift end.
 * - Home check-ins: high-risk enrollees (living alone + trailer/RV or 55+) who opted in,
 *   plus anyone who asked for a visit.
 */
export function buildDispatchPlan(workers, extraSites = []) {
  const sites = [...WORKSITES, ...extraSites].map((s) => ({
    ...s,
    workers: workers.filter((w) => w.worksiteId === s.id).length,
  })).filter((s) => s.workers > 0);
  sites.sort((a, b) => b.workers - a.workers);

  const teams = DOGS.map((d, i) => ({ ...d, id: `t${i + 1}`, sites: [], homes: [] }));
  const anchors = sites.slice(0, teams.length);
  anchors.forEach((s, i) => teams[i].sites.push(s));
  for (const s of sites.slice(teams.length)) {
    const t = teams
      .filter((t) => t.sites.length)
      .sort((a, b) => dist2(a.sites[0], s) - dist2(b.sites[0], s))[0];
    t.sites.push(s);
  }
  // Stagger arrivals: first stop at shift end, later stops 45 min apart.
  for (const t of teams) {
    t.sites.forEach((s, i) => {
      s.arrival = i === 0 ? s.shiftEnd : addMinutes(t.sites[i - 1].arrival, 45);
    });
  }

  const homeVisits = workers.filter((w) => w.homeVisits && (isHighRisk(w) || w.requestedVisit));
  for (const h of homeVisits) {
    const t = teams
      .filter((t) => t.sites.length)
      .sort((a, b) => dist2(a.sites[0], h) - dist2(b.sites[0], h))[0];
    t.homes.push(h);
  }
  for (const t of teams) {
    const last = t.sites[t.sites.length - 1];
    const start = last ? addMinutes(last.arrival, 75) : '5:30 PM';
    t.homeWindow = `${start} – 8:30 PM`;
    t.homes = t.homes.map((h, i) => ({
      ...h,
      _visitTime: addMinutes(start, Math.round((i * 150) / Math.max(1, t.homes.length) / 5) * 5),
    }));
    t.areas = [...new Set(t.homes.map((h) => h.area))];
  }

  return {
    teams: teams.filter((t) => t.sites.length || t.homes.length),
    sites,
    homeVisits,
  };
}

export function myDispatch(plan, me) {
  if (!me || !plan) return null;
  const team = plan.teams.find((t) => t.sites.some((s) => s.id === me.worksiteId));
  const site = team?.sites.find((s) => s.id === me.worksiteId);
  const homeTeam = plan.teams.find((t) => t.homes.some((h) => h.id === me.id));
  const home = homeTeam?.homes.find((h) => h.id === me.id);
  return {
    site: site ? { team, arrival: site.arrival, name: site.name } : null,
    home: home ? { team: homeTeam, time: home._visitTime } : null,
  };
}
