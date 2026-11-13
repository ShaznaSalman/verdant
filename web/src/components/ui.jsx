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

