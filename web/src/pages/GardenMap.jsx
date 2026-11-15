// The garden as a painted map: every saved spot is a place, with the plants that live there standing in it.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Plus, Minus, FlipHorizontal2, Trash2, Droplet, ArrowRight, MapPinned, Maximize2, Minimize2, Palette, Heart, Fish, Flower2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp, celebrate } from '../state.jsx';
import { useSpots } from '../lib/spots.js';
import { mapOf } from '../lib/themes.js';
import { Clump } from '../components/Scene.jsx';
import { PlantArt, EmptyPot } from '../components/PlantArt.jsx';
import { PlaceGround, PlaceFish, potIn, SPOT_KINDS } from '../components/Places.jsx';
import { DECOR, DecorArt, HAS_LIFE, LIT } from '../components/Decor.jsx';
import { SkyControl, MapWeather, Glow } from '../components/Sky.jsx';
import { useSky } from '../lib/sky.js';
import { PondSheet, Swim, Floating } from '../components/Pond.jsx';
import { mix } from '../components/brush.jsx';
import { CatArt, CatSheet, catOf, useWander } from '../components/Cat.jsx';
import { useGrab } from '../lib/grab.js';
import { useMapView, AREAS, WORLD } from '../lib/mapview.js';
import { SpotSheet, LIGHT_ICON } from '../components/Spots.jsx';
import { Sheet, StatusDot } from '../components/ui.jsx';
import { LIGHT_LABEL, dueText, isToday, cx } from '../lib/util.js';

const COARSE = window.matchMedia?.('(pointer: coarse)').matches; // a finger, not a mouse
const SHOWN = 8; // plants drawn in one place before it says "+3"
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const WAYS = 'M1500 150C1520 230 1420 270 1480 350S1590 470 1500 560S1480 720 1500 850S1590 1080 1500 1330M1458 302C1390 270 1340 290 1280 270M1458 302C1590 250 1640 280 1710 258M1522 432C1300 400 1180 440 1000 400S640 330 420 380S240 470 220 560M1522 432C1700 420 1860 470 2020 420S2380 330 2560 380S2760 480 2780 560M1500 960C1300 930 1120 1010 960 960S840 960 785 985M1545 1010C1740 960 1880 1030 2060 980S2440 940 2600 960S2830 780 2780 560M220 560C200 690 270 770 340 862';

