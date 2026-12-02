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

