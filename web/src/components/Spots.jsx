// Choosing, editing and showing saved spots.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sun, CloudSun, Cloud, Trees, Trash2, Check } from 'lucide-react';
import { api, photoUrl } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { useSpots, VERDICT } from '../lib/spots.js';
import { Sheet, Spinner } from './ui.jsx';
import { PlantArt } from './PlantArt.jsx';
import { PlaceArt, SPOT_KINDS, hasFish } from './Places.jsx';
import { FishPicker, pondOf } from './Pond.jsx';
import { LIGHT_LABEL, cx } from '../lib/util.js';

export const LIGHT_ICON = { full_sun: Sun, partial_sun: CloudSun, partial_shade: Cloud, full_shade: Trees };

/** A spot box with the saved spots underneath, one tap each. A new name is saved as a new spot. */
export function SpotField({ value, onChange, placeholder = 'e.g. Front bed, kitchen window' }) {
  const { spots } = useSpots();
  return (
    <div className="field"><span>Spot <small>(optional)</small></span>
      {spots?.length > 0 && <div className="chips" style={{ flexWrap: 'wrap' }}>{spots.map((s) => <button type="button" key={s.id} className={cx('chip', value.toLowerCase() === s.name.toLowerCase() && 'on')} onClick={() => onChange(value === s.name ? '' : s.name)}>{s.name}</button>)}</div>}
      <input className="input" aria-label="Spot" value={value} onChange={(e) => onChange(e.target.value)} placeholder={spots?.length ? 'Or type a new one' : placeholder} maxLength={60} />
    </div>
  );
}

/** Big picture choices, used wherever one of a few things is picked. */
export function PickCards({ options, value, onPick }) {
  return (
    <div className="picks">
      {options.map((o) => (
        <button key={o.id} type="button" className={cx('pick', value === o.id && 'on')} aria-pressed={value === o.id} onClick={() => onPick(o.id)}>
          <span className="pick-pic">{o.art}</span><b>{o.label}</b>{o.hint && <small>{o.hint}</small>}
          {value === o.id && <span className="theme-tick"><Check strokeWidth={3} /></span>}
        </button>
      ))}
    </div>
  );
}

export function SpotSheet({ spot, fresh, plants = [], onClose, onSaved }) {
  const { garden, toast, bump } = useApp();
  const [f, setF] = useState({ name: spot?.name || '', kind: spot?.kind || 'bed', light: spot?.light || null, size: spot?.size || 1, data: spot?.data || null });
  const [busy, setBusy] = useState(false);
  const here = spot ? plants.filter((p) => p.spot === spot.name) : [];
  const done = (msg) => { toast(msg); bump(); onSaved?.(); onClose(); };
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api(spot ? `/spots/${spot.id}` : `/gardens/${garden.id}/spots`, { method: spot ? 'PATCH' : 'POST', body: f }); done(spot ? 'Spot saved' : `${f.name} is on your map`); }
    catch (err) { toast(err.message, 'error'); setBusy(false); }
  };
  const remove = async () => {
    if (!confirm(`Remove ${spot.name} from the map?${here.length ? ' Its plants stay in your garden.' : ''}`)) return;
    try { await api(`/spots/${spot.id}`, { method: 'DELETE' }); done(`${spot.name} removed`); } catch (err) { toast(err.message, 'error'); }
  };
  return (
    <Sheet title={fresh ? 'Name your new spot' : spot ? spot.name : 'Add a spot'} onClose={onClose} wide>
      <form className="stack-lg" onSubmit={save}>
        {spot?.photo && (
          <div className="spot-check-note"><img src={photoUrl(spot.photo)} alt="" /><div>{spot.verdict && <b style={{ '--c': VERDICT[spot.verdict]?.[1] }}>{VERDICT[spot.verdict]?.[0]}{spot.score != null && ` · ${spot.score}/100`}</b>}<p className="small">{spot.summary}</p>{spot.check_id && <Link className="bold small" to={`/spot?check=${spot.check_id}`}>See the full check</Link>}</div></div>
        )}
        <label className="field"><span>Name</span><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Back bed, balcony, kitchen window" required maxLength={60} autoFocus={!spot || fresh} onFocus={(e) => fresh && e.target.select()} /></label>
        <div className="field"><span>What kind of place?</span><PickCards value={f.kind} onPick={(kind) => setF({ ...f, kind })} options={Object.entries(SPOT_KINDS).map(([id, k]) => ({ id, label: k.label, art: <PlaceArt kind={id} /> }))} /></div>
        {hasFish(f.kind) && <FishPicker fish={pondOf(f.data).fish} onChange={(fish) => setF({ ...f, data: { fish } })} />}
        <div className="field"><span>How much sun?</span>
          <div className="chips" style={{ flexWrap: 'wrap' }}>{Object.entries(LIGHT_ICON).map(([id, I]) => <button type="button" key={id} className={cx('chip', f.light === id && 'on')} onClick={() => setF({ ...f, light: f.light === id ? null : id })}><I size={17} /> {LIGHT_LABEL[id]}</button>)}</div>
        </div>
        <div className="field"><span>How big on the map?</span>
          <div className="segmented">{[['Small', 0.8], ['Medium', 1], ['Large', 1.3], ['Huge', 1.6]].map(([l, v]) => <button type="button" key={v} className={cx(f.size === v && 'on')} aria-pressed={f.size === v} onClick={() => setF({ ...f, size: v })}>{l}</button>)}</div>
        </div>
        {here.length > 0 && <div className="field"><span>Growing here</span><div className="here">{here.map((p) => <Link key={p.id} to={`/plants/${p.id}`}><PlantArt plant={p} sway={false} /><span>{p.nickname}</span></Link>)}</div></div>}
        <div className="row"><button className="btn lg spacer" disabled={busy}>{busy ? <Spinner /> : spot ? 'Save' : 'Put it on the map'}</button>{spot && <button type="button" className="btn ghost lg" onClick={remove}><Trash2 /> Remove</button>}</div>
      </form>
    </Sheet>
  );
}
