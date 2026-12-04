import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPinned, RotateCcw, Sun, Layers, Droplets, Ruler, AlertTriangle, CheckCircle2, XCircle, CalendarDays, Wrench, Check } from 'lucide-react';
import { PlantArt, CatMark } from '../components/PlantArt.jsx';
import { api, uploadPhotos, photoUrl } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { PhotoPicker, Ring, Spinner } from '../components/ui.jsx';
import { Thinking } from './Identify.jsx';
import { useSpots, VERDICT } from '../lib/spots.js';
import { SpotSheet } from '../components/Spots.jsx';
import { PlaceArt, SPOT_KINDS } from '../components/Places.jsx';
import { LIGHT_LABEL, cx } from '../lib/util.js';

const STEPS = ['Reading light and shadows', 'Looking at the soil and drainage', 'Checking your weather and season', 'Weighing up the spot'];

function SpotResult({ item }) {
  const r = item.result;
  const [label, color] = VERDICT[r.verdict] || VERDICT.fair;
  const o = r.observed || {};
  const fIcon = { good: CheckCircle2, warning: AlertTriangle, bad: XCircle };
  return (
    <div className="stack-lg">
      <div className="card pad-lg">
        <div className="score-gauge">
          <Ring value={r.suitability_score} label="/ 100" size={110} color={color} />
          <div className="stack" style={{ gap: 4 }}>
            {item.input?.intended && <span className="tag">For: {item.input.intended}</span>}
            <h2>{label}</h2>
            <p className="small">{r.summary}</p>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginBottom: 10 }}>What I can see</h3>
          <div className="stack small">
            <div className="row" style={{ alignItems: 'flex-start' }}><Sun size={17} /><span><b>{LIGHT_LABEL[o.light_estimate]}</b>{o.light_hours_estimate != null && ` · about ${o.light_hours_estimate} h of sun`}<br /><span className="muted">{o.light_reasoning}</span></span></div>
            <div className="row" style={{ alignItems: 'flex-start' }}><Layers size={17} /><span><b>{o.surface}</b><br /><span className="muted">{o.soil_look}</span></span></div>
            <div className="row"><Droplets size={17} /><span>Drainage: <b>{o.drainage}</b></span></div>
            <div className="row" style={{ alignItems: 'flex-start' }}><Ruler size={17} /><span>{o.space}</span></div>
            {o.hazards?.length > 0 && <div className="row wrap">{o.hazards.map((h) => <span key={h} className="tag terra">{h}</span>)}</div>}
          </div>
        </div>
        <div className="card">
          <h3 style={{ marginBottom: 4 }}>Conditions check</h3>
          {r.factors?.map((f) => {
            const I = fIcon[f.status] || AlertTriangle;
            return (
              <div key={f.factor} className="factor">
                <span className={`f-ico f-${f.status}`}><I /></span>
                <div><b className="small" style={{ textTransform: 'capitalize' }}>{f.factor}</b><p className="small muted">{f.detail}</p></div>
              </div>
            );
          })}
        </div>
      </div>

      {r.improvements?.length > 0 && (
        <div className="card tint-sun">
          <h3 className="row" style={{ marginBottom: 8 }}><Wrench size={18} /> Make it better</h3>
          <ul style={{ margin: 0, paddingLeft: 20 }} className="small stack">{r.improvements.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}

      <div className="card pad-lg">
        <h3 style={{ marginBottom: 10 }}>Plants that would love it here</h3>
        <div className="grid-2" style={{ gap: 10 }}>
          {r.best_plants_for_spot?.map((p) => (
            <div key={p.name} className="row card flat" style={{ padding: 12, alignItems: 'flex-start' }}>
              <span style={{ width: 42, flex: 'none' }}><PlantArt plant={p} sway={false} /></span>
              <div><b>{p.name}</b><p className="small muted">{p.why}</p></div>
            </div>
          ))}
        </div>
      </div>

      <div className="card pad-lg">
        <h3 style={{ marginBottom: 12 }}>How to plant it</h3>
        <ol className="steps small">{r.planting_steps?.map((s) => <li key={s}><span style={{ paddingTop: 3 }}>{s}</span></li>)}</ol>
        <div className="banner" style={{ marginTop: 16 }}><CalendarDays size={20} /><span className="small"><b>Best time to plant:</b> {r.best_time_to_plant}</span></div>
      </div>
    </div>
  );
}

