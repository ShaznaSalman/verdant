import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, HeartPulse, MessageCircle, Camera, NotebookPen, Plus, Trash2, Pause, Play, CloudRain, Flower2, Droplets, Sprout, Scissors, ShoppingBasket, Stethoscope } from 'lucide-react';
import { Clump, Vine } from '../components/Scene.jsx';
import { PlantArt, CatMark, mix } from '../components/PlantArt.jsx';
import { api, uploadPhotos, photoUrl } from '../lib/api.js';
import { useApp, celebrate } from '../state.jsx';
import { Sheet, PhotoPicker, Spinner, StatusDot, TaskIcon, Toggle, Empty, Ring, taskIconFor } from '../components/ui.jsx';
import { TaskItem } from '../components/Tasks.jsx';
import { SpotField } from '../components/Spots.jsx';
import { CareGrid } from '../components/Care.jsx';
import { GoodToKnow, Safety } from '../components/GoodToKnow.jsx';
import { Thinking } from './Identify.jsx';
import { HarvestSheet, fmtHarvest, fmtAmount } from '../components/Harvest.jsx';
import { CATEGORIES, CATEGORY_META, STATUS_META, ago, dueText, cx } from '../lib/util.js';

const TASK_TYPES = { water: 'Water', fertilize: 'Feed', prune: 'Prune', repot: 'Repot', mist: 'Mist', rotate: 'Rotate', harvest: 'Harvest', pest_check: 'Check for pests', custom: 'Other' };
const QUICK = [['water', 'Watered', Droplets], ['fertilize', 'Fed', Sprout], ['prune', 'Pruned', Scissors], ['harvest', 'Harvested', ShoppingBasket], ['bloom', 'Bloomed', Flower2]];

function EditSheet({ plant, onClose, onSaved }) {
  const { toast, bump } = useApp();
  const navigate = useNavigate();
  const [f, setF] = useState({ nickname: plant.nickname, spot: plant.spot || '', category: plant.category, indoor: plant.indoor, notes: plant.notes || '', planted_on: plant.planted_on || '', common_name: plant.common_name || '' });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...f };
      if (files.length) body.photo = (await uploadPhotos(files))[0];
      const { plant: p } = await api(`/plants/${plant.id}`, { method: 'PATCH', body });
      onSaved(p); bump(); onClose(); toast('Saved');
    } catch (err) { toast(err.message, 'error'); setBusy(false); }
  };
  const remove = async () => {
    if (!confirm(`Remove ${plant.nickname} and its journal? This can't be undone.`)) return;
    await api(`/plants/${plant.id}`, { method: 'DELETE' });
    bump(); toast(`${plant.nickname} removed`); navigate('/plants');
  };
  return (
    <Sheet title={`Edit ${plant.nickname}`} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <label className="field"><span>Nickname</span><input className="input" value={f.nickname} onChange={(e) => setF({ ...f, nickname: e.target.value })} required /></label>
        <label className="field"><span>Species</span><input className="input" value={f.common_name} onChange={(e) => setF({ ...f, common_name: e.target.value })} /></label>
        <div className="grid-2" style={{ gap: 12 }}>
          <SpotField value={f.spot} onChange={(spot) => setF({ ...f, spot })} />
          <label className="field"><span>Planted on</span><input className="input" type="date" value={f.planted_on} onChange={(e) => setF({ ...f, planted_on: e.target.value })} /></label>
        </div>
        <div className="chips" style={{ flexWrap: 'wrap' }}>
          {CATEGORIES.map((c) => <button type="button" key={c} className={cx('chip', f.category === c && 'on')} onClick={() => setF({ ...f, category: c })}><CatMark c={c} /> {CATEGORY_META[c].one}</button>)}
        </div>
        <div className="row between"><span className="bold small">Grows indoors <span className="muted" style={{ fontWeight: 600 }}>(no rain-based watering changes)</span></span><Toggle checked={f.indoor} onChange={(v) => setF({ ...f, indoor: v })} label="Grows indoors" /></div>
        <label className="field"><span>Notes</span><textarea className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Where you got it, quirks, anything to remember" /></label>
        <div className="field"><span>New cover photo</span><PhotoPicker files={files} setFiles={setFiles} max={1} /></div>
        <button className="btn lg block" disabled={busy}>{busy ? <Spinner /> : 'Save changes'}</button>
        <button type="button" className="btn danger block" onClick={remove}><Trash2 /> Remove plant</button>
      </form>
    </Sheet>
  );
}

