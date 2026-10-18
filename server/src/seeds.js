// The seed box and the seedling tracker.
import express from 'express';
import { db, one, all, run, id, parse, tx } from './db.js';
import { gardenFor, HttpError, h } from './access.js';
import { CATEGORIES, localDate } from './care.js';
import { GUIDE, findGuide } from './seedGuide.js';
import { getClimate } from './weather.js';
import { cropCalendar } from './sowing.js';
import { notifyGarden } from './notify.js';

export const seedsRouter = express.Router();

db.exec(`CREATE TABLE IF NOT EXISTS seeds (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  guide TEXT,
  name TEXT NOT NULL,
  variety TEXT,
  category TEXT NOT NULL DEFAULT 'other',
  count INTEGER,
  expires TEXT,
  notes TEXT,
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS seeds_garden ON seeds(garden_id);
CREATE TABLE IF NOT EXISTS sowings (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  seed_id TEXT REFERENCES seeds(id) ON DELETE SET NULL,
  plant_id TEXT REFERENCES plants(id) ON DELETE SET NULL,
  guide TEXT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other',
  place TEXT NOT NULL DEFAULT 'tray',
  count INTEGER,
  up INTEGER,
  sown_on TEXT NOT NULL,
  done TEXT NOT NULL DEFAULT '{}',
  details TEXT,
  status TEXT NOT NULL DEFAULT 'growing',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS sowings_garden ON sowings(garden_id, status);`);

const text = (v, n) => (v == null || String(v).trim() === '' ? null : String(v).trim().slice(0, n));
const num = (v, lo, hi, step = 1) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Math.min(hi, Math.max(lo, Math.round(Number(v) / step) * step)));
const realDate = (v) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) ? v : null;
};
const plus = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const later = (a, b) => (a > b ? a : b);
const guideId = (v) => (typeof v === 'string' && Object.hasOwn(GUIDE, v) ? v : null);

/** What to do next for a sowing, and on which day. Null once it is finished. */
export function nextStep(s, today) {
  if (s.status !== 'growing') return null;
  const g = GUIDE[s.guide], own = s.details?.sprout, d = s.done || {};
  const [from, to] = own ? [Math.max(1, Math.round(own * 0.7)), Math.max(2, Math.round(own * 1.4))] : g?.days || [6, 18];
  if (!d.sprouted) {
    const late = plus(s.sown_on, Math.ceil(to * 1.25) + 2);
    return today >= late ? { id: 'late', due: late, from, to } : { id: 'sprout', due: plus(s.sown_on, from), by: plus(s.sown_on, to), from, to };
  }
  if (!d.thinned) return { id: 'thin', due: plus(d.sprouted, 10) };
  if (s.place === 'ground') return { id: 'plant', due: plus(d.thinned, 3) };
  // Slow sprouters still need a couple of weeks to grow before they go out.
  const out = later(plus(s.sown_on, (g?.weeks || 5) * 7), plus(d.sprouted, 21));
  if (!d.hardened) return { id: 'harden', due: plus(out, -7) };
  return { id: 'plant', due: later(out, plus(d.hardened, 7)) };
}
const sowingOut = (row, today) => { const s = { ...row, done: parse(row.done, {}), details: parse(row.details, null) }; return { ...s, step: nextStep(s, today) }; };
const seedOut = (s) => ({ ...s, details: parse(s.details, null) });