/** The spot this check was saved as, with its name ready to change. */
function SavedSpot({ spot, onSaved }) {
  const { toast } = useApp();
  const [name, setName] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!spot) return null;
  const value = name ?? spot.name;
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api(`/spots/${spot.id}`, { method: 'PATCH', body: { name: value } }); await onSaved(); setName(null); toast(`Saved as ${value.trim()}`); } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };
  return (
    <form className="card saved-spot" onSubmit={save}>
      <PlaceArt kind={spot.kind} />
      <label className="field spacer"><span>Saved to your spots as</span><input className="input" value={value} onChange={(e) => setName(e.target.value)} maxLength={60} required /></label>
      {value !== spot.name ? <button className="btn" disabled={busy}>{busy ? <Spinner /> : <><Check /> Save name</>}</button> : <Link className="btn ghost" to="/map"><MapPinned /> See it on the map</Link>}
    </form>
  );
}

function Choice({ label, value, onChange, options, hint }) {
  return (
    <div className="field">
      <span>{label}</span>
      <div className="chips" style={{ flexWrap: 'wrap' }}>
        {options.map(([v, l]) => <button type="button" key={v} className={cx('chip', value === v && 'on')} onClick={() => onChange(value === v ? null : v)}>{l}</button>)}
      </div>
      {hint && <small className="muted">{hint}</small>}
    </div>
  );
}

