// Progress over time: daily care and harvest history, health through the days, members, milestones.
import express from 'express';
import { one, all, run, parse } from './db.js';
import { gardenFor } from './access.js';
import { harvestTotals } from './plants.js';

export const progressRouter = express.Router();

const CARE = ['water', 'fertilize', 'prune', 'repot', 'mist', 'rotate', 'harvest', 'pest_check', 'custom'];

/** "2026-12-16 08:30:00" (UTC, as SQLite stores it) -> "2026-12-16" in the garden's timezone. */
function localDay(utc, tz) {
  const d = new Date(utc.includes('T') ? utc : `${utc.replace(' ', 'T')}Z`);
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
const todayIn = (tz) => localDay(new Date().toISOString(), tz);
const addDays = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Records today's plant count and health for the garden (called by the scheduler; one row per day). */
export function snapshotGarden(garden) {
  const rows = all('SELECT status FROM plants WHERE garden_id = ?', garden.id);
  const count = (s) => rows.filter((r) => s.includes(r.status)).length;
  run(`INSERT INTO garden_snapshots (garden_id, day, plants, healthy, attention, sick) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(garden_id, day) DO UPDATE SET plants = excluded.plants, healthy = excluded.healthy, attention = excluded.attention, sick = excluded.sick`,
  garden.id, todayIn(garden.timezone), rows.length, count(['thriving', 'ok']), count(['needs_attention']), count(['sick']));
}

function streaks(daysWithCare, today) {
  const set = new Set(daysWithCare);
  let current = 0;
  // A streak still counts if today has nothing logged yet but yesterday did.
  let d = set.has(today) ? today : addDays(today, -1);
  while (set.has(d)) { current++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  for (const day of [...set].sort()) {
    run = prev && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return { current, best };
}

function milestones(logs, plants, tz) {
  const out = [];
  const add = (day, emoji, title) => out.push({ date: day, emoji, title });
  const firstPlant = plants.map((p) => p.created_at).sort()[0];
  if (firstPlant) add(localDay(firstPlant, tz), '🌱', 'First plant added');
  const asc = [...logs].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const first = (type) => asc.find((l) => l.type === type);
  const fh = first('harvest');
  if (fh) add(localDay(fh.created_at, tz), '🧺', `First harvest: ${fh.plant}`);
  const fb = first('bloom');
  if (fb) add(localDay(fb.created_at, tz), '🌸', `First bloom: ${fb.plant}`);
  const care = asc.filter((l) => CARE.includes(l.type));
  for (const n of [10, 50, 100, 250, 500, 1000]) if (care[n - 1]) add(localDay(care[n - 1].created_at, tz), '✅', `${n} care actions`);
  let grams = 0;
  for (const l of asc.filter((x) => x.type === 'harvest')) {
    const before = grams;
    const d = parse(l.data, null);
    grams += d?.unit === 'kg' ? d.amount * 1000 : d?.unit === 'g' ? d.amount : 0;
    for (const kg of [1, 5, 10, 25, 50, 100]) if (before < kg * 1000 && grams >= kg * 1000) add(localDay(l.created_at, tz), '🏆', `${kg} kg harvested`);
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

progressRouter.get('/gardens/:id/history', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  const tz = g.timezone || 'UTC';
  const days = [7, 30, 90, 365].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const today = todayIn(tz);
  const from = addDays(today, -(days - 1));