function JournalSheet({ plant, type, onClose, onSaved }) {
  const { toast } = useApp();
  const [note, setNote] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const photo = files.length ? (await uploadPhotos(files))[0] : null;
      await api(`/plants/${plant.id}/logs`, { method: 'POST', body: { type: photo && !note ? 'photo' : type, note, photo } });
      onSaved(); onClose(); toast('Added to the journal');
    } catch (err) { toast(err.message, 'error'); setBusy(false); }
  };
  return (
    <Sheet title="Journal entry" onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="New leaves, first flower, yellow spots, moved to a sunnier spot…" autoFocus />
        <PhotoPicker files={files} setFiles={setFiles} max={1} hint="Progress photos let you (and Fern) see how it grows over time." />
        <button className="btn lg block" disabled={busy || (!note && !files.length)}>{busy ? <Spinner /> : 'Save entry'}</button>
      </form>
    </Sheet>
  );
}

const SYMPTOM_CHIPS = [
  ['yellow_leaves', 'Yellow leaves'], ['yellow_lower', 'Lower leaves yellow'], ['brown_tips', 'Brown, crispy tips'], ['brown_spots', 'Brown or black spots'],
  ['wilting', 'Wilting'], ['leaf_drop', 'Dropping leaves'], ['curling', 'Curling leaves'], ['pale_leggy', 'Pale or leggy'],
  ['white_powder', 'White powder'], ['bugs', 'Bugs'], ['sticky', 'Sticky leaves'], ['holes', 'Holes in leaves'],
  ['mushy_stem', 'Mushy stem base'], ['no_flowers', 'No flowers or fruit'], ['slow_growth', 'Not growing'],
];

