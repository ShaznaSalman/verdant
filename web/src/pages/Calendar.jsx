import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, Plus } from 'lucide-react';
import { PlantArt, CatMark } from '../components/PlantArt.jsx';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Empty, Sheet, Spinner } from '../components/ui.jsx';
import { ColumnChart } from '../components/Charts.jsx';
import { cx } from '../lib/util.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CATS = [['all', 'All'], ['vegetable', 'Vegetables'], ['herb', 'Herbs'], ['fruit', 'Fruit'], ['flower', 'Flowers']];
const list = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

function cellText(c, m) {
  const parts = [];
  if (c.months[m].sow) parts.push(c.months[m].sow === 'good' ? `${c.how === 'seed' ? 'sow' : 'plant'} (best)` : `${c.how === 'seed' ? 'sow' : 'plant'} (possible)`);
  if (c.months[m].indoors) parts.push('start in trays');
  if (c.months[m].harvest) parts.push('harvest');
  return `${c.name}, ${FULL[m]}: ${parts.join(', ') || 'nothing'}`;
}

/** Month ranges like "Mar–May, Nov–Jan" from a true/false-per-month list (runs may wrap past December). */
function ranges(flags) {
  if (flags.every(Boolean)) return 'all year';
  if (!flags.some(Boolean)) return 'none';
  const start = flags.findIndex((f) => !f);
  const runs = [];
  let run = null;
  for (let k = 1; k <= 12; k++) {
    const i = (start + k) % 12;
    if (flags[i]) { if (run) run.end = i; else run = { start: i, end: i }; }
    else if (run) { runs.push(run); run = null; }
  }
  if (run) runs.push(run);
  return runs.sort((a, b) => a.start - b.start).map((r) => (r.start === r.end ? MONTHS[r.start] : `${MONTHS[r.start]}–${MONTHS[r.end]}`)).join(', ');
}

function CropSheet({ crop, month, onClose }) {
  const { garden, toast, bump } = useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const sowM = crop.months.map((m) => !!m.sow);
  const add = async () => {
    setBusy(true);
    try {
      const name = crop.name.split(/,| & | \(/)[0].trim();
      const { plant } = await api(`/gardens/${garden.id}/plants`, { method: 'POST', body: { nickname: name, common_name: name, category: crop.category, autoProfile: true, notes: `Planted ${FULL[month]} (sowing calendar)` } });
      toast(`${plant.nickname} added, reminders are set`); bump(); navigate(`/plants/${plant.id}`);
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  return (
    <Sheet title={crop.name} onClose={onClose}>
      <div className="stack-lg">
        {crop.suitable ? (
          <div className="stack small">
            <div><b>{crop.howLabel}:</b> {ranges(sowM)}{crop.months.some((m) => m.sow === 'good') && !crop.allYear ? <span className="muted"> (best: {ranges(crop.months.map((m) => m.sow === 'good'))})</span> : null}</div>
            {crop.months.some((m) => m.indoors) && <div><b>Start seeds in trays:</b> {ranges(crop.months.map((m) => m.indoors))}{crop.weeks ? `, about ${crop.weeks} weeks before planting out` : ''}</div>}
            {crop.months.some((m) => m.harvest) && <div><b>Harvest:</b> {ranges(crop.months.map((m) => m.harvest))}{crop.days ? `, about ${crop.days} days after ${crop.how === 'transplant' ? 'planting out' : 'sowing'}` : ''}</div>}
            {crop.months.some((m, i) => m.wet && m.sow) && <div className="muted">Very wet months ({ranges(crop.months.map((m) => m.wet))}) can rot seeds and seedlings: sow under cover or on raised rows then.</div>}
          </div>
        ) : <p className="small">{crop.note}</p>}
        {crop.suitable && crop.note && <div className="banner"><span className="small">{crop.note}</span></div>}
        {crop.tip && <div className="banner"><span className="small">{crop.tip}</span></div>}
        {crop.suitable && (['seed', 'transplant'].includes(crop.how) && crop.guide ? (
          <Link to={`/seeds?tab=guide&plant=${crop.guide}`} className="btn lg block"><Sprout /> How to sow it</Link>
        ) : (
          <button className="btn lg block" onClick={add} disabled={busy}>{busy ? <Spinner /> : <><Plus /> I’ve planted it: add to my garden</>}</button>
        ))}
      </div>
    </Sheet>
  );
}

