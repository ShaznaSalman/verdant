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

