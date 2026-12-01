import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { generateSeedWorkers, nearestAreaName, WORKSITES } from './data/seed.js';
import { buildDispatchPlan, myDispatch } from './data/dispatch.js';
import { CREW_NAME, SERVICE_NAME } from './config.js';

const KEY = 'coolpaws-demo-v1';
const SEED = generateSeedWorkers();

const initial = {
  view: 'worker',
  authed: false,
  onboarded: false,
  me: null,
  heat: { active: false, tempF: 104, issuedAt: null },
  checkIn: null,
  notifications: [],
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...initial, ...JSON.parse(raw) } : initial;
  } catch {
    return initial;
  }
}

const Ctx = createContext(null);

const near = (a, b) => (a.lat - b.lat) ** 2 + ((a.lng - b.lng) * 0.8) ** 2 < 0.0055 ** 2; // ≈600 m

function meAsWorker(me) {
  if (!me?.lat) return null;
  const known = me.worksite && WORKSITES.find((w) => near(w, me.worksite));
  return {
    ...me,
    id: 'me',
    isMe: true,
    area: nearestAreaName(me.lat, me.lng),
    worksiteId: me.worksite ? (known ? known.id : 'ws-me') : null,
  };
}

function heatNotifications(state, plan) {
  const me = meAsWorker(state.me);
  const mine = myDispatch(plan, me);
  const now = Date.now();
  const list = [
    {
      id: `heat-${now}`,
      kind: 'heat',
      title: `Extreme heat today · ${state.heat.tempF}°F`,
      body: 'Drink water every 15–20 min, take breaks in the shade, and watch your crew for dizziness or confusion.',
      time: now,
    },
  ];
  if (mine?.site) {
    list.push({
      id: `site-${now}`,
      kind: 'crew',
      title: `🐾 ${mine.site.team.dog} is coming to your site!`,
      body: `The ${CREW_NAME} will meet you at ${mine.site.name} around ${mine.site.arrival} with ice-cold water and cold towels. Don't leave before you cool down.`,
      time: now + 1,
    });
  }
  if (mine?.home) {
    list.push({
      id: `home-${now}`,
      kind: 'home',
      title: `${mine.home.team.dog} & ${mine.home.team.handler} will stop by tonight`,
      body: `Expect a quick check-in at home around ${mine.home.time}. Cold water, a cold towel, and a friendly face. Tap "I'm OK" anytime.`,
      time: now + 2,
    });
  }
  return list;
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable: demo still works in memory */
    }
  }, [state]);

  const me = useMemo(() => meAsWorker(state.onboarded ? state.me : null), [state.me, state.onboarded]);
  const workers = useMemo(() => (me ? [...SEED, me] : SEED), [me]);
  const extraSites = useMemo(
    () =>
      me?.worksiteId === 'ws-me'
        ? [{ id: 'ws-me', name: state.me.worksite.name, area: me.area, lat: state.me.worksite.lat, lng: state.me.worksite.lng, shiftEnd: state.me.worksite.shiftEnd }]
        : [],
    [me, state.me]
  );
  const plan = useMemo(() => buildDispatchPlan(workers, extraSites), [workers, extraSites]);
  const mine = useMemo(() => myDispatch(plan, me), [plan, me]);

  const set = useCallback((patch) => setState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) })), []);

  const actions = useMemo(
    () => ({
      setView: (view) => set({ view }),
      signIn: (phone) => set((s) => ({ authed: true, me: { ...(s.me || {}), phone } })),
      updateMe: (patch) => set((s) => ({ me: { ...(s.me || {}), ...patch } })),
      finishOnboarding: () =>
        set((s) => ({
          onboarded: true,
          me: { ...s.me, joined: Date.now() },
          notifications: [
            {
              id: `welcome-${Date.now()}`,
              kind: 'welcome',
              title: `Welcome to the ${CREW_NAME}!`,
              body: `You're signed up. On extreme heat days we'll text you a heads-up and send a dog team your way after work.`,
              time: Date.now(),
              pushed: true,
            },
          ],
        })),
      setHeat: (active, tempF) =>
        setState((s) => {
          const heat = { active, tempF: tempF ?? s.heat.tempF, issuedAt: active ? Date.now() : null };
          const next = { ...s, heat, checkIn: active ? null : s.checkIn };
          if (active && s.onboarded) {
            next.notifications = [...heatNotifications(next, plan), ...s.notifications];
          }
          return next;
        }),
      checkIn: (status) => set({ checkIn: status }),
      markPushed: (ids) =>
        set((s) => ({ notifications: s.notifications.map((n) => (ids.includes(n.id) ? { ...n, pushed: true } : n)) })),
      requestVisit: () =>
        set((s) => ({ me: { ...s.me, requestedVisit: true, homeVisits: true } })),
      reset: () => {
        localStorage.removeItem(KEY);
        setState({ ...initial, view: state.view });
      },
    }),
    [set, plan, state.view]
  );

  // If someone finishes sign-up while a heat event is already active, send them the alerts too.
  useEffect(() => {
    if (state.onboarded && state.heat.active && !state.notifications.some((n) => n.kind === 'heat')) {
      setState((s) => ({ ...s, notifications: [...heatNotifications(s, plan), ...s.notifications] }));
    }
  }, [state.onboarded, state.heat.active, state.notifications, plan]);

  const value = { state, me, workers, plan, mine, actions, SERVICE_NAME };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
