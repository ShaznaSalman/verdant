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