export default function SpotCheck() {
  const { garden, toast, config } = useApp();
  const [files, setFiles] = useState([]);
  const [plants, setPlants] = useState([]);
  const [target, setTarget] = useState({ mode: 'unsure', plantId: '', intended: '' });
  const [note, setNote] = useState('');
  const [answers, setAnswers] = useState({ sun: null, surface: garden.setting === 'balcony' ? 'pot' : 'ground', drainage: null });
  const free = !config.ai;
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [item, setItem] = useState(null);
  const { spots, load } = useSpots();
  const [editing, setEditing] = useState(null);
  const [params, go] = useSearchParams();
  const check = params.get('check');
  useEffect(() => { api(`/gardens/${garden.id}/plants`).then((d) => setPlants(d.plants)).catch(() => {}); }, [garden.id]);
  // A check lives in the address, so a saved spot can link straight to it.
  useEffect(() => {
    if (!check) { setItem(null); return; }
    if (item?.id !== check) api(`/ai/history/${check}`).then((d) => setItem(d.item)).catch((e) => { toast(e.message, 'error'); go({}); });
  }, [check]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async () => {
    setBusy(true);
    setPreview(URL.createObjectURL(files[0]));
    try {
      const photos = await uploadPhotos(files);
      const body = { photos, gardenId: garden.id, note, ...(free ? { answers } : {}) };
      if (target.mode === 'plant' && target.plantId) body.plantId = target.plantId;
      if (target.mode === 'name' && target.intended) body.intended = target.intended;
      const res = await api('/ai/site-check', { method: 'POST', body });
      setItem({ ...res, input: { intended: body.intended || plants.find((p) => p.id === body.plantId)?.nickname } });
      setFiles([]); load(); go({ check: res.id });
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Check a planting spot</h1><p className="sub">Photograph the place you want to plant, and find out if it&rsquo;s right.</p></div>
        {item && <button className="btn ghost" onClick={() => { setFiles([]); go({}); }}><RotateCcw /> New spot</button>}
      </div>
      {free && !item && !busy && <p className="small muted">Checked against your answers, your area&rsquo;s soil map, this week&rsquo;s forecast and each plant&rsquo;s needs.</p>}
      {busy ? <Thinking photo={preview} steps={STEPS} /> : item ? <div className="stack-lg"><SavedSpot key={item.id} spot={spots?.find((s) => s.check_id === item.id)} onSaved={load} /><SpotResult item={item} /></div> : (
        <div className="card pad-lg duo">
          <PhotoPicker files={files} setFiles={setFiles} max={2} hint="Stand back so the photo shows the ground, the sky and anything casting shade. A second photo from another angle helps." />
          <div className="stack-lg">
          <div className="field">
            <span>What do you want to plant?</span>
            <div className="segmented">
              <button className={cx(target.mode === 'unsure' && 'on')} onClick={() => setTarget({ ...target, mode: 'unsure' })}>Not sure yet</button>
              <button className={cx(target.mode === 'name' && 'on')} onClick={() => setTarget({ ...target, mode: 'name' })}>Type a plant</button>
              {plants.length > 0 && <button className={cx(target.mode === 'plant' && 'on')} onClick={() => setTarget({ ...target, mode: 'plant' })}>One of mine</button>}
            </div>
            {target.mode === 'name' && <input className="input" value={target.intended} onChange={(e) => setTarget({ ...target, intended: e.target.value })} placeholder="e.g. tomatoes, a lemon tree, roses" />}
            {target.mode === 'plant' && (
              <select className="input" value={target.plantId} onChange={(e) => setTarget({ ...target, plantId: e.target.value })}>
                <option value="">Choose a plant…</option>
                {plants.map((p) => <option key={p.id} value={p.id}>{p.nickname}</option>)}
              </select>
            )}
          </div>
          {free ? (
            <>
              <Choice label="How many hours of direct sun does it get?" value={answers.sun} onChange={(v) => setAnswers({ ...answers, sun: v })}
                options={[['lt2', 'Under 2 h'], ['2to4', '2–4 h'], ['4to6', '4–6 h'], ['6plus', '6 h or more']]} hint="Not sure? Leave it and I’ll estimate from the photo." />
              <Choice label="Where will it grow?" value={answers.surface} onChange={(v) => setAnswers({ ...answers, surface: v })}
                options={[['ground', 'In the ground'], ['raised_bed', 'Raised bed'], ['pot', 'Pot'], ['paving', 'On paving']]} />
              {answers.surface !== 'pot' && answers.surface !== 'paving' && (
                <Choice label="After heavy rain, the water…" value={answers.drainage} onChange={(v) => setAnswers({ ...answers, drainage: v })}
                  options={[['fast', 'Soaks in fast'], ['ok', 'Gone in a few hours'], ['slow', 'Puddles for ages']]} />
              )}
            </>
          ) : (
            <label className="field"><span>Anything I can&rsquo;t see? <small>(optional)</small></span><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. faces west, gets afternoon sun, water pools after rain" /></label>
          )}
          <button className="btn lg block" disabled={!files.length} onClick={run}><MapPinned /> Check this spot</button>
          </div>
        </div>
      )}
      {!busy && !item && spots?.length > 0 && (
        <section>
          <div className="section-title row between"><h2>Your spots</h2><Link to="/map">See them on the map</Link></div>
          <div className="spot-cards">
            {spots.map((s) => (
              <button key={s.id} type="button" className="spot-card" onClick={() => (s.check_id ? go({ check: s.check_id }) : setEditing(s))}>
                <span className="spot-pic">{s.photo ? <img src={photoUrl(s.photo)} alt="" /> : <PlaceArt kind={s.kind} />}</span>
                <b>{s.name}</b>
                <small>{s.verdict ? `${VERDICT[s.verdict]?.[0]} · ${s.score}/100` : s.light ? LIGHT_LABEL[s.light] : SPOT_KINDS[s.kind]?.label}</small>
              </button>
            ))}
          </div>
        </section>
      )}
      {editing && <SpotSheet spot={editing} plants={plants} onClose={() => setEditing(null)} />}
    </div>
  );
}
