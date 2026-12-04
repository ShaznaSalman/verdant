import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Minus, Check, Search, MapPin, Undo2, Trash2, Pencil, Sprout } from 'lucide-react';
import { PlantArt, CatMark } from '../components/PlantArt.jsx';
import { SeedTray } from '../components/SeedTray.jsx';
import { SpotField } from '../components/Spots.jsx';
import { Empty, Sheet, Spinner } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { CATEGORIES, CATEGORY_META, cx } from '../lib/util.js';
import { loadGuide, matchGuide, STEP, stepWhen, niceDate, depth, keeps } from '../lib/seeds.js';

const LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TABS = [['box', 'My seeds'], ['seedlings', 'Seedlings'], ['guide', 'Seed guide']];
const WAY = { tray: 'In trays, then plant out', direct: 'Straight into the ground', either: 'Ground or trays' };
/** Local names (karawila, nelum) are drawn as the plant they mean. */
const drawn = (s, g) => ({ name: g ? g.name : s.name, category: s.category });
const short = (name) => name.replace(/ \(.*/, '');

/** Twelve small boxes: which months are good for sowing here. */
function MonthStrip({ months, now }) {
  return (
    <div>
      <div className="seed-months" role="img" aria-label={`Good months to sow: ${months.map((m, i) => m && FULL[i]).filter(Boolean).join(', ') || 'none here'}`}>
        {months.map((m, i) => <span key={i} className={cx(m, i === now && 'now')}>{LETTERS[i]}</span>)}
      </div>
      <p className="tiny muted" style={{ marginTop: 6 }}>{months.some(Boolean) ? <>Filled: best time. Pale: possible.{months.includes('trays') && ' Striped: start in trays.'}</> : 'The weather where you are doesn’t suit it outdoors.'}</p>
    </div>
  );
}

function Facts({ g, details }) {
  const rows = [
    [g?.depth != null || details?.depth != null, 'Sow', depth(details?.depth ?? g?.depth)],
    [g?.space || details?.space, 'Space', `${details?.space ?? g?.space} cm apart`],
    [g?.days || details?.sprout, 'Sprouts in', details?.sprout ? `about ${details.sprout} days` : g?.days && `${g.days[0]}–${g.days[1]} days`],
    [g?.warm, 'Warmth', g?.warm && `${g.warm[0]}–${g.warm[1]}°C`],
    [g?.way && g.way !== 'other', 'Where', WAY[g?.way]],
    [g?.years != null, 'Seeds keep', g && keeps(g)],
  ].filter(([ok]) => ok);
  return <dl className="seed-facts">{rows.map(([, k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

function Guide({ g, details, months, now }) {
  const first = g && [g.nick && 'nick or file the hard coat', g.soak && `soak for ${g.soak >= 48 ? `${g.soak / 24} days` : `${g.soak} hours`}`, g.cold && 'chill in the fridge for 2–3 weeks'].filter(Boolean).join(', then ');
  return (
    <div className="stack">
      <Facts g={g} details={details} />
      {first && <p><b>Before sowing:</b> {first}.</p>}
      {g?.light && <p><b>Needs light to sprout,</b> so don’t bury it.</p>}
      {g?.tip && <div className="banner"><span className="small">{g.tip}</span></div>}
      {months && <div><h3 style={{ marginBottom: 8 }}>When to sow here</h3><MonthStrip months={months} now={now} /></div>}
      {g?.save && <div><h3 style={{ marginBottom: 4 }}>Saving your own seeds</h3><p className="small">{g.save}</p></div>}
    </div>
  );
}

function Stepper({ value, set, label }) {
  return (
    <div className="fish-count seed-count">
      <button type="button" onClick={() => set(Math.max(1, value - 1))} disabled={value <= 1} aria-label="Fewer"><Minus /></button>
      <input type="number" inputMode="numeric" min="1" max="10000" value={value} aria-label={label} onChange={(e) => set(Math.min(10000, Math.max(1, Math.round(Number(e.target.value)) || 1)))} />
      <button type="button" onClick={() => set(Math.min(10000, value + 1))} aria-label="More"><Plus /></button>
    </div>
  );
}

/** Add or edit a packet. Any plant works: ones the guide doesn't know take the details from the packet. */
function SeedForm({ seed, guide, start, onClose, onSaved }) {
  const { garden, toast } = useApp();
  const [f, setF] = useState(() => ({ name: seed?.name || start || '', variety: seed?.variety || '', count: seed?.count ?? '', expires: seed?.expires || '', notes: seed?.notes || '', category: seed?.category || '', depth: seed?.details?.depth ?? '', space: seed?.details?.space ?? '', sprout: seed?.details?.sprout ?? '' }));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const match = matchGuide(guide, f.name), own = f.name.trim().length > 1 && !match;
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const body = { name: f.name, variety: f.variety, count: f.count, expires: f.expires, notes: f.notes, guide: match?.id ?? null, details: own ? { depth: f.depth, space: f.space, sprout: f.sprout } : null, category: own ? f.category || 'other' : match?.category };
      const { seed: saved } = await api(seed ? `/seeds/${seed.id}` : `/gardens/${garden.id}/seeds`, { method: seed ? 'PATCH' : 'POST', body });
      toast(seed ? 'Saved' : `${saved.name} is in your seed box`); onSaved(saved); onClose();
    } catch (err) { toast(err.message, 'error'); setBusy(false); }
  };
  return (
    <Sheet title={seed ? 'Edit packet' : 'Add seeds'} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <label className="field"><span>What are they?</span><input className="input" required maxLength={60} value={f.name} onChange={set('name')} list="seed-names" placeholder="e.g. Tomato, Cosmos, Karawila" autoFocus={!seed} /></label>
        <datalist id="seed-names">{guide.filter((g) => g.way !== 'other').map((g) => <option key={g.id} value={short(g.name)} />)}</datalist>
        {match && match.way !== 'other' && <p className="small"><Check size={16} style={{ verticalAlign: -3 }} /> In the guide, so I’ll fill in how to sow {short(match.name).toLowerCase()}.</p>}
        {match?.way === 'other' && <div className="banner"><span className="small"><b>{short(match.name)}</b> is easier another way. {match.alt}</span></div>}
        {own && (
          <fieldset className="seed-own stack">
            <p className="small">This one isn’t in the guide yet. Copy what the packet says, or leave it blank.</p>
            <div className="seed-three">
              <label className="field"><span>Depth (cm)</span><input className="input" type="number" min="0" max="50" step="0.5" value={f.depth} onChange={set('depth')} /></label>
              <label className="field"><span>Apart (cm)</span><input className="input" type="number" min="1" max="2000" value={f.space} onChange={set('space')} /></label>
              <label className="field"><span>Sprouts in (days)</span><input className="input" type="number" min="1" max="365" value={f.sprout} onChange={set('sprout')} /></label>
            </div>
            <div className="field"><span>Kind</span><div className="chips" style={{ flexWrap: 'wrap' }}>{CATEGORIES.map((c) => <button type="button" key={c} className={cx('chip', f.category === c && 'on')} aria-pressed={f.category === c} onClick={() => setF({ ...f, category: c })}><CatMark c={c} /> {CATEGORY_META[c].one}</button>)}</div></div>
          </fieldset>
        )}
        <label className="field"><span>Variety <small>(optional)</small></span><input className="input" maxLength={60} value={f.variety} onChange={set('variety')} placeholder="e.g. Cherry, Thilina" /></label>
        <div className="seed-two">
          <label className="field"><span>How many <small>(a guess is fine)</small></span><input className="input" type="number" inputMode="numeric" min="0" max="100000" value={f.count} onChange={set('count')} /></label>
          <label className="field"><span>Use by <small>(optional)</small></span><input className="input" type="date" value={f.expires} onChange={set('expires')} /></label>
        </div>
        <label className="field"><span>Notes <small>(optional)</small></span><input className="input" maxLength={500} value={f.notes} onChange={set('notes')} placeholder="e.g. from Amma’s garden" /></label>
        <button className="btn lg block" disabled={busy}>{busy ? <Spinner /> : seed ? 'Save' : 'Put them in my seed box'}</button>
      </form>
    </Sheet>
  );
}

function SowForm({ seed, g, name, today, onClose, onDone }) {
  const { garden, toast } = useApp();
  const left = seed?.count || null;
  const [count, setCount] = useState(left ? Math.min(6, left) : 6);
  const [place, setPlace] = useState(g?.way === 'direct' ? 'ground' : 'tray');
  const [day, setDay] = useState(today);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const { sowing } = await api(`/gardens/${garden.id}/sowings`, { method: 'POST', body: { seed_id: seed?.id, guide: g?.id, name, count, place, sown_on: day } });
      toast(sowing.step.id === 'late' ? `${sowing.name} added` : `${sowing.name} sown. Look for sprouts from ${niceDate(sowing.step.due)}`); onDone();
    } catch (err) { toast(err.message, 'error'); setBusy(false); }
  };
  return (
    <Sheet title={`Sow ${name.toLowerCase()}`} onClose={onClose}>
      <form className="stack-lg" onSubmit={save}>
        <div className="field"><span>How many seeds?{left ? <small> ({left} left)</small> : null}</span><Stepper value={count} set={setCount} label="How many seeds" /></div>
        <div className="field"><span>Where?</span>
          <div className="picks">
            {[['tray', 'Tray or small pots', 'Move them out later'], ['ground', 'Where they’ll grow', 'A bed or big pot']].map(([k, l, s]) => (
              <button type="button" key={k} className={cx('pick', place === k && 'on')} aria-pressed={place === k} onClick={() => setPlace(k)}><span className="seed-pick-art"><SeedTray stage={2} ground={k === 'ground'} /></span><b>{l}</b><small>{s}</small></button>
            ))}
          </div>
          {g?.way === 'direct' && place === 'tray' && <small>{short(g.name)} doesn’t like being moved, so use paper pots you can plant whole.</small>}
        </div>
        <label className="field"><span>When?</span><input className="input" type="date" required max={today} value={day} onChange={(e) => setDay(e.target.value)} /></label>
        <button className="btn lg block" disabled={busy}>{busy ? <Spinner /> : <><Sprout /> I sowed these</>}</button>
      </form>
    </Sheet>
  );
}

function PlantOut({ sowing, g, onClose, onDone }) {
  const { garden, toast, bump } = useApp();
  const [f, setF] = useState({ name: sowing.name, spot: '' });
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const { plant } = await api(`/gardens/${garden.id}/plants`, { method: 'POST', body: { nickname: f.name, common_name: g && matchGuide([g], sowing.name)?.id !== g.id ? sowing.name : g && !sowing.name.toLowerCase().includes(short(g.name).toLowerCase()) ? short(g.name) : sowing.name, category: sowing.category, autoProfile: true, spot: f.spot, planted_on: sowing.sown_on, notes: `Grown from seed, sown ${niceDate(sowing.sown_on)}` } });
      await api(`/sowings/${sowing.id}`, { method: 'PATCH', body: { step: 'planted', plant_id: plant.id } });
      toast(`${plant.nickname} joined your garden`); bump(); onDone();
    } catch (err) { toast(err.message, 'error'); setBusy(false); }
  };
  return (
    <Sheet title="Plant them in the garden" onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <p>They’ll become a plant of their own, with a care plan and a place on your map.</p>
        <label className="field"><span>What will you call it?</span><input className="input" required maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <SpotField value={f.spot} onChange={(spot) => setF({ ...f, spot })} />
        <button className="btn lg block" disabled={busy}>{busy ? <Spinner /> : <><Check /> Plant them</>}</button>
      </form>
    </Sheet>
  );
}

