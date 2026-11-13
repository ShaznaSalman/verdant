import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sun, CloudSun, Cloud, CloudFog, CloudDrizzle, CloudRain, CloudSnow, CloudLightning, Moon,
  Droplets, Sprout, Scissors, Shovel, Wind, RotateCw, Apple, Bug, Bell, X, Camera, ImagePlus, Plus, Check, ChevronDown, MapPin, Search, LocateFixed,
} from 'lucide-react';
import { STATUS_META, cx } from '../lib/util.js';
import { api } from '../lib/api.js';
import { PlantArt } from './PlantArt.jsx';
import { useApp } from '../state.jsx';

export function Sheet({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);
  // Rendered on <body>: an animated page would otherwise trap the fixed overlay inside it.
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} style={wide ? { maxWidth: 640 } : undefined}>
        <div className="grab" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Empty({ art = 'sprout', title, children, action }) {
  return (
    <div className="empty">
      <div className="e-art" aria-hidden>{typeof art === 'string' ? <PlantArt kind={art} /> : art}</div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Ring({ value, label, size = 92, color }) {
  const r = (size - 12) / 2;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown(value ?? 0), 60); return () => clearTimeout(t); }, [value]);
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle className="bg" cx={size / 2} cy={size / 2} r={r} />
        <circle className="fg" cx={size / 2} cy={size / 2} r={r} strokeDasharray={c} strokeDashoffset={c - (c * Math.max(0, Math.min(100, shown))) / 100} style={color ? { stroke: color } : undefined} />
      </svg>
      <div className="val"><div>{value == null ? '–' : Math.round(value)}<small>{label}</small></div></div>
    </div>
  );
}

export const StatusDot = ({ status }) => {
  const m = STATUS_META[status] || STATUS_META.ok;
  return <span className="status-dot" style={{ '--c': m.color }}>{m.label}</span>;
};

const TASK_ICONS = { water: Droplets, fertilize: Sprout, prune: Scissors, repot: Shovel, mist: Wind, rotate: RotateCw, harvest: Apple, pest_check: Bug, custom: Bell };
export function TaskIcon({ type }) {
  const I = TASK_ICONS[type] || Bell;
  const cls = ['water', 'mist'].includes(type) ? 'ti-water' : type === 'fertilize' ? 'ti-fertilize' : ['prune', 'harvest', 'repot'].includes(type) ? 'ti-prune' : 'ti-other';
  return <span className={cx('task-ico', cls)}><I /></span>;
}
export const taskIconFor = (type) => TASK_ICONS[type] || Bell;

const WX = { sun: Sun, 'cloud-sun': CloudSun, cloud: Cloud, fog: CloudFog, drizzle: CloudDrizzle, rain: CloudRain, snow: CloudSnow, storm: CloudLightning };
export function WeatherIcon({ icon, night, ...rest }) {
  const I = night && icon === 'sun' ? Moon : WX[icon] || Cloud;
  return <I {...rest} />;
}

export const Spinner = () => <span className="spinner" aria-label="Loading" />;

