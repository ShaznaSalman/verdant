import { useState } from 'react';
import { api, uploadPhotos } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Sheet, PhotoPicker, Spinner } from './ui.jsx';
import { cx } from '../lib/util.js';

export const UNITS = [['g', 'grams'], ['kg', 'kg'], ['items', 'pieces'], ['bunches', 'bunches']];

/** "1.2 kg, 6 picked, 2 bunches" from { grams, items, bunches, harvests }. */
export function fmtHarvest(h) {
  if (!h) return '';
  const parts = [
    h.grams ? (h.grams >= 1000 ? `${(h.grams / 1000).toFixed(h.grams >= 10000 ? 0 : 1)} kg` : `${Math.round(h.grams)} g`) : null,
    h.items ? `${h.items} picked` : null,
    h.bunches ? `${h.bunches} bunch${h.bunches === 1 ? '' : 'es'}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : `${h.harvests} harvest${h.harvests === 1 ? '' : 's'}`;
}

export const fmtAmount = (d) => (d?.amount ? `${d.amount} ${d.unit === 'items' ? (d.amount === 1 ? 'piece' : 'pieces') : d.unit === 'bunches' ? (d.amount === 1 ? 'bunch' : 'bunches') : d.unit}` : '');

/** Log a harvest with an optional amount, photo and note. With `task`, it also ticks off that reminder. */
export function HarvestSheet({ plant, task, onClose, onDone }) {
  const { toast, bump } = useApp();
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState(['herb'].includes(plant.category) ? 'bunches' : ['fruit', 'vegetable'].includes(plant.category) ? 'g' : 'items');
  const [note, setNote] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const photo = files.length ? (await uploadPhotos(files))[0] : null;
      const body = { amount: amount ? Number(amount) : null, unit, note: note || null, photo };
      if (task) await api(`/tasks/${task.id}/complete`, { method: 'POST', body });
      else await api(`/plants/${plant.id}/logs`, { method: 'POST', body: { type: 'harvest', ...body } });
      toast(`Harvest logged${amount ? `: ${fmtAmount({ amount: Number(amount), unit })}` : ''}`);
      bump();
      onDone?.();
      onClose();
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  return (
    <Sheet title={`Harvest: ${plant.nickname}`} onClose={onClose}>
      <div className="stack-lg">
        <div className="field">
          <span>How much did you pick? <small>(optional)</small></span>
          <div className="row" style={{ gap: 8 }}>
            <input className="input" type="number" inputMode="decimal" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 350" style={{ maxWidth: 140 }} aria-label="Amount" />
            <div className="chips" style={{ flexWrap: 'wrap' }}>
              {UNITS.map(([u, l]) => <button type="button" key={u} className={cx('chip', unit === u && 'on')} onClick={() => setUnit(u)}>{l}</button>)}
            </div>
          </div>
          <small className="muted">Weighing gives the best totals, but counting pieces or bunches works too.</small>
        </div>
        <label className="field"><span>Note <small>(optional)</small></span><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. first ripe ones, very sweet" /></label>
        <PhotoPicker files={files} setFiles={setFiles} max={1} hint="Optional: a photo of your harvest for the journal." />
        <button className="btn lg block" onClick={save} disabled={busy}>{busy ? <Spinner /> : 'Log harvest'}</button>
      </div>
    </Sheet>
  );
}