function SeedlingCard({ s, g, today, act, onPlant, onRemove }) {
  const st = STEP[s.step.id], due = s.step.due <= today;
  const stage = s.done.hardened ? 4 : s.done.thinned ? 3 : s.done.sprouted ? 2 : 1;
  const age = Math.round((Date.parse(today) - Date.parse(s.sown_on)) / 86400000);
  return (
    <article className={cx('card seedling', due && 'due')}>
      <div className="seedling-art"><SeedTray stage={stage} ground={s.place === 'ground'} /></div>
      <div className="seedling-body">
        <h3>{s.name}</h3>
        <p className="small muted">{age === 0 ? 'Sown today' : `Day ${age}`}{s.count ? `, ${s.count} seed${s.count === 1 ? '' : 's'}` : ''}, {s.place === 'ground' ? 'in the ground' : 'in a tray'}</p>
        <ol className="seed-track" aria-label={`Step ${stage} of ${s.place === 'ground' ? 3 : 4}`}>{(s.place === 'ground' ? [1, 2, 3] : [1, 2, 3, 4]).map((n) => <li key={n} className={cx(stage >= n && 'on')} />)}</ol>
        <p><b>{st.title}</b> <span className="muted">{stepWhen(s.step, today)}</span></p>
        <p className="small">{s.step.id === 'late' && g?.warm ? `They usually take ${s.step.from}–${s.step.to} days. Check that they’re damp and at ${g.warm[0]}–${g.warm[1]}°C, then give them a few more days or sow again.` : st.how}</p>
        <div className="row wrap seedling-acts">
          {s.step.id === 'plant' ? <button className="btn sm" onClick={onPlant}><MapPin /> Plant in my garden</button> : <button className="btn sm" onClick={() => act(s, st.step)}><Check /> {st.done}</button>}
          {s.step.id === 'late' && <button className="btn sm ghost" onClick={() => act(s, 'failed')}>Nothing came up</button>}
          {stage > 1 && <button className="icon-btn" onClick={() => act(s, 'undo')} title="Undo the last step" aria-label="Undo the last step"><Undo2 /></button>}
          <button className="icon-btn" onClick={onRemove} title="Remove" aria-label={`Remove ${s.name}`}><Trash2 /></button>
        </div>
      </div>
    </article>
  );
}

