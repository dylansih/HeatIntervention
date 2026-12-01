import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { CREW_NAME, HOUSING, SERVICE_NAME, TRADES, housingLabel, tradeLabel } from '../config.js';
import { WORKSITES } from '../data/seed.js';
import MiniMap from './MiniMap.jsx';

const DEMO_HOME = { lat: 37.2918, lng: -121.8432, label: 'Monterey Rd & Capitol Expy, San José' };
const DEMO_SITE = { lat: 37.4052, lng: -121.9398, name: 'N. First St tower', address: 'N 1st St & Tasman Dr, San José', shiftEnd: '3:30 PM' };
const SHIFT_ENDS = ['2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM', '5:00 PM'];

/* ---------- shared bits ---------- */

function StatusBar() {
  return (
    <div className="statusbar">
      <span>2:47</span>
      <span className="statusbar-icons">
        <span>▂▄▆█</span>
        <span>5G</span>
        <span className="battery"><i /></span>
      </span>
    </div>
  );
}

function Chips({ options, value, onChange, multi }) {
  return (
    <div className="chips">
      {options.map((o) => {
        const id = o.id ?? o;
        const on = multi ? value?.includes(id) : value === id;
        return (
          <button
            key={id}
            type="button"
            className={`chip ${on ? 'on' : ''}`}
            onClick={() => onChange(multi ? (on ? value.filter((v) => v !== id) : [...(value || []), id]) : id)}
          >
            {o.emoji ? `${o.emoji} ` : ''}
            {o.label ?? o}
          </button>
        );
      })}
    </div>
  );
}

function Steps({ n }) {
  return (
    <div className="steps">
      {[0, 1, 2].map((i) => (
        <span key={i} className={i <= n ? 'on' : ''} />
      ))}
    </div>
  );
}

/* ---------- onboarding ---------- */

function Login() {
  const { actions } = useStore();
  const [phone, setPhone] = useState('(408) 555-0142');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');

  useEffect(() => {
    if (sent) {
      const t = setTimeout(() => setCode('284 019'), 900);
      return () => clearTimeout(t);
    }
  }, [sent]);

  return (
    <div className="screen login">
      <div className="login-hero">
        <div className="logo-badge">🐾</div>
        <h1>{SERVICE_NAME}</h1>
        <p>Cold water, cool towels and a friendly dog at the end of your hottest days.</p>
      </div>
      <div className="card">
        {!sent ? (
          <>
            <label className="lbl">Mobile number</label>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
            <p className="fine">We text you when extreme heat is on the way. No app store needed.</p>
            <button className="btn primary" onClick={() => setSent(true)}>
              Text me a code
            </button>
          </>
        ) : (
          <>
            <label className="lbl">Enter the 6-digit code sent to {phone}</label>
            <input className="input code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="••• •••" />
            <button className="btn primary" disabled={code.replace(/\D/g, '').length < 6} onClick={() => actions.signIn(phone)}>
              Continue
            </button>
          </>
        )}
      </div>
      <div className="lang-row">
        <span className="on">English</span> · <span>Español</span> · <span>Tiếng Việt</span>
      </div>
    </div>
  );
}

function ProfileStep({ onNext, onSkip }) {
  const { state, actions } = useStore();
  const me = state.me || {};
  const ok = me.name && me.trade;
  return (
    <div className="screen form">
      <Steps n={0} />
      <h2>About you</h2>
      <p className="sub">So the crew knows who they're looking out for.</p>
      <label className="lbl">First name</label>
      <input className="input" value={me.name || ''} placeholder="e.g. Miguel" onChange={(e) => actions.updateMe({ name: e.target.value })} />
      <label className="lbl">What kind of outdoor work do you do?</label>
      <Chips options={TRADES} value={me.trade} onChange={(trade) => actions.updateMe({ trade })} />
      <label className="lbl">Age</label>
      <Chips options={['18–29', '30–44', '45–54', '55–64', '65+']} value={me.age} onChange={(age) => actions.updateMe({ age })} />
      <div className="form-foot">
        <button className="btn primary" disabled={!ok} onClick={onNext}>
          Next
        </button>
        <button className="btn link" onClick={onSkip}>
          Fill demo profile
        </button>
      </div>
    </div>
  );
}

