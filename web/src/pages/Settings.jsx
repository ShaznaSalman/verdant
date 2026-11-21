import ThemePicker from '../components/ThemePicker.jsx';
import { useEffect, useState } from 'react';
import { BellRing, Mail, Palette, LogOut, Smartphone, Send, CloudSun } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Toggle, Spinner } from '../components/ui.jsx';
import UpgradeSheet from '../components/UpgradeSheet.jsx';
import { enablePush, disablePush, currentSubscription, pushSupported, isIOS, isStandalone } from '../lib/push.js';

export default function Settings() {
  const { user, setUser, config, toast, signOut } = useApp();
  const [name, setName] = useState(user.name);
  const [subscribed, setSubscribed] = useState(null);
  const [busy, setBusy] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const prefs = user.prefs;
  useEffect(() => { currentSubscription().then((s) => setSubscribed(!!s)).catch(() => setSubscribed(false)); }, []);
  const savePrefs = async (p) => {
    const { user: u } = await api('/auth/me', { method: 'PATCH', body: { prefs: p } });
    setUser(u);
  };
  const togglePush = async (on) => {
    setBusy(true);
    try {
      if (on) { await enablePush(config.vapidPublicKey); await savePrefs({ push: true }); setSubscribed(true); toast('Notifications are on'); }
      else { await disablePush(); setSubscribed(false); toast('Notifications are off on this device'); }
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  const hours = Array.from({ length: 24 }, (_, h) => h);
  const fmt = (h) => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: 'numeric' });

  return (
    <div className="page">
      <div className="page-head"><div><h1>Settings</h1><p className="sub">{user.guest ? 'Browsing as a guest' : `Signed in as ${user.email}`}</p></div></div>

      <div className="duo">
      <section className="card pad-lg stack-lg">
        <h2 className="row"><BellRing size={20} /> Reminders &amp; alerts</h2>
        {isIOS() && !isStandalone() && (
          <div className="banner"><Smartphone size={20} /><span className="small">On iPhone and iPad, tap <b>Share → Add to Home Screen</b>, then open Verdant from the home screen to turn on notifications.</span></div>
        )}
        <div className="row between">
          <div><b>Push notifications on this device</b><p className="small muted">Care reminders, frost, heat and storm warnings, and when someone joins your garden.</p></div>
          {busy ? <Spinner /> : <Toggle checked={!!subscribed} onChange={togglePush} label="Push notifications" />}
        </div>
        {subscribed && <button className="btn soft sm" style={{ alignSelf: 'flex-start' }} onClick={() => api('/push/test', { method: 'POST' }).then(() => toast('Test sent. Check your notifications.'))}><Send /> Send a test</button>}
        {!pushSupported() && !isIOS() && <p className="small muted">This browser doesn&rsquo;t support push notifications. You&rsquo;ll still see everything in the inbox.</p>}
        <div className="row between">
          <div><b className="row"><CloudSun size={17} /> Weather alerts</b><p className="small muted">Frost, heat, heavy rain, wind and dry-spell warnings for your outdoor plants.</p></div>
          <Toggle checked={prefs.weatherAlerts} onChange={(v) => savePrefs({ weatherAlerts: v })} label="Weather alerts" />
        </div>
        {config.email && (
          <div className="row between">
            <div><b className="row"><Mail size={17} /> Email me too</b><p className="small muted">{user.guest ? 'Create an account first to get emails.' : `A copy of each reminder to ${user.email}.`}</p></div>
            <Toggle checked={prefs.email && !user.guest} onChange={(v) => !user.guest && savePrefs({ email: v })} label="Email reminders" />
          </div>
        )}
        <div className="field">
          <span>Quiet hours</span>
          <div className="row wrap small">
            No notifications from
            <select className="input" style={{ width: 'auto' }} value={prefs.quietStart} onChange={(e) => savePrefs({ quietStart: Number(e.target.value) })}>{hours.map((h) => <option key={h} value={h}>{fmt(h)}</option>)}</select>
            to
            <select className="input" style={{ width: 'auto' }} value={prefs.quietEnd} onChange={(e) => savePrefs({ quietEnd: Number(e.target.value) })}>{hours.map((h) => <option key={h} value={h}>{fmt(h)}</option>)}</select>
          </div>
          <small>Anything that comes up overnight arrives as one morning summary. Severe frost or storm warnings still come through.</small>
        </div>
      </section>
      <div className="duo-col">
      {user.guest && (
        <section className="card pad-lg stack tint-sun">
          <h2>Keep your garden</h2>
          <p className="small">Guest gardens are deleted after 7 days. Create an account to keep your plants and journal, and to share your garden with others.</p>
          <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setUpgrading(true)}>Create account</button>
          {upgrading && <UpgradeSheet onClose={() => setUpgrading(false)} />}
        </section>
      )}
      <section className="card pad-lg stack">
        <h2>Profile</h2>
        <div className="row">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn" disabled={name === user.name || !name.trim()} onClick={async () => { const { user: u } = await api('/auth/me', { method: 'PATCH', body: { name } }); setUser(u); toast('Saved'); }}>Save</button>
        </div>
      </section>

      <section className="card pad-lg stack">
        <h2 className="row"><Palette size={20} /> Theme</h2>
        <ThemePicker />
      </section>

      <button className="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={signOut}><LogOut /> {user.guest ? 'Leave guest session' : 'Sign out'}</button>
      </div>
      </div>
    </div>
  );
}
