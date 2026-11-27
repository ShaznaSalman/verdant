import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, CloudRain } from 'lucide-react';
import { api, photoUrl } from '../lib/api.js';
import { useApp, celebrate } from '../state.jsx';
import { TaskIcon } from './ui.jsx';
import { PlantArt } from './PlantArt.jsx';
import { HarvestSheet } from './Harvest.jsx';
import { dueText, isOverdue, cx } from '../lib/util.js';

export function TaskItem({ task, onDone, showPlant = true }) {
  const { toast } = useApp();
  const [state, setState] = useState('idle');
  const [snoozing, setSnoozing] = useState(false);
  const [harvesting, setHarvesting] = useState(false);
  const complete = async (e) => {
    // Harvests ask how much was picked; the sheet ticks off the task.
    if (task.type === 'harvest') { setHarvesting(true); return; }
    const btn = e.currentTarget;
    setState('checked');
    celebrate(btn, task.type);
    try {
      const { task: next } = await api(`/tasks/${task.id}/complete`, { method: 'POST', body: {} });
      setTimeout(() => { setState('gone'); setTimeout(() => onDone?.(task, next), 380); }, 450);
    } catch (err) { setState('idle'); toast(err.message, 'error'); }
  };
  const snooze = async (days) => {
    setSnoozing(false);
    try {
      const { task: next } = await api(`/tasks/${task.id}/snooze`, { method: 'POST', body: { days } });
      setState('gone');
      setTimeout(() => onDone?.(task, next), 380);
      toast(`Moved to ${days === 1 ? 'tomorrow' : `${days} days from now`}`);
    } catch (err) { toast(err.message, 'error'); }
  };
  const late = isOverdue(task.next_due) && Date.now() - new Date(task.next_due) > 86400000;
  return (
    <div className={cx('task', state === 'gone' && 'done', late && 'overdue')}>
      {showPlant && (
        <Link to={`/plants/${task.plant_id}`} className="thumb" aria-label={task.nickname}>
          {task.photo ? <img className="thumb" src={photoUrl(task.photo)} alt="" /> : <PlantArt plant={task} sway={false} />}
        </Link>
      )}
      <div className="t-body">
        <div className="t-title"><TaskIcon type={task.type} /> {task.label}{showPlant && <> {task.nickname}</>}</div>
        <div className="t-meta when">{dueText(task.next_due)}{task.last_by ? ` · last by ${task.last_by}` : ''}</div>
        {task.adjusted_note && <div className="t-meta adjusted"><CloudRain size={12} style={{ verticalAlign: -1 }} /> {task.adjusted_note}</div>}
      </div>
      <div style={{ position: 'relative' }}>
        <button className="icon-btn" style={{ border: 0, background: 'transparent' }} onClick={() => setSnoozing((s) => !s)} aria-label="Snooze"><Clock /></button>
        {snoozing && (
          <div className="card" style={{ position: 'absolute', right: 0, top: 42, zIndex: 20, padding: 6, boxShadow: 'var(--shadow)', minWidth: 150 }}>
            {[1, 2, 3, 7].map((d) => <button key={d} className="btn ghost sm block" style={{ border: 0, justifyContent: 'flex-start' }} onClick={() => snooze(d)}>{d === 1 ? 'Tomorrow' : `In ${d} days`}</button>)}
          </div>
        )}
      </div>
      {harvesting && (
        <HarvestSheet plant={{ id: task.plant_id, nickname: task.nickname, category: task.category }} task={task}
          onClose={() => setHarvesting(false)}
          onDone={() => { setState('gone'); setTimeout(() => onDone?.(task, null), 380); }} />
      )}
      <button className={cx('check', state !== 'idle' && 'on')} onClick={complete} disabled={state !== 'idle'} aria-label={`Mark ${task.label} ${task.nickname || ''} done`}><Check /></button>
    </div>
  );
}