function HomeStep({ onNext, onBack }) {
  const { state, actions } = useStore();
  const me = state.me || {};
  const pin = me.lat ? { lat: me.lat, lng: me.lng } : null;
  const ok = pin && me.housing && me.livesAlone !== undefined;
  return (
    <div className="screen form">
      <Steps n={1} />
      <h2>Where do you live?</h2>
      <p className="sub">On extreme heat days, the crew can check on you at home after work.</p>
      <input
        className="input"
        placeholder="Street, park name or cross streets"
        value={me.homeLabel || ''}
        onChange={(e) => actions.updateMe({ homeLabel: e.target.value })}
      />
      <MiniMap kind="home" value={pin} onChange={(p) => actions.updateMe(p)} />
      <button className="btn link small" onClick={() => actions.updateMe({ lat: DEMO_HOME.lat, lng: DEMO_HOME.lng, homeLabel: DEMO_HOME.label })}>
        Use demo address
      </button>
      <label className="lbl">Type of home</label>
      <Chips options={HOUSING} value={me.housing} onChange={(housing) => actions.updateMe({ housing })} />
      <label className="lbl">Do you live alone?</label>
      <Chips
        options={[{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }]}
        value={me.livesAlone === undefined ? null : me.livesAlone ? 'yes' : 'no'}
        onChange={(v) => actions.updateMe({ livesAlone: v === 'yes' })}
      />
      <label className="toggle-row">
        <span>
          <b>OK for the crew to visit my home on heat days</b>
          <small>A 5-minute check-in with cold water. You can say no anytime.</small>
        </span>
        <input type="checkbox" checked={me.homeVisits ?? true} onChange={(e) => actions.updateMe({ homeVisits: e.target.checked })} />
      </label>
      <div className="form-foot">
        <button className="btn primary" disabled={!ok} onClick={() => { if (me.homeVisits === undefined) actions.updateMe({ homeVisits: true }); onNext(); }}>
          Next
        </button>
        <button className="btn link" onClick={onBack}>Back</button>
      </div>
    </div>
  );
}

function WorkStep({ onDone, onBack, editing }) {
  const { state, actions } = useStore();
  const me = state.me || {};
  const ws = me.worksite;
  const pin = ws ? { lat: ws.lat, lng: ws.lng } : null;
  const setWs = (patch) => actions.updateMe({ worksite: { shiftEnd: '3:30 PM', name: 'My jobsite', ...(ws || {}), ...patch } });
  return (
    <div className="screen form">
      {!editing && <Steps n={2} />}
      <h2>Where are you working today?</h2>
      <p className="sub">Update this each morning (or reply to our text) so the crew knows where to meet you.</p>
      <div className="site-presets">
        {WORKSITES.slice(0, 4).map((w) => (
          <button key={w.id} className={`preset ${ws && Math.abs(ws.lat - w.lat) < 1e-4 ? 'on' : ''}`} onClick={() => setWs({ lat: w.lat, lng: w.lng, name: w.name, address: w.area, shiftEnd: w.shiftEnd })}>
            <b>{w.name}</b>
            <small>{w.area}</small>
          </button>
        ))}
      </div>
      <input className="input" placeholder="Or type the jobsite address" value={ws?.address || ''} onChange={(e) => setWs({ address: e.target.value, name: e.target.value || 'My jobsite' })} />
      <MiniMap kind="work" value={pin} onChange={(p) => setWs(p)} center={[37.36, -121.93]} />
      <button className="btn link small" onClick={() => actions.updateMe({ worksite: DEMO_SITE })}>Use demo jobsite</button>
      <label className="lbl">When does your shift end?</label>
      <Chips options={SHIFT_ENDS} value={ws?.shiftEnd} onChange={(shiftEnd) => setWs({ shiftEnd })} />
      <div className="form-foot">
        <button className="btn primary" disabled={!pin} onClick={onDone}>
          {editing ? 'Save' : 'Join the crew 🐾'}
        </button>
        <button className="btn link" onClick={onBack}>{editing ? 'Cancel' : 'Back'}</button>
      </div>
    </div>
  );
}

