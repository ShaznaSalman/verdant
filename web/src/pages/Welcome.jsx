import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Users, Sprout, Layers } from 'lucide-react';
import { api } from '../lib/api.js';
import { PlantArt } from '../components/PlantArt.jsx';
import { useApp } from '../state.jsx';
import { LocationPicker, Spinner } from '../components/ui.jsx';
import { SETTINGS, SOIL_TYPES, cx } from '../lib/util.js';

export function SoilPicker({ location, value, onChange }) {
  const [detected, setDetected] = useState(undefined);
  useEffect(() => {
    if (location?.lat == null) return;
    setDetected(undefined);
    api(`/soil?lat=${location.lat}&lon=${location.lon}`).then((d) => {
      setDetected(d.soil);
      if (d.soil && !value.soil_type) onChange({ soil_type: d.soil.type, soil: d.soil });
    }).catch(() => setDetected(null));
  }, [location?.lat, location?.lon]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="stack">
      {location?.lat != null && (
        <div className="card flat tint-sun" style={{ padding: 14 }}>
          {detected === undefined ? <div className="row"><Spinner /> Looking up the soil around you…</div>
            : detected ? (
              <div className="stack" style={{ gap: 4 }}>
                <div className="row"><Layers size={18} /> <strong>Likely soil: {detected.texture}</strong></div>
                <p className="small">Clay {detected.clay}% · Sand {detected.sand}% · Silt {detected.silt}%{detected.ph ? ` · pH ${detected.ph}` : ''}</p>
                <p className="tiny muted">From satellite soil maps{detected.nearby ? ' (nearest point with data)' : ''}. Garden beds and pots often differ, so change it below if you know better.</p>
              </div>
            ) : <p className="small">No soil map data here (common in cities). Pick what you grow in below.</p>}
        </div>
      )}
      <div className="chips" style={{ flexWrap: 'wrap' }}>
        {SOIL_TYPES.map((s) => (
          <button type="button" key={s} className={cx('chip', value.soil_type === s && 'on')} onClick={() => onChange({ soil_type: s, soil: value.soil_type === s ? value.soil : detected && detected.type === s ? detected : null })}>{s}</button>
        ))}
      </div>
    </div>
  );
}

export default function Welcome({ first }) {
  const { user, refreshGardens, setGardenId, toast } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState(null);
  const [step, setStep] = useState(0);
  const [g, setG] = useState({ name: `${user.name.split(' ')[0]}'s garden`, setting: 'outdoor', soil_type: '', soil: null });
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const patch = (p) => setG((cur) => ({ ...cur, ...p }));

  const create = async () => {
    setBusy(true);
    try {
      const { garden } = await api('/gardens', { method: 'POST', body: g });
      await refreshGardens();
      setGardenId(garden.id);
      toast(`${garden.name} is ready`);
      navigate('/');
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  const join = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { garden } = await api('/gardens/join', { method: 'POST', body: { code } });
      await refreshGardens();
      setGardenId(garden.id);
      toast(`You joined ${garden.name}`);
      navigate('/');
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };

  const wrap = (body) => first ? <div className="auth-wrap"><div className="auth-card page" style={{ maxWidth: 520 }}>{body}</div></div> : <div className="page" style={{ maxWidth: 560 }}>{body}</div>;

  if (!mode) {
    return wrap(
      <div className="stack-lg">
        <div className="stack center">
          <div className="auth-art" aria-hidden><PlantArt kind="sprout" /></div>
          <h1>{first ? `Welcome, ${user.name.split(' ')[0]}!` : 'Add a garden'}</h1>
          <p className="muted">A garden is a shared space for your plants: a backyard, a balcony, the plants on your desk.</p>
        </div>
        <button className="card pad-lg row" style={{ cursor: 'pointer', textAlign: 'left', gap: 16 }} onClick={() => setMode('create')}>
          <span className="am-ico tint-green" style={{ width: 52, height: 52, borderRadius: 16, display: 'grid', placeItems: 'center' }}><Sprout /></span>
          <span className="spacer"><strong>Start a new garden</strong><br /><span className="small muted">Set the location and soil so care tips fit your climate.</span></span>
          <ArrowRight />
        </button>
        <button className="card pad-lg row" style={{ cursor: 'pointer', textAlign: 'left', gap: 16 }} onClick={() => setMode('join')}>
          <span className="am-ico tint-sky" style={{ width: 52, height: 52, borderRadius: 16, display: 'grid', placeItems: 'center' }}><Users /></span>
          <span className="spacer"><strong>Join someone&rsquo;s garden</strong><br /><span className="small muted">Enter the invite code they shared with you.</span></span>
          <ArrowRight />
        </button>
      </div>,
    );
  }

  if (mode === 'join') {
    return wrap(
      <form className="stack-lg" onSubmit={join}>
        <button type="button" className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setMode(null)}><ArrowLeft /> Back</button>
        <h1>Join a garden</h1>
        <label className="field"><span>Invite code</span>
          <input className="input code-box" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC1234" maxLength={10} autoFocus />
        </label>
        <button className="btn lg block" disabled={busy || code.length < 4}>{busy ? <Spinner /> : 'Join garden'}</button>
      </form>,
    );
  }

  const steps = [
    {
      title: 'Name your garden',
      body: (
        <div className="stack-lg">
          <label className="field"><span>Garden name</span><input className="input" value={g.name} onChange={(e) => patch({ name: e.target.value })} autoFocus /></label>
          <div className="field"><span>Where do your plants live?</span>
            <div className="grid-2" style={{ gap: 10 }}>
              {SETTINGS.map((s) => (
                <button type="button" key={s.id} className={cx('chip', g.setting === s.id && 'on')} style={{ justifyContent: 'flex-start', padding: '12px 14px' }} onClick={() => patch({ setting: s.id })}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ),
      ok: g.name.trim().length > 0,
    },
    {
      title: 'Where is it?',
      body: (
        <div className="stack">
          <p className="muted small">Used for the local weather forecast, frost and heat warnings, and advice that suits your climate. Only the rough location is stored.</p>
          <LocationPicker value={g} onChange={(loc) => patch({ ...loc, soil_type: '', soil: null })} />
        </div>
      ),
      ok: true,
      skip: g.lat == null,
    },
    {
      title: 'What soil do you grow in?',
      body: <SoilPicker location={g} value={g} onChange={patch} />,
      ok: true,
    },
  ];
  const s = steps[step];
  return wrap(
    <div className="stack-lg">
      <div className="row between">
        <button className="btn ghost sm" onClick={() => (step ? setStep(step - 1) : setMode(null))}><ArrowLeft /> Back</button>
        <span className="small muted bold">Step {step + 1} of {steps.length}</span>
      </div>
      <h1>{s.title}</h1>
      {s.body}
      <div className="row">
        {step < steps.length - 1
          ? <button className="btn lg block" disabled={!s.ok} onClick={() => setStep(step + 1)}>{s.skip ? 'Skip for now' : 'Continue'} <ArrowRight /></button>
          : <button className="btn lg block" disabled={busy} onClick={create}>{busy ? <Spinner /> : <>Create garden <Sprout /></>}</button>}
      </div>
    </div>,
  );
}
