import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplet, ArrowRight, Plus } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp, celebrate } from '../state.jsx';
import { Backdrop } from './Scene.jsx';
import { PlantArt, kindOf } from './PlantArt.jsx';
import { dueText, isToday, cx } from '../lib/util.js';

const TALL = { trail: 1.24, pearls: 1.24, spider: 1.24, tree: 1.22, citrus: 1.2, mango: 1.24, fig: 1.18, palm: 1.26, sunflower: 1.2, leafpot: 1.14, monstera: 1.12, prayer: 1.1, strawberry: 0.86, leafy: 0.86, rosette: 0.86, sprout: 0.84 };
const Cloud = ({ style, dark }) => <svg className="bed-cloud" style={style} viewBox="0 0 120 50" aria-hidden><path d="M14 50a14 14 0 0 1 0-28 20 20 0 0 1 36-12 17 17 0 0 1 30 6 17 17 0 0 1 26 34Z" fill={dark ? 'var(--cloud-dark)' : 'var(--cloud)'} /></svg>;

/** The garden itself: real weather in the sky, your plants in the soil. Tap one to see or water it. */
export function Bed({ plants, forecast, children, onCared, waiting = [], onPlant, planting }) {
  const { toast } = useApp();
  const [open, setOpen] = useState(null);
  const [watered, setWatered] = useState({});
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest('.bed-plant')) setOpen(null); };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  const now = forecast?.current;
  const hour = new Date().getHours();
  const day = now ? !!now.isDay : hour >= 6 && hour < 18;
  const icon = now?.icon || 'sun';
  const wet = ['rain', 'drizzle', 'storm'].includes(icon);
  const clouds = icon === 'sun' ? 0 : icon === 'cloud-sun' ? 2 : 6;
  const grey = clouds === 6; // cloud, fog, rain, snow or storm: no sun or moon to see
  const waterDue = (p) => !watered[p.id] && p.tasks?.find((t) => t.type === 'water' && isToday(t.next_due));

  const water = async (p, e) => {
    const t = waterDue(p);
    celebrate(e.currentTarget, 'water');
    setWatered((w) => ({ ...w, [p.id]: true }));
    setOpen(null);
    try { await api(`/tasks/${t.id}/complete`, { method: 'POST', body: {} }); toast(`${p.nickname} has had a drink`); onCared?.(); }
    catch (err) { setWatered((w) => ({ ...w, [p.id]: false })); toast(err.message, 'error'); }
  };

  return (
    <section className={cx('bed', day ? 'day' : 'night', grey && 'overcast', icon === 'cloud-sun' && 'half')} aria-label="Your garden right now">
      <div className="bed-sky" aria-hidden>
        {!day && icon === 'sun' && <svg className="bed-stars" width="100%" height="100%">{Array.from({ length: 26 }, (_, i) => <circle key={i} cx={`${(i * 37.7) % 100}%`} cy={`${(i * 23.3) % 58}%`} r={i % 4 ? 1.2 : 2.2} />)}</svg>}
        {!grey && <span className="bed-orb" />}
        {icon === 'cloud-sun' && <svg className="bed-cloud-over" viewBox="0 0 120 50"><path d="M14 50a14 14 0 0 1 0-28 20 20 0 0 1 36-12 17 17 0 0 1 30 6 17 17 0 0 1 26 34Z" fill="var(--cloud)" /></svg>}
        {Array.from({ length: clouds }, (_, i) => <Cloud key={i} dark={wet && i % 2 === 0} style={{ top: `${[8, 26, 2, 34, 15, 5][i]}%`, width: [150, 110, 190, 130, 210, 170][i], '--d': `${[70, 95, 120, 84, 108, 90][i]}s`, '--o': `${-[12, 60, 78, 33, 58, 66][i]}s` }} />)}
        {wet && <div className="bed-rain">{Array.from({ length: 34 }, (_, i) => <i key={i} style={{ left: `${(i * 29.3) % 100}%`, animationDelay: `${-((i * 0.37) % 1.1)}s` }} />)}</div>}
        <Backdrop day={day} still={wet || icon === 'snow'} />
      </div>
      <div className="bed-text">{children}</div>
      <div className="bed-row" style={{ '--fit': Math.max(0.74, Math.min(1, 7 / (plants?.length || 1))) }}>
        {plants?.map((p, i) => {
          const thirsty = waterDue(p);
          const next = p.tasks?.[0];
          const low = thirsty || ['sick', 'needs_attention'].includes(p.status);
          return (
            <div key={p.id} className={cx('bed-plant', open === p.id && 'open')} style={{ '--i': i, '--h': TALL[kindOf(p).kind] || 1 }}>
              <button onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id} aria-label={`${p.nickname}${thirsty ? ', needs water' : ''}`}>
                {thirsty && <span className="bed-thirst"><Droplet size={15} fill="currentColor" /></span>}
                <PlantArt plant={p} droop={!!low} />
                <span className="stake">{p.nickname}</span>
              </button>
              {open === p.id && (
                <div className="bed-pop">
                  <b>{p.nickname}</b>
                  <span className="small">{thirsty ? 'Thirsty today' : next ? `${next.label} ${dueText(next.next_due).toLowerCase()}` : 'Nothing to do'}</span>
                  {thirsty && <button className="btn sm water" onClick={(e) => water(p, e)}><Droplet /> Water it</button>}
                  <Link className="bold small" to={`/plants/${p.id}`}>Open {p.nickname} <ArrowRight size={14} /></Link>
                </div>
              )}
            </div>
          );
        })}
        {waiting.slice(0, 2).map((w, i) => (
          <div key={w.id} className={cx('bed-plant', 'bed-waiting', planting === w.id && 'busy')} style={{ '--i': plants.length + i, '--h': TALL[kindOf(w.result).kind] || 1 }}>
            <button onClick={() => onPlant(w)} disabled={!!planting} title="You identified this one. Tap to add it.">
              <span className="bed-thirst"><Plus size={17} strokeWidth={3} /></span>
              <PlantArt plant={{ ...w.result, id: w.id, nickname: w.result.common_name }} sway={false} />
              <span className="stake">Add {w.result.common_name}</span>
            </button>
          </div>
        ))}
        {plants && <Link to="/identify" className="bed-plant bed-add" style={{ '--i': plants.length, '--h': 0.6 }}><span className="bed-hole"><Plus size={20} /></span><span className="stake">{plants.length ? 'Add a plant' : 'Plant your first'}</span></Link>}
      </div>
      <div className="ledge" aria-hidden />
    </section>
  );
}