/* ---------- signed-in app ---------- */

function DogAvatar({ size = 52 }) {
  return (
    <div className="dog-avatar" style={{ width: size, height: size, fontSize: size * 0.55 }}>
      🐕
    </div>
  );
}

function HeatCard({ onTips }) {
  const { state } = useStore();
  if (!state.heat.active) {
    return (
      <div className="heat-card calm">
        <div>
          <small>Today · San José</small>
          <div className="temp">84°F</div>
          <span>No heat alert. Keep a water bottle close.</span>
        </div>
        <div className="sun">🌤️</div>
      </div>
    );
  }
  return (
    <div className="heat-card hot">
      <div className="heat-top">
        <small>⚠️ EXTREME HEAT ALERT · Santa Clara County</small>
        <div className="temp">{state.heat.tempF}°F</div>
      </div>
      <ul className="tips">
        <li>💧 Drink water every 15–20 min, even if you're not thirsty</li>
        <li>⛱️ Take your breaks in the shade. You're allowed to rest and cool down</li>
        <li>👀 Watch your crew for dizziness, confusion or cramps</li>
      </ul>
      <button className="btn ghost-light" onClick={onTips}>Heat safety tips →</button>
    </div>
  );
}

function CrewCard() {
  const { state, mine, actions } = useStore();
  if (!state.heat.active) {
    return (
      <div className="card crew standby">
        <DogAvatar size={44} />
        <div>
          <b>Your crew is on standby</b>
          <p>When the county issues a heat alert, a dog team comes to your jobsite as your shift wraps up.</p>
        </div>
      </div>
    );
  }
  return (
    <>
      {mine?.site && (
        <div className="card crew live">
          <div className="crew-head">
            <DogAvatar />
            <div>
              <small className="live-dot">Dispatched</small>
              <b>{mine.site.team.dog} & {mine.site.team.handler}</b>
              <p>Meeting you at <b>{mine.site.name}</b> around <b>{mine.site.arrival}</b></p>
            </div>
          </div>
          <div className="vest">
            <span>🧊 Ice water</span>
            <span>🧣 Cold towels</span>
            <span>🧂 Electrolytes</span>
            <span>⛱️ Shade</span>
          </div>
          <p className="fine">Hang out for 10 minutes before you drive. Pets welcome. 🐾</p>
        </div>
      )}
      {mine?.home ? (
        <div className="card crew home">
          <div className="crew-head">
            <div className="home-ico">🏠</div>
            <div>
              <small>Tonight</small>
              <b>Home check-in around {mine.home.time}</b>
              <p>{mine.home.team.dog} & {mine.home.team.handler} will stop by with cold water and say hi.</p>
            </div>
          </div>
        </div>
      ) : (
        <button className="card crew request" onClick={actions.requestVisit}>
          <span>🏠</span>
          <span>
            <b>Want someone to check on you tonight?</b>
            <small>Request a home visit from the crew</small>
          </span>
        </button>
      )}
    </>
  );
}

function CheckIn() {
  const { state, actions } = useStore();
  if (!state.heat.active) return null;
  return (
    <div className="card checkin">
      <b>How are you feeling right now?</b>
      {state.checkIn === 'ok' && <p className="ok-msg">👍 Thanks. We've let your crew know you're OK.</p>}
      {state.checkIn === 'help' && (
        <p className="help-msg">
          Your crew has been told and someone will call you in a few minutes. <b>If you feel confused, stop sweating, or faint, call 911 now.</b>
        </p>
      )}
      <div className="row">
        <button className={`btn ok ${state.checkIn === 'ok' ? 'on' : ''}`} onClick={() => actions.checkIn('ok')}>I'm OK</button>
        <button className={`btn help ${state.checkIn === 'help' ? 'on' : ''}`} onClick={() => actions.checkIn('help')}>I need help</button>
      </div>
    </div>
  );
}