// Tiny, safe markdown: paragraphs, bullets, numbers, bold, italics, inline code, headings, links.
export function Markdown({ text }) {
  const blocks = [];
  const lines = (text || '').split('\n');
  let list = null;
  const flush = () => { if (list) { blocks.push(list); list = null; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const ul = line.match(/^\s*[-*•]\s+(.*)/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)/);
    if (ul || ol) {
      const type = ul ? 'ul' : 'ol';
      if (!list || list.type !== type) { flush(); list = { type, items: [] }; }
      list.items.push((ul || ol)[1]);
      continue;
    }
    flush();
    if (!line.trim()) { blocks.push({ type: 'br' }); continue; }
    const hd = line.match(/^#{1,4}\s+(.*)/);
    blocks.push(hd ? { type: 'h', text: hd[1] } : { type: 'p', text: line });
  }
  flush();
  const merged = [];
  for (const b of blocks) {
    const last = merged[merged.length - 1];
    if (b.type === 'p' && last?.type === 'p' && !last.closed) last.text += '\n' + b.text;
    else if (b.type === 'br') { if (last) last.closed = true; }
    else merged.push({ ...b });
  }
  return (
    <div className="md">
      {merged.map((b, i) => b.type === 'ul' ? <ul key={i}>{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>
        : b.type === 'ol' ? <ol key={i}>{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ol>
          : b.type === 'h' ? <h4 key={i}>{inline(b.text)}</h4>
            : <p key={i}>{b.text.split('\n').map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l)}</span>)}</p>)}
    </div>
  );
}
function inline(text) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  let last = 0, m, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith('**')) out.push(<strong key={k++}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith('`')) out.push(<code key={k++}>{t.slice(1, -1)}</code>);
    else if (t.startsWith('[')) { const [, label, href] = t.match(/\[([^\]]+)\]\(([^)]+)\)/); out.push(<a key={k++} href={href} target="_blank" rel="noreferrer">{label}</a>); }
    else out.push(<em key={k++}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Take or choose up to `max` photos. Holds File objects; parent uploads them. */
export function PhotoPicker({ files, setFiles, max = 3, hint }) {
  const camRef = useRef();
  const pickRef = useRef();
  const [drag, setDrag] = useState(false);
  const [urls, setUrls] = useState([]);
  useEffect(() => {
    const u = files.map((f) => URL.createObjectURL(f));
    setUrls(u);
    return () => u.forEach(URL.revokeObjectURL);
  }, [files]);
  const add = (list) => {
    const imgs = [...list].filter((f) => f.type.startsWith('image/'));
    setFiles((cur) => [...cur, ...imgs].slice(0, max));
  };
  const inputs = (
    <>
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      <input ref={pickRef} type="file" accept="image/*" multiple={max > 1} hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
    </>
  );
  if (!files.length) {
    return (
      <div
        className={cx('dropzone', drag && 'drag')}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
      >
        {inputs}
        <div className="dz-ico"><Camera /></div>
        <div>
          <strong>Snap or drop a photo</strong>
          <p className="muted small">{hint || 'Good light and a close, sharp view work best.'}</p>
        </div>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn" onClick={() => camRef.current.click()}><Camera /> Take photo</button>
          <button type="button" className="btn ghost" onClick={() => pickRef.current.click()}><ImagePlus /> Choose</button>
        </div>
      </div>
    );
  }
  return (
    <div className="previews">
      {inputs}
      {urls.map((u, i) => (
        <div className="preview" key={u}>
          <img src={u} alt={`Photo ${i + 1}`} />
          <button type="button" aria-label="Remove photo" onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}><X /></button>
        </div>
      ))}
      {files.length < max && (
        <button type="button" className="preview add" onClick={() => pickRef.current.click()} aria-label="Add another photo">
          <Plus />
        </button>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <label className="switch" aria-label={label}>
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span />
    </label>
  );
}

export function GardenSwitcher() {
  const { gardens, garden, setGardenId } = useApp();
  const [open, setOpen] = useState(false);
  if (!garden) return null;
  return (
    <div style={{ position: 'relative' }}>
      <button className="btn ghost sm" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}>
        <span style={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis' }}>{garden.name}</span> <ChevronDown />
      </button>
      {open && (
        <div className="card" style={{ position: 'absolute', right: 0, top: 46, zIndex: 50, minWidth: 220, padding: 8, boxShadow: 'var(--shadow)' }} role="listbox">
          {gardens.map((g) => (
            <button key={g.id} className="side-link" style={{ width: '100%', border: 0, background: g.id === garden.id ? 'var(--g100)' : 'transparent', color: 'var(--ink)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, fontWeight: 700 }}
              onClick={() => { setGardenId(g.id); setOpen(false); }}>
              {g.id === garden.id ? <Check size={16} /> : <span style={{ width: 16 }} />}
              <span style={{ flex: 1, textAlign: 'left' }}>{g.name}</span>
              <span className="tiny muted">{g.plant_count}</span>
            </button>
          ))}
          <Link to="/welcome" onClick={() => setOpen(false)} className="side-link" style={{ display: 'flex', gap: 10, padding: '10px 12px', fontWeight: 700, textDecoration: 'none', color: 'var(--g700)' }}><Plus size={16} /> New or shared garden</Link>
        </div>
      )}
    </div>
  );
}

/** Pick a location by GPS or by searching a town. value: {lat, lon, location_name} */
export function LocationPicker({ value, onChange, autoFocus }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    setErr('');
    if (q.trim().length < 2) { setResults([]); setSearching(false); return; }
    setSearching(true);
    const t = setTimeout(() => api(`/places?q=${encodeURIComponent(q)}`).then((d) => { setResults(d.results); if (!d.results.length) setErr(`No place called “${q.trim()}” found. Try a nearby town.`); }).catch(() => setErr('Couldn’t search just now. Check your connection and try again.')).finally(() => setSearching(false)), 300);
    return () => clearTimeout(t);
  }, [q]);
  const locate = () => {
    if (!navigator.geolocation) return setErr('Location isn’t available in this browser. Search for your town instead.');
    setBusy(true); setErr('');
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = +pos.coords.latitude.toFixed(4), lon = +pos.coords.longitude.toFixed(4);
      const { name } = await api(`/places?lat=${lat}&lon=${lon}`).catch(() => ({}));
      onChange({ lat, lon, location_name: name || 'My location' });
      setBusy(false);
    }, () => { setErr('Couldn’t get your location. Search for your town instead.'); setBusy(false); }, { timeout: 12000 });
  };
  return (
    <div className="stack">
      {value?.lat != null && (
        <div className="row tag" style={{ padding: '8px 12px', alignSelf: 'flex-start' }}><MapPin size={15} /> {value.location_name || `${value.lat}, ${value.lon}`}</div>
      )}
      <div className="row">
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={17} style={{ position: 'absolute', left: 13, top: 14, color: 'var(--muted)' }} />
          <input className="input" style={{ paddingLeft: 38 }} placeholder="Search your town or city" autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button type="button" className="btn soft" onClick={locate} disabled={busy} title="Use my location">
          {busy ? <Spinner /> : <LocateFixed />}<span className="hide-sm">Use GPS</span>
        </button>
      </div>
      {searching && !results.length && <p className="row small muted"><Spinner /> Searching…</p>}
      {err && <p className="small" style={{ color: 'var(--rose)' }}>{err}</p>}
      {results.length > 0 && (
        <div className="card flat" style={{ padding: 6 }}>
          {results.map((r) => (
            <button type="button" key={`${r.lat},${r.lon}`} className="list-row" style={{ width: '100%', border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', padding: '10px' }}
              onClick={() => { onChange({ lat: r.lat, lon: r.lon, location_name: r.name }); setQ(''); setResults([]); }}>
              <MapPin size={16} /> {r.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
