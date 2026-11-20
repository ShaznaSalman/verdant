import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, ScanSearch, Plus, X } from 'lucide-react';
import { api, photoUrl } from '../lib/api.js';
import { Clump } from '../components/Scene.jsx';
import { PlantArt, CatMark, mix } from '../components/PlantArt.jsx';
import { useApp } from '../state.jsx';
import { useWaiting } from '../lib/waiting.js';
import { Empty, StatusDot, Spinner } from '../components/ui.jsx';
import AddPlantSheet from '../components/AddPlantSheet.jsx';
import { CATEGORY_META, CATEGORIES, dueText, isOverdue, cx } from '../lib/util.js';

const WALL = { vegetable: '#f5bd92', fruit: '#f2a596', herb: '#e6dc86', flower: '#f7d177', houseplant: '#9accbd', succulent: '#f6cfc4', tree: '#8dbbaa', grass: '#d5dc97', other: '#aed0d8' };

export function PlantCard({ plant, i = 0 }) {
  const next = plant.tasks?.[0];
  return (
    <Link to={`/plants/${plant.id}`} className={`packet cat-${plant.category}`} style={{ animationDelay: `${Math.min(i, 12) * 35}ms`, '--i': i }}>
      <span className="pk-art">
        {plant.photo ? <img src={photoUrl(plant.photo)} alt="" loading="lazy" /> : <><Clump f={mix(WALL[plant.category] || WALL.other, '#0f5560', 0.22)} kind={['broad', 'fern', 'blade'][i % 3]} /><PlantArt plant={plant} droop={['sick', 'needs_attention'].includes(plant.status)} /></>}
      </span>
      <span className="pk-label">
        <span className="pk-name">{plant.nickname}</span>
        <span className="pk-sci">{plant.common_name && plant.common_name !== plant.nickname ? plant.common_name : plant.scientific_name || CATEGORY_META[plant.category]?.one}</span>
        <span className="pk-facts">
          {next && <span className={cx(isOverdue(next.next_due) && 'late')}>{next.label}: {dueText(next.next_due).toLowerCase()}</span>}
          <StatusDot status={plant.status} />
        </span>
      </span>
    </Link>
  );
}

/** Identified from a photo, one tap away from being in the garden. */
function WaitingCard({ item, busy, onAdd, onDismiss }) {
  const r = item.result;
  return (
    <div className="packet waiting">
      <span className="pk-art"><img src={photoUrl(item.photos[0])} alt="" /><span className="pk-flag">Not added yet</span><button className="icon-btn pk-x" onClick={onDismiss} aria-label={`Hide ${r.common_name}`} title="Not mine, hide it"><X size={17} /></button></span>
      <span className="pk-label">
        <span className="pk-name">{r.common_name}</span>
        <span className="pk-sci">{r.scientific_name}</span>
        <button className="btn sm block" style={{ marginTop: 10 }} onClick={onAdd} disabled={busy}>{busy ? <Spinner /> : <><Plus /> Add to garden</>}</button>
      </span>
    </div>
  );
}

export default function Plants() {
  const { garden, version } = useApp();
  const [plants, setPlants] = useState(null);
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const cat = params.get('c') || 'all';
  useEffect(() => {
    if (!garden) return;
    api(`/gardens/${garden.id}/plants`).then((d) => setPlants(d.plants)).catch(() => setPlants([]));
  }, [garden?.id, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const { waiting, add, adding: planting, dismiss } = useWaiting(garden, plants);

  const counts = useMemo(() => {
    const c = {};
    for (const p of plants || []) c[p.category] = (c[p.category] || 0) + 1;
    return c;
  }, [plants]);
  const shown = (plants || []).filter((p) => (cat === 'all' || p.category === cat) && (!q || `${p.nickname} ${p.common_name} ${p.scientific_name} ${p.spot}`.toLowerCase().includes(q.toLowerCase())));
  const ghosts = waiting.filter((w) => (cat === 'all' || w.result.category === cat) && (!q || `${w.result.common_name} ${w.result.scientific_name}`.toLowerCase().includes(q.toLowerCase())));
  const needs = (plants || []).filter((p) => ['needs_attention', 'sick'].includes(p.status)).length;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>My plants</h1>
          <p className="sub">{plants ? `${plants.length} plant${plants.length === 1 ? '' : 's'} in ${garden?.name}` : 'Loading…'}{needs ? ` · ${needs} need${needs === 1 ? 's' : ''} attention` : ''}</p>
        </div>
        <div className="row">
          <button className="btn ghost" onClick={() => setAdding(true)}><Plus /> Add</button>
          <Link to="/identify" className="btn"><ScanSearch /> Identify</Link>
        </div>
      </div>

      <div style={{ position: 'relative' }}>
        <Search size={18} style={{ position: 'absolute', left: 14, top: 14, color: 'var(--muted)' }} />
        <input className="input" style={{ paddingLeft: 42 }} placeholder="Search by name, species or spot" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="chips" role="tablist" aria-label="Categories">
        <button className={cx('chip', cat === 'all' && 'on')} onClick={() => setParams({})}>All <span className="count">{plants?.length || 0}</span></button>
        {CATEGORIES.filter((c) => counts[c] || ['vegetable', 'fruit', 'herb', 'flower', 'houseplant'].includes(c)).map((c) => (
          <button key={c} className={cx('chip', cat === c && 'on')} onClick={() => setParams({ c })}>
            <CatMark c={c} /> {CATEGORY_META[c].label} <span className="count">{counts[c] || 0}</span>
          </button>
        ))}
      </div>

      {plants === null ? (
        <div className="plant-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ aspectRatio: '3/4' }} />)}</div>
      ) : shown.length || ghosts.length ? (
        <div className="plant-grid">{ghosts.map((w) => <WaitingCard key={w.id} item={w} busy={planting === w.id} onAdd={() => add(w)} onDismiss={() => dismiss(w)} />)}{shown.map((p, i) => <PlantCard key={p.id} plant={p} i={i} />)}</div>
      ) : (
        <div className="card">
          <Empty art={<PlantArt plant={{ category: cat === 'all' ? 'houseplant' : cat }} />} title={plants.length ? 'Nothing here yet' : 'Your garden is waiting'}
            action={<Link to="/identify" className="btn"><ScanSearch /> Identify a plant</Link>}>
            {plants.length ? `No ${cat === 'all' ? 'plants match' : CATEGORY_META[cat].label.toLowerCase() + ' yet'}. Add one with a photo or by name.` : 'Take a photo of any plant and Verdant will name it, tell you about it and set up reminders.'}
          </Empty>
        </div>
      )}
      {adding && <AddPlantSheet onClose={() => setAdding(false)} />}
    </div>
  );
}