/** The land, all six areas of it. Stretched to the world, so everything with a shape of its own is drawn separately on top. */
const rnd = (n) => { const x = Math.sin(n * 91.7 + 4.1) * 4375.5; return x - Math.floor(x); }; // the same scatter every time
const Ground = memo(function Ground({ m }) {
  const wood = mix(m.land, m.edge, 0.42), field = mix(m.land, m.path, 0.46), sun = mix(m.land, '#f8dc62', 0.26), lake = mix(m.sea, '#58a9c0', 0.62);
  return (
    <svg className="gm-ground" viewBox="0 0 3000 1400" preserveAspectRatio="none" aria-hidden>
      <g filter="url(#gouache)">
        <path d="M36 170Q60 50 260 52T900 40T1500 46T2200 36T2760 50Q2950 60 2966 200Q2984 700 2956 1220Q2940 1364 2760 1360T2100 1352T1500 1364T800 1350T240 1358Q56 1356 42 1210Q20 700 36 170Z" fill={m.edge} />
        <path d="M52 176Q78 66 264 68T900 56T1500 62T2200 52T2752 66Q2934 76 2950 206Q2968 700 2940 1212Q2924 1346 2754 1344T2100 1336T1500 1348T800 1334T244 1342Q72 1340 58 1204Q36 700 52 176Z" fill={m.land} />
        <path d="M52 176Q78 66 264 68T900 56Q1030 120 960 240T980 500Q960 690 760 700T440 710Q200 730 44 690Q40 400 52 176Z" fill={wood} />
        <path d="M2060 54Q2500 46 2752 66Q2934 76 2950 206Q2962 440 2957 660Q2700 720 2460 690T2100 640Q2000 500 2040 340T2060 54Z" fill={sun} />
        <path d="M1100 800Q1300 740 1500 770T1900 780Q1970 800 1950 1020T1930 1230Q1900 1300 1700 1280T1300 1290Q1080 1310 1070 1200T1060 980Q1050 820 1100 800Z" fill={field} />
        <path d="M2110 810Q2400 740 2640 780Q2890 800 2900 1000T2820 1270Q2700 1330 2440 1300T2120 1260Q2030 1200 2060 1020T2110 810Z" fill={m.land2} />
        <path d="M1120 130Q1220 80 1330 130T1380 260T1190 290T1120 130ZM1640 360Q1760 300 1880 370T1850 540T1680 520T1640 360ZM1130 440Q1220 400 1300 450T1270 590T1130 570Z" fill={m.land2} />
        <path d="M140 960Q220 830 470 850T800 1000T720 1230T360 1290T130 1170Z" fill={m.path} />
        <path d="M172 970Q250 866 470 880T764 1010T690 1206T370 1260T166 1150Z" fill={lake} />
        <path d="M260 980Q330 940 420 960M420 1060Q520 1020 640 1050M300 1160Q400 1130 480 1160M560 950Q620 940 660 970" stroke={mix(lake, '#ffffff', 0.5)} strokeWidth="7" fill="none" strokeLinecap="round" />
        {[[1180, 860], [1640, 860], [1180, 1090], [1640, 1090]].map(([x, y]) => <g key={`${x}${y}`} stroke={mix(m.path, '#6b4232', 0.45)} strokeWidth="11" strokeLinecap="round">{[0, 30, 60, 90].map((d) => <path key={d} d={`M${x} ${y + d}q110 -9 220 0`} fill="none" />)}</g>)}
        {Array.from({ length: 64 }, (_, i) => <circle key={i} cx={2110 + rnd(i) * 790} cy={110 + rnd(i + 99) * 520} r={5 + (i % 3)} fill={[m.accents[0], '#fff6e0', m.accents[1] || m.accents[0]][i % 3]} />)}
        <path d={WAYS} stroke={m.path} strokeWidth="26" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={WAYS} stroke={m.stone} strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray="2 22" />
      </g>
    </svg>
  );
});

// Scenery that belongs to the land. It can't be moved, and things can be placed over it.
const SCENERY = [
  ['pine', -93, 34, 1.1], ['pine', -84, 26, 0.9], ['pine', -70, 24, 1.1], ['pine', -55, 27, 0.9], ['pine', -40, 23, 1.15], ['pine', -24, 27, 0.95], ['pine', -11, 24, 1.1], ['pine', -92, 92, 1.1], ['pine', -80, 97, 0.9], ['pine', -20, 94, 1.1], ['pine', -9, 88, 0.9], ['mushrooms', -62, 90, 1], ['mushrooms', -34, 33, 0.8],
  ['sunflowers', 108, 30, 1], ['bush', 190, 34, 1], ['sunflowers', 190, 92, 1.1], ['bush', 112, 92, 1], ['bush', 150, 22, 0.9],
  ['appletree', 112, 130, 0.9], ['appletree', 134, 127, 0.9], ['appletree', 156, 128, 0.9], ['appletree', 178, 130, 0.9], ['appletree', 189, 168, 1], ['appletree', 112, 190, 1], ['appletree', 140, 194, 0.9],
  ['fence', 14, 114, 1], ['fence', 30.2, 114, 1], ['fence', 68, 114, 1], ['fence', 84.2, 114, 1], ['scarecrow', 92, 152, 1], ['bush', -92, 128, 1], ['bush', -12, 188, 1],
];
const Scenery = memo(({ m }) => (
  <div className="gm-scenery" aria-hidden>
    <svg className="gm-lake" viewBox="0 0 590 390"><Swim fish={{ koi: 4, goldfish: 3, shubunkin: 2, catfish: 1 }} cx={295} cy={195} rx={225} ry={140} scale={0.95} /><g filter="url(#gouache)"><Floating flowers={['lilypink', 'lotus', 'lilyblue', 'kumudu', 'lilywhite']} cx={290} cy={190} rx={245} ry={150} scale={1.5} min={8} /></g></svg>
    {SCENERY.map(([kind, x, y, size], i) => <span key={i} className="gm-fixed" style={decorStyle({ kind, x, y, size })}><DecorArt kind={kind} /></span>)}
    {[0, 1].map((i) => <div key={i} className={`gm-tree t${i}`} style={{ '--c': m.edge }}><Clump f={m.trees[i]} kind={m.clumps[i]} accents={m.accents} glow={0.16} /></div>)}
    {[0, 1].map((i) => <Clump key={i} f={m.trees[i + 2]} kind={m.clumps[i + 2]} accents={m.accents} glow={0.16} className={`gm-front f${i}`} />)}
  </div>
));