export default function Seeds() {
  const { garden, toast, version } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'box';
  const [guide, setGuide] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null); // { kind: 'pack'|'guide'|'add'|'edit'|'sow'|'out', … }
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [nowOnly, setNowOnly] = useState(false);
  const load = useCallback(() => {
    if (garden) api(`/gardens/${garden.id}/seeds`).then((d) => { setData(d); setError(null); }).catch((e) => setError(e.message));
  }, [garden?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setData(null); }, [garden?.id]);
  useEffect(load, [load, version]);
  useEffect(() => { loadGuide().then(setGuide).catch((e) => setError(e.message)); }, []);
  const byId = useMemo(() => Object.fromEntries((guide || []).map((g) => [g.id, g])), [guide]);

  // Links from the calendar open one plant's guide.
  const want = params.get('plant');
  useEffect(() => { if (want && byId[want]) setOpen({ kind: 'guide', g: byId[want] }); }, [want, byId]);

  if (error && !data) return <div className="page"><Empty art="sprout" title="Couldn’t open your seeds" action={<button className="btn" onClick={load}>Try again</button>}>{error}</Empty></div>;
  if (!data || !guide) return <div className="page"><div className="skeleton" style={{ height: 120 }} /><div className="skeleton" style={{ height: 300 }} /></div>;

  const { seeds, sowings, past, season, today } = data;
  const month = Number(today.slice(5, 7)) - 1;
  const located = Object.keys(season).length > 0;
  const timing = (id) => season[id]?.[month];
  const go = (t) => setParams(t === 'box' ? {} : { tab: t });
  const close = () => { setOpen(null); if (want) { const p = new URLSearchParams(params); p.delete('plant'); setParams(p, { replace: true }); } };
  const sown = () => { setOpen(null); load(); go('seedlings'); };
  const act = async (s, step) => {
    try { await api(`/sowings/${s.id}`, { method: 'PATCH', body: { step } }); if (step === 'sprouted') toast(`${s.name} is up!`); load(); } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async (path, message) => {
    if (!window.confirm(message)) return;
    try { await api(path, { method: 'DELETE' }); setOpen(null); load(); } catch (e) { toast(e.message, 'error'); }
  };

  const rank = { good: 0, trays: 1, ok: 2 };
  const box = [...seeds].sort((a, b) => (rank[timing(a.guide)] ?? 3) - (rank[timing(b.guide)] ?? 3));
  const ready = box.filter((s) => timing(s.guide) && s.count !== 0);
  const shownBox = nowOnly ? ready : box;
  const find = q.trim().toLowerCase();
  const shown = guide.filter((g) => (cat === 'all' || g.category === cat) && (!find || [g.name, ...(g.also || [])].some((n) => n.toLowerCase().includes(find))) && (!nowOnly || timing(g.id)));
  const dueCount = sowings.filter((s) => s.step.due <= today).length;
  const label = (s) => (s.count === 0 ? 'Empty' : s.expires && s.expires < today ? 'Old: test first' : { good: 'Sow now', trays: 'Start in trays', ok: 'Can sow now' }[timing(s.guide)]);
  const nowChip = located && <button className={cx('chip', nowOnly && 'on')} aria-pressed={nowOnly} onClick={() => setNowOnly(!nowOnly)}><Sprout size={16} /> Sow in {FULL[month]}</button>;

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Seeds</h1><p className="sub">Your packets, what you’ve sown, and how to grow each one.</p></div>
        <button className="btn" onClick={() => setOpen({ kind: 'add' })}><Plus /> Add seeds</button>
      </div>
      <div className="segmented" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={cx(tab === k && 'on')} onClick={() => go(k)}>{l}{k === 'seedlings' && dueCount > 0 && <span className="seed-dot">{dueCount}</span>}</button>)}
      </div>

      {tab !== 'seedlings' && !located && <div className="banner"><MapPin size={20} /><span className="small spacer">{garden.lat == null ? 'Set your garden’s location to see what to sow each month.' : 'Couldn’t check your climate just now, so sowing months are hidden.'}</span>{garden.lat == null && <Link to="/garden" className="btn sm">Set it</Link>}</div>}

      {tab === 'box' && (seeds.length ? (
        <>
          {located && <div className="row wrap">{nowChip}<span className="small">{ready.length ? `${ready.length} of your packets can be sown this month.` : 'None of your packets suit this month.'}</span></div>}
          <div className="seed-grid">
            {shownBox.map((s) => (
              <button key={s.id} className={cx('seed-pack', `cat-${s.category}`, s.count === 0 && 'spent')} onClick={() => setOpen({ kind: 'pack', id: s.id })}>
                {label(s) && <span className={cx('seed-tag', timing(s.guide) === 'good' && s.count !== 0 && !(s.expires && s.expires < today) && 'now')}>{label(s)}</span>}
                <PlantArt plant={drawn(s, byId[s.guide])} sway={false} />
                <b>{s.name}</b>{s.variety && <span>{s.variety}</span>}
                {s.count != null && <small>{s.count} left</small>}
              </button>
            ))}
            <button className="seed-pack add" onClick={() => setOpen({ kind: 'add' })}><Plus size={30} /><b>Add seeds</b></button>
          </div>
        </>
      ) : <Empty art={<SeedTray stage={1} />} title="Your seed box is empty" action={<button className="btn" onClick={() => setOpen({ kind: 'add' })}><Plus /> Add seeds</button>}>Add the packets you have, or seeds you saved yourself. Any plant works.</Empty>)}

      {tab === 'seedlings' && (
        <>
          {sowings.length ? <div className="seedlings">{[...sowings].sort((a, b) => a.step.due.localeCompare(b.step.due)).map((s) => <SeedlingCard key={s.id} s={s} g={byId[s.guide]} today={today} act={act} onPlant={() => setOpen({ kind: 'out', s })} onRemove={() => remove(`/sowings/${s.id}`, `Remove ${s.name} from your seedlings?`)} />)}</div>
            : <Empty art={<SeedTray stage={2} />} title="Nothing sown yet" action={<button className="btn" onClick={() => go(seeds.length ? 'box' : 'guide')}>{seeds.length ? 'Pick a packet' : 'Pick something to grow'}</button>}>When you sow something, I’ll remind you to look for sprouts, thin them and plant them out.</Empty>}
          {past.length > 0 && (
            <div className="card pad-lg"><h2 style={{ marginBottom: 6 }}>Finished</h2>
              {past.map((s) => (
                <div key={s.id} className="list-row"><span className="spacer"><b>{s.name}</b> <span className="muted small">sown {niceDate(s.sown_on)}</span></span>
                  {s.status === 'failed' ? <span className="small muted">Didn’t come up</span> : s.plant_id ? <button className="btn sm ghost" onClick={() => navigate(`/plants/${s.plant_id}`)}>See plant</button> : <span className="small muted">Planted out</span>}
                  {s.status === 'failed' && <button className="icon-btn" onClick={() => act(s, 'undo')} title="They came up after all" aria-label={`Bring ${s.name} back`}><Undo2 /></button>}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'guide' && (
        <>
          <label className="seed-search"><Search size={20} /><input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a plant" aria-label="Find a plant" /></label>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {nowChip}
            {['all', 'vegetable', 'fruit', 'herb', 'flower', 'succulent'].map((c) => <button key={c} className={cx('chip', cat === c && 'on')} aria-pressed={cat === c} onClick={() => setCat(c)}>{c === 'all' ? 'All' : CATEGORY_META[c].label}</button>)}
          </div>
          {shown.length ? (
            <div className="sow-rack wrap">{shown.map((g) => <button key={g.id} className={`mini-packet cat-${g.category}`} onClick={() => setOpen({ kind: 'guide', g })}><PlantArt plant={{ name: g.name, category: g.category }} sway={false} />{short(g.name)}</button>)}</div>
          ) : <Empty art="sprout" title="Not in the guide" action={<button className="btn" onClick={() => setOpen({ kind: 'add', start: q.trim() })}><Plus /> Add it to my seeds</button>}>You can still keep and track it, using the details on the packet.</Empty>}
        </>
      )}

      {open?.kind === 'guide' && (
        <Sheet title={open.g.name} onClose={close}>
          <div className="stack-lg">
            <div className={`seed-hero cat-${open.g.category}`}><PlantArt plant={{ name: open.g.name, category: open.g.category }} /></div>
            {open.g.way === 'other' ? <div className="stack"><p><b>There’s an easier way than seed.</b></p><p>{open.g.alt}</p></div> : (
              <>
                <Guide g={open.g} months={season[open.g.id]} now={month} />
                <div className="row wrap"><button className="btn" onClick={() => setOpen({ kind: 'sow', g: open.g, name: short(open.g.name) })}><Sprout /> I sowed this</button><button className="btn ghost" onClick={() => setOpen({ kind: 'add', start: short(open.g.name) })}><Plus /> Add to my seeds</button></div>
              </>
            )}
          </div>
        </Sheet>
      )}
      {open?.kind === 'pack' && (() => {
        const s = seeds.find((x) => x.id === open.id), g = byId[s?.guide];
        if (!s) return null;
        return (
          <Sheet title={s.name} onClose={close}>
            <div className="stack-lg">
              <div className={`seed-hero cat-${s.category}`}><PlantArt plant={drawn(s, g)} /></div>
              <p>{[s.variety, s.count != null && `${s.count} left`, s.expires && `use by ${niceDate(s.expires, true)}`].filter(Boolean).join(' · ') || 'No details on this packet yet.'}{s.notes && <><br /><span className="muted">{s.notes}</span></>}</p>
              {s.expires && s.expires < today && <div className="banner"><span className="small">Past its date. To test them, keep 10 in a damp paper towel somewhere warm. If 7 or more sprout, they’re fine.</span></div>}
              {g?.way === 'other' ? <p>{g.alt}</p> : g || s.details ? <Guide g={g} details={s.details} months={season[s.guide]} now={month} /> : <p className="small">Not in the guide yet. As a rule, sow a seed two or three times as deep as it is wide, and keep it damp and warm.</p>}
              <div className="row wrap">
                <button className="btn" disabled={s.count === 0} onClick={() => setOpen({ kind: 'sow', seed: s, g, name: s.name })}><Sprout /> I sowed some</button>
                <button className="btn ghost" onClick={() => setOpen({ kind: 'edit', seed: s })}><Pencil /> Edit</button>
                <button className="btn ghost" onClick={() => remove(`/seeds/${s.id}`, `Remove ${s.name} from your seed box?`)}><Trash2 /> Remove</button>
              </div>
            </div>
          </Sheet>
        );
      })()}
      {(open?.kind === 'add' || open?.kind === 'edit') && <SeedForm seed={open.seed} start={open.start} guide={guide} onClose={close} onSaved={() => { load(); if (open.kind === 'add') go('box'); }} />}
      {open?.kind === 'sow' && <SowForm seed={open.seed} g={open.g} name={open.name} today={today} onClose={close} onDone={sown} />}
      {open?.kind === 'out' && <PlantOut sowing={open.s} g={byId[open.s.guide]} onClose={close} onDone={() => { setOpen(null); load(); }} />}
    </div>
  );
}
