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

export function IdentifyResult({ item, garden, children }) {
  const { result: r, photos } = item;
  if (!r.is_plant) {
    return (
      <div className="card pad-lg center stack">
        
        <h2>I couldn&rsquo;t spot a plant</h2>
        <p className="muted">{r.photo_tip || 'Try a closer photo with the leaves in focus and good light.'}</p>
      </div>
    );
  }
  const conf = r.confidence ?? 0;
  return (
    <div className="stack-lg">
      <div className="card pad-lg">
        <div className="row" style={{ gap: 16, alignItems: 'flex-start' }}>
          <img src={photoUrl(photos[0])} alt="" style={{ width: 104, height: 104, borderRadius: 20, objectFit: 'cover', flex: 'none' }} />
          <div className="stack" style={{ gap: 4, minWidth: 0 }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="tag"><CatMark c={r.category} /> {CATEGORY_META[r.category]?.one}</span>
              <span className={`tag ${r.difficulty === 'easy' ? '' : r.difficulty === 'hard' ? 'rose' : 'sun'}`}>{r.difficulty} to grow</span>
            </div>
            <h1 style={{ fontSize: '1.7rem' }}>{r.common_name}</h1>
            <p className="muted" style={{ fontStyle: 'italic' }}>{r.scientific_name} · {r.family}</p>
          </div>
        </div>
        <div className="stack" style={{ marginTop: 16, gap: 6 }}>
          <div className="row between small"><b>{conf >= 0.85 ? 'Confident match' : conf >= 0.6 ? 'Likely match' : 'Best guess'}</b><span className="muted">{pct(conf)}</span></div>
          <div className="confidence"><i style={{ width: pct(conf) }} /></div>
          <p className="tiny muted">Checked with {r.sources?.join(' + ')}</p>
        </div>
        {r.about && <p style={{ marginTop: 14 }}>{r.about}</p>}
        {r.reference_images?.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <b className="small">Compare with reference photos</b>
            <div className="ref-strip">{r.reference_images.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt={`${r.scientific_name} reference`} loading="lazy" /></a>)}</div>
          </div>
        )}
        {r.fun_fact && <p className="small" style={{ marginTop: 10 }}><Sparkles size={14} style={{ verticalAlign: -2, color: 'var(--terra)' }} /> <b>Fun fact:</b> {r.fun_fact}</p>}
      </div>

      {children}

      {r.alternatives?.length > 0 && conf < 0.9 && (
        <div className="card">
          <h3 style={{ marginBottom: 8 }}>Could also be…</h3>
          {r.alternatives.map((a) => (
            <div key={a.scientific_name} className="list-row" style={{ alignItems: 'flex-start' }}>
              <span className="tag sun">{pct(a.confidence)}</span>
              <div style={{ minWidth: 0 }}><b>{a.common_name}</b> <i className="muted small">{a.scientific_name}</i><p className="small muted">{a.how_to_tell_apart}</p>
                {a.images?.length > 0 && <div className="ref-strip small-refs">{a.images.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" loading="lazy" /></a>)}</div>}</div>
            </div>
          ))}
        </div>
      )}

      {r.notice && <div className="banner"><Lightbulb size={20} /><span className="small">{r.notice}</span></div>}
      {r.photo_tip && <div className="banner"><Lightbulb size={20} /><span className="small">{r.photo_tip}</span></div>}

      <div className="card pad-lg">
        <div className="card-head"><h2>How to care for it</h2></div>
        <CareGrid profile={r} garden={garden} />
      </div>

      {r.health_observation && <div className="card"><h3 className="row" style={{ marginBottom: 6 }}><HeartPulse size={18} /> In your photo</h3><p>{r.health_observation}</p></div>}
      <GoodToKnow profile={r} />
    </div>
  );
}

const FREE_STEPS = ['Looking closely at leaves and flowers', 'Comparing similar species', 'Finding the care guide', 'Checking your local weather'];

function SetupBanner() {
  return (
    <div className="card pad-lg stack tint-sun" style={{ border: 0, marginBottom: 16 }}>
      <h3>One quick step to turn on plant ID</h3>
      <p className="small">Identification uses Pl@ntNet, a free botanical database. Get a free key (500 photos a day, no card):</p>
      <ol className="small" style={{ margin: 0, paddingLeft: 20 }}>
        <li>Sign up at <a href="https://my.plantnet.org" target="_blank" rel="noreferrer">my.plantnet.org</a> and open <b>My API key</b>.</li>
        <li>Paste it after <code>PLANTNET_API_KEY=</code> in the server&rsquo;s <code>.env</code> file.</li>
        <li>Restart the server.</li>
      </ol>
    </div>
  );
}

const STEPS = ['Looking closely at leaves and stems', 'Comparing similar species', 'Checking your local climate', 'Writing a care guide for you'];

export default function Identify() {
  const { garden, toast, config, bump } = useApp();
  const free = !config.ai;
  const [params] = useSearchParams();
  const [files, setFiles] = useState([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [item, setItem] = useState(null);
  const [history, setHistory] = useState([]);
  useEffect(() => { api('/ai/history?kind=identify').then((d) => setHistory(d.items)).catch(() => {}); }, [item]);
  useEffect(() => {
    const hid = params.get('h');
    if (hid) api(`/ai/history/${hid}`).then((d) => setItem(d.item)).catch(() => {});
  }, [params]);

  const run = async () => {
    setBusy(true);
    setPreview(URL.createObjectURL(files[0]));
    try {
      const photos = await uploadPhotos(files);
      const res = await api('/ai/identify', { method: 'POST', body: { photos, gardenId: garden.id, note } });
      setItem(res);
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  const [adding, setAdding] = useState(null);
  const quickAdd = async (h) => {
    setAdding(h.id);
    try {
      const plant = await plantIdentified(garden, h);
      setHistory((list) => list.map((x) => (x.id === h.id ? { ...x, plant_id: plant.id } : x)));
      toast(`${plant.nickname} is in your garden, reminders are set`); bump();
    } catch (e) { toast(e.message, 'error'); }
    setAdding(null);
  };
  const reset = () => { setItem(null); setFiles([]); setNote(''); };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Identify a plant</h1><p className="sub">Name, care guide and ideal conditions, tuned to where you live.</p></div>
        {item && <button className="btn ghost" onClick={reset}><RotateCcw /> New photo</button>}
      </div>
      {!item && !busy && free && !config.plantnet && !config.localModel && <SetupBanner />}
      {!item && !busy && free && !config.plantnet && config.localModel?.status === 'loading' && <div className="banner" style={{ marginBottom: 12 }}><Lightbulb size={20} /><span className="small">The offline plant model is downloading ({config.localModel.progress}%). Identification works once it finishes.</span></div>}
      {!item && !busy && free && (config.plantnet || config.localModel) && <p className="small muted">Identified by {config.plantnet ? 'Pl@ntNet (with Verdant’s offline model as backup)' : 'Verdant’s offline plant model'}, with care guides from Verdant&rsquo;s plant library and your local weather.</p>}
      {busy ? <Thinking photo={preview} steps={free ? FREE_STEPS : STEPS} /> : item ? (
        <>
          <IdentifyResult key={item.id} item={item} garden={garden}><AddToGarden item={item} /></IdentifyResult>
        </>
      ) : (
        <div className="duo">
        <div className="card pad-lg stack-lg">
          <PhotoPicker files={files} setFiles={setFiles} max={3} hint="Add up to 3 photos of the same plant: the whole plant, a leaf close-up, and a flower or fruit if it has one." />
          {files.length > 0 && (
            <>
              <label className="field"><span>Anything else? <small>(optional)</small></span><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. found it in a shady corner, smells like lemon" /></label>
              <button className="btn lg block" onClick={run}><ScanSearch /> Identify</button>
            </>
          )}
        </div>
        {history.length > 0 ? (
        <div className="card">
          <h3 style={{ marginBottom: 6 }}>Recent identifications</h3>
          {history.slice(0, 8).map((h) => (
            <div key={h.id} className="list-row">
              <button className="id-row" onClick={() => setItem(h)}>
                <img src={photoUrl(h.photos[0])} alt="" style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover' }} />
                <span className="spacer"><b>{h.result.common_name || 'Not recognised'}</b><br /><i className="small muted">{h.result.scientific_name}{h.result.scientific_name && ' · '}</i><span className="small muted">{ago(h.created_at)}</span></span>
              </button>
              {h.plant_id ? <Link className="btn ghost sm" to={`/plants/${h.plant_id}`}><Check /> In your garden</Link>
                : h.result.is_plant && <button className="btn sm" disabled={!!adding} onClick={() => quickAdd(h)}>{adding === h.id ? <Spinner /> : <><Plus /> Add</>}</button>}
            </div>
          ))}
        </div>
      ) : (
        <div className="tips">
          <Corner left={{ left: -60, width: 330 }} right={{ right: -40, width: 260 }} />
          <h3>For a sure match</h3>
          <ul><li>Take it in daylight, close enough to fill the frame</li><li>Show both sides of a leaf if you can</li><li>Flowers and fruit tell the most</li></ul>
          <div className="tips-row" aria-hidden>{['tomato', 'sunflower', 'monstera'].map((k) => <PlantArt key={k} kind={k} seed={k} />)}</div>
        </div>
      )}
        </div>
      )}
    </div>
  );
}