function HomeTab({ onTips, onEditWork }) {
  const { state, me, workers } = useStore();
  const neighbors = useMemo(
    () => workers.filter((w) => !w.isMe && (w.lat - me.lat) ** 2 + ((w.lng - me.lng) * 0.8) ** 2 < 0.03 ** 2).length,
    [workers, me]
  );
  return (
    <div className="screen app-home">
      <div className="hello">
        <div>
          <small>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</small>
          <h2>Hi {me.name || 'there'} 👋</h2>
        </div>
        <div className="avatar">{(me.name || '?')[0]}</div>
      </div>
      <HeatCard onTips={onTips} />
      <CrewCard />
      <CheckIn />
      <button className="card row-card" onClick={onEditWork}>
        <span className="row-ico">🦺</span>
        <span>
          <small>Today's jobsite · shift ends {state.me.worksite?.shiftEnd}</small>
          <b>{state.me.worksite?.name}</b>
        </span>
        <span className="chev">Change</span>
      </button>
      <div className="card community">
        <b>You're not out here alone.</b>
        <p>
          <span className="big">{workers.length.toLocaleString()}</span> workers across the county are part of the {CREW_NAME},
          including <b>{neighbors}</b> who live near you.
        </p>
      </div>
    </div>
  );
}

function TipsScreen({ onBack }) {
  return (
    <div className="screen tips-screen">
      <button className="btn link back" onClick={onBack}>← Back</button>
      <h2>Staying safe in extreme heat</h2>
      <div className="card">
        <b>Before & during work</b>
        <ul>
          <li>Drink a cup of water every 15–20 minutes, even when you don't feel thirsty.</li>
          <li>Rest in the shade when you need to. Cool-down breaks are your right on hot days.</li>
          <li>Wear light, loose clothing and wet a towel for your neck.</li>
          <li>Go easy on alcohol and energy drinks. They dry you out.</li>
        </ul>
      </div>
      <div className="card warn">
        <b>Heat exhaustion: stop, cool down, drink water</b>
        <p>Heavy sweating, headache, dizziness, nausea, muscle cramps, feeling weak.</p>
      </div>
      <div className="card danger">
        <b>Heat stroke: call 911</b>
        <p>Confusion, slurred speech, hot dry skin or stopped sweating, fainting, seizures. Move them to shade and cool them with water while you wait.</p>
      </div>
      <div className="card">
        <b>After work</b>
        <p>Your body keeps working to cool down for hours. Before you head out, grab cold water and a cold towel from the crew and give yourself 10 minutes.</p>
      </div>
    </div>
  );
}

function AlertsTab() {
  const { state } = useStore();
  return (
    <div className="screen alerts">
      <h2>Alerts</h2>
      {state.notifications.length === 0 && <p className="sub">Nothing yet. We'll text you when heat is coming.</p>}
      {state.notifications.map((n) => (
        <div key={n.id} className={`card notif ${n.kind}`}>
          <small>{new Date(n.time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</small>
          <b>{n.title}</b>
          <p>{n.body}</p>
        </div>
      ))}
    </div>
  );
}

function ProfileTab({ onEditWork }) {
  const { state, actions } = useStore();
  const me = state.me;
  return (
    <div className="screen profile">
      <div className="profile-head">
        <div className="avatar big">{(me.name || '?')[0]}</div>
        <h2>{me.name}</h2>
        <small>{me.phone}</small>
      </div>
      <div className="card list">
        <div><span>Work</span><b>{tradeLabel(me.trade)}</b></div>
        <div><span>Age</span><b>{me.age || '—'}</b></div>
        <div><span>Home</span><b>{me.homeLabel || 'Pinned on map'}</b></div>
        <div><span>Type of home</span><b>{housingLabel(me.housing)}</b></div>
        <div><span>Lives alone</span><b>{me.livesAlone ? 'Yes' : 'No'}</b></div>
        <div><span>Home check-ins</span><b>{me.homeVisits ? 'On' : 'Off'}</b></div>
      </div>
      <button className="btn secondary" onClick={onEditWork}>Change today's jobsite</button>
      <div className="card privacy">
        <b>🔒 Your information</b>
        <p>Your address is only used to send the crew to you. The county sees neighborhood-level counts, not your name. We never share it with employers or immigration enforcement.</p>
      </div>
      <button className="btn link" onClick={() => actions.updateMe({ homeVisits: !me.homeVisits })}>
        Turn home check-ins {me.homeVisits ? 'off' : 'on'}
      </button>
    </div>
  );
}

function Banners({ onOpen }) {
  const { state, actions } = useStore();
  const queue = state.notifications.filter((n) => !n.pushed).sort((a, b) => a.time - b.time);
  const current = queue[0];
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => actions.markPushed([current.id]), 4200);
    return () => clearTimeout(t);
  }, [current, actions]);
  if (!current) return null;
  return (
    <button key={current.id} className={`banner ${current.kind}`} onClick={() => { actions.markPushed([current.id]); onOpen(); }}>
      <div className="banner-app">
        <span className="banner-ico">🐾</span> {SERVICE_NAME.toUpperCase()} <span className="banner-time">now</span>
      </div>
      <b>{current.title}</b>
      <p>{current.body}</p>
    </button>
  );
}