const STEP = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };
const inMap = (at) => ({ x: clamp(at.x, WORLD.x0 + 4, WORLD.x1 - 4), y: clamp(at.y, WORLD.y0 + 14, WORLD.y1 - 2) });

function Place({ spot, plants, held, grab, nudge, onOpen, onPlant }) {
  const n = Math.min(plants.length, SHOWN), perRow = n > 4 ? Math.ceil(n / 2) : n;
  const I = LIGHT_ICON[spot.light];
  const rows = n > 4 ? [plants.slice(0, perRow), plants.slice(perRow, n)] : [plants.slice(0, n)];
  const at = { '--x': `${spot.x}%`, '--y': `${spot.y}%` };
  return (
    <>
      <div className={cx('gm-place', `is-${spot.kind}`, held && 'held')} style={{ ...at, '--s': spot.size, '--n': Math.max(2, perRow), zIndex: Math.round(spot.y) + 2 }} onPointerDown={grab} onClick={(e) => !e.target.closest('.gm-plant') && onOpen(spot)}>
        <PlaceGround kind={spot.kind} /><PlaceFish kind={spot.kind} data={spot.data} n={Math.max(2, perRow)} />
        <div className={cx('gm-plants', rows.length > 1 && 'two')}>
          {rows.map((r, i) => <div key={i} className="gm-row">{r.map((p, k) => {
            const dry = p.tasks?.some((t) => t.type === 'water' && isToday(t.next_due));
            return <button key={p.id} type="button" className="gm-plant" style={{ '--i': k + i * 3 }} onClick={() => onPlant(p)} aria-label={`${p.nickname}${dry ? ', needs water' : ''}`} title={p.nickname}>{dry && <span className="gm-drop"><Droplet size={12} fill="currentColor" /></span>}<PlantArt plant={p} pot={potIn(spot.kind)} droop={dry || ['sick', 'needs_attention'].includes(p.status)} /></button>;
          })}</div>)}
          {!n && ['bowl', 'patio'].includes(spot.kind) && <div className="gm-row">{[0, 1].map((i) => <span key={i} className="gm-plant gm-potless"><EmptyPot bowl={spot.kind === 'bowl'} seed={`${spot.id}${i}`} /></span>)}</div>}
        </div>
      </div>
      {/* Outside the place, so a neighbour can never cover a name. */}
      <button type="button" className={cx('gm-label', held && 'held')} style={at} onPointerDown={grab} onClick={() => onOpen(spot)} onKeyDown={nudge}
        aria-label={`${spot.name}${spot.light ? `, ${LIGHT_LABEL[spot.light]}` : ''}, ${plants.length} plants. Enter to open, arrow keys to move`}>
        {I && <I size={15} />}<span>{spot.name}{!n && <small>Nothing here yet</small>}</span>{plants.length > SHOWN && <i>+{plants.length - SHOWN}</i>}
      </button>
    </>
  );
}

