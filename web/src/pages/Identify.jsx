import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ScanSearch, Leaf, Check, Plus, RotateCcw, Lightbulb, HeartPulse, Sparkles } from 'lucide-react';
import { CatMark, PlantArt } from '../components/PlantArt.jsx';
import { Corner } from '../components/Scene.jsx';
import { api, uploadPhotos, photoUrl } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { plantIdentified } from '../lib/waiting.js';
import { PhotoPicker, Spinner, Toggle } from '../components/ui.jsx';
import { SpotField } from '../components/Spots.jsx';
import { CareGrid } from '../components/Care.jsx';
import { GoodToKnow } from '../components/GoodToKnow.jsx';
import { CATEGORIES, CATEGORY_META, pct, ago, cx } from '../lib/util.js';

export function Thinking({ photo, steps }) {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => Math.min(steps.length - 1, x + 1)), 2600); return () => clearInterval(t); }, [steps.length]);
  return (
    <div className="card pad-lg stack-lg">
      {photo && <div className="scan"><img src={photo} alt="" /></div>}
      <div className="thinking-steps">
        {steps.map((s, j) => <div key={s} className={j <= i ? 'on' : ''}>{j < i ? <Check /> : j === i ? <Spinner /> : <Leaf />} {s}</div>)}
      </div>
    </div>
  );
}

function AddToGarden({ item }) {
  const { garden, toast, bump } = useApp();
  const navigate = useNavigate();
  const { result } = item;
  const [f, setF] = useState({ nickname: result.common_name, spot: '', category: result.category, indoor: garden.setting === 'indoor' || result.category === 'houseplant' });
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  if (item.plant_id) {
    return <div className="card tint-green row between wrap"><h2 className="row"><Check size={24} /> Growing in your garden</h2><Link className="btn" to={`/plants/${item.plant_id}`}>Open it</Link></div>;
  }
  const save = async () => {
    setBusy(true);
    try {
      const plant = await plantIdentified(garden, item, f);
      toast(`${plant.nickname} is in your garden, reminders are set`);
      bump();
      navigate('/plants');
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  return (
    <div className="card pad-lg stack tint-green">
      <div className="row between wrap" style={{ gap: 14 }}>
        <div><h2>Is this one yours?</h2><p>Add it to {garden.name} to see it grow there and get reminders.</p></div>
        <button className="btn lg" onClick={save} disabled={busy || !f.nickname.trim()}>{busy ? <Spinner /> : <><Plus /> Add to my garden</>}</button>
      </div>
      {!more ? <button className="link-btn" onClick={() => setMore(true)}>Give it a nickname or a spot first</button> : (
        <>
          <div className="grid-2" style={{ gap: 12 }}>
            <label className="field"><span>Nickname</span><input className="input" value={f.nickname} onChange={(e) => setF({ ...f, nickname: e.target.value })} /></label>
            <SpotField value={f.spot} onChange={(spot) => setF({ ...f, spot })} />
          </div>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {CATEGORIES.map((c) => <button type="button" key={c} className={cx('chip', f.category === c && 'on')} onClick={() => setF({ ...f, category: c })}><CatMark c={c} /> {CATEGORY_META[c].one}</button>)}
          </div>
          <div className="row between"><span className="bold small">Grows indoors</span><Toggle checked={f.indoor} onChange={(v) => setF({ ...f, indoor: v })} label="Grows indoors" /></div>
        </>
      )}
    </div>
  );
}

