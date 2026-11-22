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