/** A cat walks about by itself, so where it is and where it was saved are different things. */
function MapCat({ d, held, picked, grab, onPick, onKeyDown }) {
  const el = useRef(null), look = catOf(d.data);
  const at = useWander(d, el, held || picked);
  const here = () => { const w = el.current.offsetParent; return { ...d, x: (el.current.offsetLeft / w.offsetWidth) * 100, y: (el.current.offsetTop / w.offsetHeight) * 100 }; };
  return (
    <button ref={el} type="button" className={cx('gm-decor', 'gm-cat', held && 'held', picked && 'picked', (at.pose === 'walk' ? at.left : d.flip) && 'flip')}
      style={{ ...decorStyle({ ...d, x: at.x, y: at.y }), zIndex: 240 /* never hidden behind a wall */, transition: at.ms ? `left ${at.ms}ms linear, top ${at.ms}ms linear` : 'none' }}
      onPointerDown={(e) => grab(e, { type: 'decor', it: here() })} onClick={() => onPick(here())} onKeyDown={onKeyDown} aria-label={`${look.name || 'Garden cat'}. Enter for options, arrow keys to move`}>
      <CatArt look={look} pose={at.pose} />
      {look.name && <span className="cat-name">{look.name}</span>}
      {picked && <span className="cat-love" aria-hidden><Heart fill="currentColor" /><Heart fill="currentColor" /><Heart fill="currentColor" /></span>}
    </button>
  );
}

const decorStyle = (d) => ({ '--x': `${d.x}%`, '--y': `${d.y}%`, '--s': d.size, '--w': DECOR[d.kind].w, '--r': DECOR[d.kind].box[1] / DECOR[d.kind].box[0] });