function HealthSheet({ plant, onClose, onDone }) {
  const { toast, config } = useApp();
  const free = !config.ai;
  const [symptoms, setSymptoms] = useState([]);
  const [moisture, setMoisture] = useState(null);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [res, setRes] = useState(null);
  const run = async () => {
    setBusy(true); setPreview(files[0] ? URL.createObjectURL(files[0]) : null);
    try {
      const photos = files.length ? await uploadPhotos(files) : [];
      const r = await api(`/plants/${plant.id}/health-check`, { method: 'POST', body: { photos, ...(free ? { symptoms, moisture } : {}) } });
      setRes(r.result); onDone();
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  const color = { thriving: '#3f8a4c', okay: '#a6b934', stressed: '#f3ab2c', sick: '#d4502f' };
  return (
    <Sheet title={`Health check: ${plant.nickname}`} onClose={onClose} wide>
      {busy ? <Thinking photo={preview} steps={['Looking at leaf colour and shape', 'Checking for pests and disease', 'Comparing with its journal', 'Preparing advice']} />
        : res ? (
          <div className="stack-lg">
            <div className="score-gauge">
              <Ring value={res.score} label="health" color={color[res.health]} />
              <div className="stack" style={{ gap: 4 }}>
                {res.urgent && <span className="tag rose">Needs care soon</span>}
                <h2 style={{ textTransform: 'capitalize' }}>{res.health}</h2>
                <p className="small">{res.summary}</p>
              </div>
            </div>
            {res.observations?.length > 0 && <div><b className="small">What I noticed</b><ul className="small" style={{ margin: '6px 0 0', paddingLeft: 20 }}>{res.observations.map((o) => <li key={o}>{o}</li>)}</ul></div>}
            {res.likely_causes?.length > 0 && <div className="stack"><b className="small">Likely causes</b>{res.likely_causes.map((c) => <div key={c.cause} className="card flat" style={{ padding: 12 }}><span className={`tag ${c.likelihood === 'high' ? 'rose' : c.likelihood === 'medium' ? 'sun' : ''}`}>{c.likelihood}</span> <b>{c.cause}</b><p className="small muted">{c.evidence}</p></div>)}</div>}
            {res.actions?.length > 0 && <div className="stack"><b className="small">What to do</b>{res.actions.map((a) => <div key={a.action} className="row small" style={{ alignItems: 'flex-start' }}><span className="tag sky">{a.when.replace('_', ' ')}</span><span>{a.action}</span></div>)}</div>}
            {res.growth_note && <div className="banner"><Flower2 size={20} /><span className="small">{res.growth_note}</span></div>}
            <button className="btn block" onClick={onClose}>Done</button>
          </div>
        ) : (
          <div className="stack-lg">
            {free ? (
              <>
                <p className="muted small">Tick what you can see. I&rsquo;ll weigh it against {plant.nickname}&rsquo;s needs, its watering and feeding history and the weather.</p>
                <div className="field">
                  <span>What do you notice?</span>
                  <div className="chips" style={{ flexWrap: 'wrap' }}>
                    {SYMPTOM_CHIPS.map(([k, l]) => <button type="button" key={k} className={cx('chip', symptoms.includes(k) && 'on')} onClick={() => setSymptoms((s) => s.includes(k) ? s.filter((x) => x !== k) : [...s, k])}>{l}</button>)}
                  </div>
                </div>
                <div className="field">
                  <span>Push a finger 3 cm into the soil. It feels…</span>
                  <div className="segmented">
                    {[['dry', 'Dry'], ['moist', 'Moist'], ['soggy', 'Soggy']].map(([k, l]) => <button key={k} className={cx(moisture === k && 'on')} onClick={() => setMoisture(moisture === k ? null : k)}>{l}</button>)}
                  </div>
                </div>
                <PhotoPicker files={files} setFiles={setFiles} max={3} hint="Optional: a photo is saved to its journal and gives a rough colour reading." />
                <button className="btn lg block" onClick={run}><Stethoscope /> {symptoms.length || moisture ? 'Check health' : 'Looks fine: record a check'}</button>
              </>
            ) : (
              <>
                <p className="muted small">Take a clear photo of the leaves (both sides if you see spots) and Fern will check for pests, disease, and watering or light problems, using the plant&rsquo;s journal for context.</p>
                <PhotoPicker files={files} setFiles={setFiles} max={3} />
                <button className="btn lg block" disabled={!files.length} onClick={run}><Stethoscope /> Check health</button>
              </>
            )}
          </div>
        )}
    </Sheet>
  );
}

function TaskEditor({ plant, tasks, reload }) {
  const { toast } = useApp();
  const [adding, setAdding] = useState(false);
  const [n, setN] = useState({ type: 'custom', label: '', interval_days: 7, in_days: 1 });
  const update = async (t, body) => { await api(`/tasks/${t.id}`, { method: 'PATCH', body }).catch((e) => toast(e.message, 'error')); reload(); };
  const remove = async (t) => { await api(`/tasks/${t.id}`, { method: 'DELETE' }); reload(); };
  const add = async (e) => {
    e.preventDefault();
    await api(`/plants/${plant.id}/tasks`, { method: 'POST', body: { ...n, label: n.label || TASK_TYPES[n.type] } }).catch((err) => toast(err.message, 'error'));
    setAdding(false); setN({ type: 'custom', label: '', interval_days: 7, in_days: 1 }); reload();
  };
  return (
    <div className="stack">
      {tasks.map((t) => {
        return (
          <div key={t.id} className="row" style={{ opacity: t.active ? 1 : 0.5, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
            <TaskIcon type={t.type} />
            <div className="spacer">
              <b className="small">{t.label}</b>
              <div className="tiny muted">{t.active ? `Next: ${dueText(t.next_due).toLowerCase()}` : 'Paused'}{t.last_done ? ` · last done ${ago(t.last_done)}` : ''}{t.type === 'water' && t.weather_aware ? ' · adjusts for rain & heat' : ''}</div>
            </div>
            <label className="row tiny muted" style={{ gap: 4 }}>every
              <input className="input" type="number" min="1" max="365" defaultValue={t.interval_days} style={{ width: 64, padding: '6px 8px' }}
                onBlur={(e) => Number(e.target.value) !== t.interval_days && update(t, { interval_days: Number(e.target.value) })} /> d
            </label>
            <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => update(t, { active: !t.active })} aria-label={t.active ? 'Pause' : 'Resume'}>{t.active ? <Pause size={15} /> : <Play size={15} />}</button>
            <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => remove(t)} aria-label="Delete reminder"><Trash2 size={15} /></button>
          </div>
        );
      })}
      {adding ? (
        <form className="card flat stack" style={{ padding: 14 }} onSubmit={add}>
          <div className="grid-2" style={{ gap: 10 }}>
            <select className="input" value={n.type} onChange={(e) => setN({ ...n, type: e.target.value })}>{Object.entries(TASK_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input className="input" value={n.label} onChange={(e) => setN({ ...n, label: e.target.value })} placeholder="Label (e.g. Spray neem oil)" />
          </div>
          <div className="row wrap small">
            Starts in <input className="input" type="number" min="0" value={n.in_days} onChange={(e) => setN({ ...n, in_days: Number(e.target.value) })} style={{ width: 70 }} /> days, repeats every
            <input className="input" type="number" min="1" value={n.interval_days} onChange={(e) => setN({ ...n, interval_days: Number(e.target.value) })} style={{ width: 70 }} /> days
          </div>
          <div className="row"><button className="btn sm">Add reminder</button><button type="button" className="btn ghost sm" onClick={() => setAdding(false)}>Cancel</button></div>
        </form>
      ) : <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAdding(true)}><Plus /> Add reminder</button>}
    </div>
  );
}

export default function PlantDetail() {
  const { id } = useParams();
  const { garden, toast, bump } = useApp();
  const [data, setData] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [tab, setTab] = useState('care');
  const load = useCallback(() => api(`/plants/${id}`).then(setData).catch((e) => { toast(e.message, 'error'); setData(false); }), [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (garden?.lat != null) api(`/gardens/${garden.id}/weather`).then((d) => setForecast(d.forecast)).catch(() => {}); }, [garden?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (data === false) return <Empty art="rosette" title="Plant not found" action={<Link to="/plants" className="btn">Back to plants</Link>} />;
  if (!data) return <div className="page"><div className="skeleton" style={{ height: 260 }} /><div className="skeleton" style={{ height: 120 }} /></div>;
  const { plant, tasks, logs, harvest } = data;
  const edible = ['vegetable', 'fruit', 'herb'].includes(plant.category) || harvest?.harvests > 0;
  const p = plant.profile || {};
  const due = tasks.filter((t) => t.active && new Date(t.next_due) <= new Date(Date.now() + 12 * 3600000));

  const quickLog = async (type, label, e) => {
    if (type === 'harvest') { setSheet('harvest'); return; }
    celebrate(e.currentTarget, type);
    try { await api(`/plants/${plant.id}/logs`, { method: 'POST', body: { type } }); toast(`${label} · noted`); load(); bump(); }
    catch (err) { toast(err.message, 'error'); }
  };
  const setStatus = async (status) => {
    const { plant: np } = await api(`/plants/${plant.id}`, { method: 'PATCH', body: { status } });
    setData({ ...data, plant: np }); bump();
  };

  return (
    <div className="page">
      <div className={`hero cat-${plant.category}`}>
        <div className="hero-text">
          <div className="row between">
            <Link to="/plants" className="icon-btn" aria-label="Back to plants"><ArrowLeft /></Link>
            <button className="icon-btn" onClick={() => setSheet('edit')} aria-label="Edit plant"><Pencil /></button>
          </div>
          <h1>{plant.nickname}</h1>
          <div className="sci">{plant.common_name !== plant.nickname && plant.common_name}{plant.common_name !== plant.nickname && plant.common_name && plant.scientific_name && <br />}<i>{plant.scientific_name}</i></div>
          <div className="hero-facts">
            <StatusDot status={plant.status} />
            <span>{CATEGORY_META[plant.category]?.one}</span>
            {plant.spot && <Link to="/map">{plant.spot}</Link>}
          </div>
        </div>
        <div className="hero-pic">
          {plant.photo ? <img src={photoUrl(plant.photo)} alt={plant.nickname} /> : <><Clump f={mix('#2c7a74', '#f5bd92', 0.45)} /><Vine f="#4b8b3f" n={4} bloom="#f3ab2c" style={{ right: '4%', width: 110 }} /><PlantArt plant={plant} droop={['sick', 'needs_attention'].includes(plant.status) || due.some((t) => t.type === 'water')} /></>}
        </div>
        <div className="ledge" aria-hidden />
      </div>

      <div className="row wrap">
        {QUICK.map(([t, label, I]) => <button key={t} className="chip" onClick={(e) => quickLog(t, label, e)}><I size={17} /> {label}</button>)}
        <button className="chip" onClick={() => setSheet('journal')}><NotebookPen size={16} /> Note</button>
        <button className="chip" onClick={() => setSheet('journal')}><Camera size={16} /> Photo</button>
      </div>

      {edible && (
        <button className="card row tint-sun" style={{ cursor: 'pointer', textAlign: 'left', border: 0 }} onClick={() => setSheet('harvest')}>
          <ShoppingBasket size={30} aria-hidden />
          <span className="spacer">
            <b>{harvest?.harvests ? fmtHarvest(harvest) : 'No harvests yet'}</b><br />
            <span className="small">{harvest?.harvests ? `${harvest.harvests} harvest${harvest.harvests === 1 ? '' : 's'}, last ${ago(harvest.last)}` : 'Log what you pick to track your yield'}</span>
          </span>
          <span className="btn sm soft"><Plus /> Harvest</span>
        </button>
      )}

      <div className="grid-2">
        <button className="card row tint-rose" style={{ cursor: 'pointer', textAlign: 'left' }} onClick={() => setSheet('health')}>
          <HeartPulse /><span className="spacer"><b>Health check</b><br /><span className="small">Photo a leaf and spot problems early</span></span>
        </button>
        <Link to={`/chat?plant=${plant.id}`} className="card row tint-sky" style={{ textDecoration: 'none', color: 'inherit' }}>
          <MessageCircle /><span className="spacer"><b>Ask Fern about {plant.nickname}</b><br /><span className="small">She knows its history and your weather</span></span>
        </Link>
      </div>

      {due.length > 0 && (
        <div className="card pad-lg">
          <div className="card-head"><h2>Due now</h2></div>
          <div className="tasks">{due.map((t) => <TaskItem key={t.id} task={{ ...t, nickname: plant.nickname, photo: plant.photo, category: plant.category }} showPlant={false} onDone={() => { load(); bump(); }} />)}</div>
        </div>
      )}

      <div className="segmented" style={{ alignSelf: 'flex-start' }}>
        {[['care', 'Care guide'], ['schedule', 'Schedule'], ['journal', `Journal (${logs.length})`], ['about', 'About']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === 'care' && (
        <div className="stack-lg page">
          {p.care ? <CareGrid profile={p} garden={garden} forecast={forecast} indoor={plant.indoor} /> : <div className="card"><Empty art="basil" title="No care guide yet">Identify this plant with a photo to get a full care guide.</Empty></div>}
          {p.care && <GoodToKnow profile={p} />}
        </div>
      )}

      {tab === 'schedule' && (
        <div className="card pad-lg page">
          <div className="card-head"><h2>Reminders</h2></div>
          <TaskEditor plant={plant} tasks={tasks} reload={load} />
          {tasks.some((t) => t.adjusted_note) && <div className="banner" style={{ marginTop: 12 }}><CloudRain size={18} /><span className="small">{tasks.find((t) => t.adjusted_note).adjusted_note}</span></div>}
          <hr className="divider" style={{ margin: '16px 0' }} />
          <div className="field"><span>How is it doing?</span>
            <div className="chips" style={{ flexWrap: 'wrap' }}>
              {Object.entries(STATUS_META).map(([k, m]) => <button key={k} className={cx('chip', plant.status === k && 'on')} onClick={() => setStatus(k)}>{m.label}</button>)}
            </div>
          </div>
        </div>
      )}

      {tab === 'journal' && (
        <div className="card pad-lg page">
          <div className="card-head"><h2>Journal</h2><button className="btn sm soft" onClick={() => setSheet('journal')}><Plus /> Entry</button></div>
          {logs.length ? (
            <div className="timeline">
              {logs.map((l) => {
                const I = taskIconFor(l.type);
                return (
                  <div key={l.id} className="tl-item">
                    <span className="tl-dot">{l.type === 'health' ? <HeartPulse /> : l.type === 'note' || l.type === 'photo' ? <NotebookPen /> : l.type === 'added' ? <CatMark c="other" /> : l.type === 'bloom' ? <Flower2 /> : <I />}</span>
                    <div className="tl-body">
                      <div className="row between"><b className="small">{label(l)}</b><span className="tiny muted">{ago(l.created_at)}</span></div>
                      {l.note && <p className="small" style={{ color: 'var(--ink-2)' }}>{l.note}</p>}
                      <span className="tiny muted">{l.user_name}</span>
                      {l.photo && <img src={photoUrl(l.photo)} alt="" loading="lazy" />}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <Empty art="fern" title="No entries yet">Log care and add progress photos to watch it grow.</Empty>}
        </div>
      )}

      {tab === 'about' && (
        <div className="stack-lg page">
          <div className="card pad-lg stack">
            {p.about ? <p>{p.about}</p> : <p className="muted">No details yet.</p>}
            {p.fun_fact && <p className="small"><b>Fun fact:</b> {p.fun_fact}</p>}
            {p.origin && <p className="small"><b>Origin:</b> {p.origin}</p>}
            <div className="row wrap">
              {p.difficulty && <span className="tag">{p.difficulty} to grow</span>}
              {p.growth?.lifecycle && <span className="tag sky">{p.growth.lifecycle}</span>}
              {p.growth?.growth_rate && <span className="tag sun">{p.growth.growth_rate} growth</span>}
              {p.growth?.mature_height_cm && <span className="tag terra">up to {p.growth.mature_height_cm} cm</span>}
              {p.growth?.days_to_maturity && <span className="tag">harvest in ~{p.growth.days_to_maturity} days</span>}
              {plant.planted_on && <span className="tag">planted {new Date(plant.planted_on).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
            </div>
          </div>
          {p.toxicity && <div className="knows"><Safety toxicity={p.toxicity} /></div>}
          {plant.notes && <div className="card"><h3 style={{ marginBottom: 6 }}>Notes</h3><p className="small" style={{ whiteSpace: 'pre-wrap' }}>{plant.notes}</p></div>}
        </div>
      )}

      {sheet === 'edit' && <EditSheet plant={plant} onClose={() => setSheet(null)} onSaved={(np) => setData({ ...data, plant: np })} />}
      {sheet === 'journal' && <JournalSheet plant={plant} type="note" onClose={() => setSheet(null)} onSaved={load} />}
      {sheet === 'harvest' && <HarvestSheet plant={plant} onClose={() => setSheet(null)} onDone={load} />}
      {sheet === 'health' && <HealthSheet plant={plant} onClose={() => setSheet(null)} onDone={() => { load(); bump(); }} />}
    </div>
  );
}

function label(l) {
  return { water: 'Watered', fertilize: 'Fed', prune: 'Pruned', repot: 'Repotted', mist: 'Misted', rotate: 'Rotated', harvest: `Harvested${l.data?.amount ? ` · ${fmtAmount(l.data)}` : ''}`, pest_check: 'Checked for pests', note: 'Note', photo: 'Progress photo', health: `Health check${l.data?.health ? `: ${l.data.health}` : ''}`, added: 'Joined the garden', bloom: 'First bloom!', custom: 'Care' }[l.type] || l.type;
}