const DEMO_PROFILE = {
  name: 'Miguel',
  trade: 'roofer',
  age: '45–54',
  housing: 'mobile',
  livesAlone: true,
  homeVisits: true,
  lat: DEMO_HOME.lat,
  lng: DEMO_HOME.lng,
  homeLabel: DEMO_HOME.label,
  worksite: DEMO_SITE,
};

export default function WorkerApp() {
  const { state, actions } = useStore();
  const [step, setStep] = useState(0);
  const [tab, setTab] = useState('home');
  const [overlay, setOverlay] = useState(null); // 'tips' | 'work'
  const unread = state.notifications.filter((n) => n.kind !== 'welcome').length;

  let content;
  if (!state.authed) content = <Login />;
  else if (!state.onboarded) {
    if (step === 0)
      content = (
        <ProfileStep
          onNext={() => setStep(1)}
          onSkip={() => {
            actions.updateMe(DEMO_PROFILE);
            setStep(2);
          }}
        />
      );
    else if (step === 1) content = <HomeStep onNext={() => setStep(2)} onBack={() => setStep(0)} />;
    else content = <WorkStep onDone={() => { actions.finishOnboarding(); setTab('home'); }} onBack={() => setStep(1)} />;
  } else if (overlay === 'tips') content = <TipsScreen onBack={() => setOverlay(null)} />;
  else if (overlay === 'work') content = <WorkStep editing onDone={() => setOverlay(null)} onBack={() => setOverlay(null)} />;
  else if (tab === 'alerts') content = <AlertsTab />;
  else if (tab === 'profile') content = <ProfileTab onEditWork={() => setOverlay('work')} />;
  else content = <HomeTab onTips={() => setOverlay('tips')} onEditWork={() => setOverlay('work')} />;

  return (
    <div className="worker-stage">
      <aside className="stage-notes">
        <small>WORKER VIEW</small>
        <h2>What a worker sees on their phone</h2>
        <ol>
          <li><b>Sign up</b> with a phone number, trade, home and today's jobsite.</li>
          <li>On an <b>extreme heat day</b> they get a heads-up with simple reminders.</li>
          <li>A <b>dog team</b> is dispatched to their jobsite at shift end, and to their home if they live alone.</li>
          <li>A one-tap <b>"I'm OK" check-in</b> closes the loop for the crew and the county.</li>
        </ol>
        <p className="hint">
          {state.heat.active
            ? 'Heat alert is ON. Watch the notifications come in.'
            : state.onboarded
              ? 'Try: switch on "Simulate extreme heat" in the top bar.'
              : 'Tip: "Fill demo profile" skips ahead.'}
        </p>
      </aside>
      <div className="phone">
        <div className="phone-notch" />
        <StatusBar />
        <Banners onOpen={() => { setOverlay(null); setTab('alerts'); }} />
        <div className="phone-body">{content}</div>
        {state.onboarded && (
          <nav className="tabbar">
            {[
              ['home', '🏠', 'Today'],
              ['alerts', '🔔', 'Alerts'],
              ['profile', '👤', 'Profile'],
            ].map(([id, ico, label]) => (
              <button key={id} className={tab === id && !overlay ? 'on' : ''} onClick={() => { setOverlay(null); setTab(id); }}>
                <span>{ico}{id === 'alerts' && unread > 0 && <i className="badge">{unread}</i>}</span>
                {label}
              </button>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