/** Everything that can be put on the map. Drag a picture onto it, or tap to have it placed for you. */
function Tray({ grab, onAdd }) {
  const [tab, setTab] = useState('spot');
  const items = tab === 'spot' ? Object.entries(SPOT_KINDS) : Object.entries(DECOR);
  return (
    <section className="tray" aria-label="Add to your map">
      <div className="tray-head">
        <div className="segmented">
          <button className={cx(tab === 'spot' && 'on')} aria-pressed={tab === 'spot'} onClick={() => setTab('spot')}>Growing areas</button>
          <button className={cx(tab === 'decor' && 'on')} aria-pressed={tab === 'decor'} onClick={() => setTab('decor')}>Decorations</button>
        </div>
        <span className="small">{COARSE ? 'Hold a picture, then drag it onto the map. Or just tap it.' : 'Drag a picture onto the map, or click it.'}</span>
      </div>
      <div className="tray-items" key={tab}>
        {items.map(([kind, k]) => (
          <button key={kind} type="button" className="tray-item" onPointerDown={(e) => grab(e, { type: tab, kind, fresh: true })} onClick={() => onAdd({ type: tab, kind })} aria-label={`Add ${k.label}`}>
            <span className="tray-pic">{tab === 'spot' && kind !== 'bowl' ? <PlaceGround kind={kind} /> : <DecorArt kind={kind === 'bowl' ? 'lotusurn' : kind} />}</span><span>{k.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function PlantSheet({ plant, spots, onClose, onChanged, onNew }) {
  const { toast } = useApp();
  const thirsty = plant.tasks?.find((t) => t.type === 'water' && isToday(t.next_due)), next = plant.tasks?.[0];
  const put = async (name) => {
    try { await api(`/plants/${plant.id}`, { method: 'PATCH', body: { spot: name } }); toast(name ? `${plant.nickname} moved to ${name}` : `${plant.nickname} has no spot now`); onChanged(); onClose(); }
    catch (e) { toast(e.message, 'error'); }
  };
  const water = async (e) => {
    celebrate(e.currentTarget, 'water');
    try { await api(`/tasks/${thirsty.id}/complete`, { method: 'POST', body: {} }); toast(`${plant.nickname} has had a drink`); onChanged(); onClose(); } catch (err) { toast(err.message, 'error'); }
  };
  return (
    <Sheet title={plant.nickname} onClose={onClose}>
      <div className="stack-lg">
        <div className="row" style={{ gap: 18 }}>
          <div style={{ height: 130, flex: 'none' }}><PlantArt plant={plant} className="sheet-art" /></div>
          <div className="stack" style={{ gap: 8, alignItems: 'flex-start' }}>
            <StatusDot status={plant.status} />
            {next && <span className="small">{next.label}: {dueText(next.next_due).toLowerCase()}</span>}
            {thirsty && <button className="btn sm water" onClick={water}><Droplet /> Water it</button>}
            <Link className="bold" to={`/plants/${plant.id}`}>Open {plant.nickname} <ArrowRight size={15} style={{ verticalAlign: '-2px' }} /></Link>
          </div>
        </div>
        <div className="field"><span>{plant.spot ? 'Move it to' : 'Where does it live?'}</span>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {spots.map((s) => <button key={s.id} className={cx('chip', s.name === plant.spot && 'on')} onClick={() => s.name !== plant.spot && put(s.name)}>{s.name}</button>)}
            <button className="chip" onClick={onNew}><Plus size={16} /> New spot</button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

export default function GardenMap() {
  const { garden, theme, toast, bump, version } = useApp();
  const { spots, setSpots } = useSpots();
  const sky = useSky(garden);
  const [decor, setDecor] = useState(null);
  const [plants, setPlants] = useState(null);
  const [open, setOpen] = useState(null); // { spot, fresh } | { plant } | { add: true }
  const [picked, setPicked] = useState(null); // the decoration whose buttons are showing
  const [big, setBig] = useState(false); // the map fills the window
  const [, redraw] = useState(0);
  const frame = useRef(null), world = useRef(null), heldNow = useRef(null), from = useRef(null);
  const { view, area, apply, zoomBy, flyTo, reveal, toMap } = useMapView(frame, world, !!(spots && plants && decor), () => !!heldNow.current);
  useEffect(() => { api(`/gardens/${garden.id}/plants`).then((d) => setPlants(d.plants)).catch(() => setPlants([])); }, [garden.id, version]);
  useEffect(() => { setPicked(null); api(`/gardens/${garden.id}/decor`).then((d) => setDecor(d.decor)).catch(() => setDecor([])); }, [garden.id]);
  const m = useMemo(() => mapOf(theme), [theme]);
  useEffect(() => {
    document.body.classList.toggle('map-big', big);
    const esc = (e) => e.key === 'Escape' && !document.querySelector('.overlay') && setBig(false);
    if (big) { window.scrollTo(0, 0); window.addEventListener('keydown', esc); }
    return () => { document.body.classList.remove('map-big'); window.removeEventListener('keydown', esc); };
  }, [big]);
  useEffect(() => { if (picked) requestAnimationFrame(() => reveal(frame.current?.querySelector('.gm-tools'))); }, [picked, reveal]);

  // Shows a change at once, and puts it back if it couldn't be saved.
  const change = async (type, it, body) => {
    const set = type === 'spot' ? setSpots : setDecor, put = (v) => set((all) => all.map((s) => (s.id === it.id ? { ...s, ...v } : s)));
    put(body);
    try { await api(`/${type === 'spot' ? 'spots' : 'decor'}/${it.id}`, { method: 'PATCH', body }); }
    catch (e) { put(Object.fromEntries(Object.keys(body).map((k) => [k, it[k]]))); toast(e.message, 'error'); }
  };
  const add = async ({ type, kind }, dropped) => {
    let at = dropped;
    if (!at) { // tapped, not dropped: near the middle of what's on screen, not on top of the last one
      const b = frame.current.getBoundingClientRect(), n = spots.length + decor.length, c = toMap(b.left + b.width * (0.34 + ((n * 17) % 33) / 100), b.top + b.height * (0.5 + ((n * 23) % 34) / 100));
      at = inMap(c); frame.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    try {
      if (type === 'spot') {
        const { spot } = await api(`/gardens/${garden.id}/spots`, { method: 'POST', body: { name: SPOT_KINDS[kind].label, auto: true, kind, ...at } });
        setSpots((all) => [...all, spot]); setOpen({ spot, fresh: true });
      } else {
        const { decor: d } = await api(`/gardens/${garden.id}/decor`, { method: 'POST', body: { kind, ...at } });
        setDecor((all) => [...all, d]); setPicked(d.id); if (kind === 'cat') setOpen({ cat: d });
      }
    } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async (d) => {
    setPicked(null); setDecor((all) => all.filter((x) => x.id !== d.id));
    try { await api(`/decor/${d.id}`, { method: 'DELETE' }); } catch (e) { setDecor((all) => [...all, d]); toast(e.message, 'error'); }
  };

  const unit = () => Number(getComputedStyle(frame.current).getPropertyValue('--u')) || 1;
  const boxOf = ({ type, kind }) => { const u = unit() * view.current.z; return type === 'spot' ? [204 * u, 150 * u] : [DECOR[kind].w * u, (DECOR[kind].w * u * DECOR[kind].box[1]) / DECOR[kind].box[0]]; };
  // How far the finger has gone, plus how far the map has slid underneath it.
  const shifted = (it, d) => { const o = view.current, w = world.current; return inMap({ x: it.x + ((d.dx + from.current.x - o.x) / (w.offsetWidth * o.z)) * 100, y: it.y + ((d.dy + from.current.y - o.y) / (w.offsetHeight * o.z)) * 100 }); };
  const [held, lift] = useGrab((item, d) => {
    if (!item.fresh) return change(item.type, item.it, shifted(item.it, d));
    const b = frame.current.getBoundingClientRect();
    if (d.cx < b.left || d.cy < b.top || d.cx > b.right || d.cy > b.bottom) return toast('Drop it on the map to add it');
    add(item, inMap(toMap(d.cx, d.cy + boxOf(item)[1] / 2)));
  });
  const grab = (e, item) => { from.current = { ...view.current }; lift(e, item); };
  heldNow.current = held;
  // Holding something against the edge of the map slides the map along.
  useEffect(() => {
    if (!held) return undefined;
    const t = setInterval(() => {
      const h = heldNow.current; if (!h || (!h.dx && !h.dy)) return;
      const b = frame.current.getBoundingClientRect(), edge = 46, o = view.current;
      if (h.cx < b.left - 5 || h.cx > b.right + 5 || h.cy < b.top - 5 || h.cy > b.bottom + 5) return;
      const dx = h.cx < b.left + edge ? 9 : h.cx > b.right - edge ? -9 : 0, dy = h.cy < b.top + edge ? (h.item.fresh ? 0 : 9) : h.cy > b.bottom - edge ? -9 : 0;
      if (dx || dy) { apply({ ...o, x: o.x + dx, y: o.y + dy }); redraw((n) => n + 1); }
    }, 16);
    return () => clearInterval(t);
  }, [!!held]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = (type, it) => (held?.item.type === type && held.item.it?.id === it.id ? { ...it, ...shifted(held.item.it, held) } : it);
  const keys = (type, it) => (e) => {
    if (type === 'decor' && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); return remove(it); }
    const s = STEP[e.key]; if (!s) return;
    e.preventDefault(); change(type, it, inMap({ x: it.x + s[0], y: it.y + s[1] }));
  };

  if (!spots || !plants || !decor) return <div className="page"><div className="skeleton" style={{ height: 600 }} /></div>;
  const names = new Set(spots.map((s) => s.name));
  const loose = plants.filter((p) => !names.has(p.spot));
  const thirsty = plants.filter((p) => p.tasks?.some((t) => t.type === 'water' && isToday(t.next_due))).length;
  const tool = !held && decor.find((d) => d.id === picked);
  const ghost = held?.item.fresh && boxOf(held.item);

