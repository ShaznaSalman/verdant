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

