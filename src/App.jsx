import { useEffect, useRef } from 'react';
import { useStore } from './store.jsx';
import WorkerApp from './worker/WorkerApp.jsx';
import AdminDashboard from './admin/AdminDashboard.jsx';
import { SERVICE_NAME } from './config.js';

export default function App() {
  const { state, actions } = useStore();

  // Allow deep links: #worker / #county
  const act = useRef(actions);
  act.current = actions;
  useEffect(() => {
    const fromHash = () => {
      if (location.hash === '#county') act.current.setView('admin');
      if (location.hash === '#worker') act.current.setView('worker');
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, []);

  return (
    <div className={`app view-${state.view}`}>
      <header className="demobar">
        <div className="brand">
          <span className="brand-paw">🐾</span>
          <b>{SERVICE_NAME}</b>
          <span className="brand-sub">Bob the Builders · DESIGN 264 prototype</span>
        </div>
        <div className="seg">
          <button className={state.view === 'worker' ? 'on' : ''} onClick={() => actions.setView('worker')}>
            📱 Worker app
          </button>
          <button className={state.view === 'admin' ? 'on' : ''} onClick={() => actions.setView('admin')}>
            🗺️ County dashboard
          </button>
        </div>
        <div className="demobar-right">
          <label className={`heat-switch ${state.heat.active ? 'on' : ''}`}>
            <input type="checkbox" checked={state.heat.active} onChange={(e) => actions.setHeat(e.target.checked)} />
            <span className="track"><span className="knob" /></span>
            <span>Simulate extreme heat{state.heat.active ? ` · ${state.heat.tempF}°F` : ''}</span>
          </label>
          <button className="reset" onClick={actions.reset} title="Clear the demo user and alerts">
            Reset demo
          </button>
        </div>
      </header>
      <main>{state.view === 'worker' ? <WorkerApp /> : <AdminDashboard />}</main>
    </div>
  );
}
