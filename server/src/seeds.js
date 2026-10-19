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

function mine(table, rowId, userId) {
  const r = one(`SELECT t.* FROM ${table} t JOIN garden_members m ON m.garden_id = t.garden_id WHERE t.id = ? AND m.user_id = ?`, rowId, userId);
  if (!r) throw new HttpError(404, table === 'seeds' ? 'That packet is gone.' : 'That sowing is gone.');
  return r;
}

/** What the packet says, for plants the guide doesn't know. */
function cleanDetails(d) {
  const o = { depth: num(d?.depth, 0, 50, 0.5), space: num(d?.space, 1, 2000), sprout: num(d?.sprout, 1, 365) };
  return Object.values(o).some((v) => v != null) ? o : null;
}
function cleanSeed(b, old = {}) {
  const name = 'name' in b ? text(b.name, 60) : old.name;
  if (!name) throw new HttpError(400, 'Give the seeds a name.');
  const guide = 'guide' in b ? guideId(b.guide) : name !== old.name ? findGuide(name)?.id ?? null : old.guide ?? null;
  return {
    name, guide,
    variety: 'variety' in b ? text(b.variety, 60) : old.variety ?? null,
    category: CATEGORIES.includes(b.category) ? b.category : GUIDE[guide]?.category || old.category || 'other',
    count: 'count' in b ? num(b.count, 0, 100000) : old.count ?? null,
    expires: 'expires' in b ? realDate(b.expires) : old.expires ?? null,
    notes: 'notes' in b ? text(b.notes, 500) : old.notes ?? null,
    details: 'details' in b ? cleanDetails(b.details) : parse(old.details, null),
  };
}

/** How good each month is for every plant in the guide, from the garden's own climate. Empty without a location. */
async function seasons(garden) {
  if (garden.lat == null) return {};
  let climate;
  try { climate = await getClimate(garden.lat, garden.lon); } catch { return {}; }
  const out = {};
  for (const g of Object.values(GUIDE)) {
    if (g.way === 'other') continue;
    try { out[g.id] = cropCalendar(g.key, climate).months.map((m) => m.sow || (m.indoors ? 'trays' : null)); } catch { /* not in the calendar */ }
  }
  return out;
}

seedsRouter.get('/seed-guide', (req, res) => {
  res.json({ guide: Object.values(GUIDE).map(({ id: gid, name, also, category, way, alt, depth, space, warm, days, weeks, years, light, soak, nick, cold, pond, save, tip }) => ({ id: gid, name, also, category, way, alt, depth, space, warm, days, weeks, years, light, soak, nick, cold, pond, save, tip })) });
});

seedsRouter.get('/gardens/:id/seeds', h(async (req, res) => {
  const g = gardenFor(req.params.id, req.user.id), today = localDate(g.timezone);
  res.json({
    today, season: req.query.brief ? {} : await seasons(g),
    seeds: all('SELECT * FROM seeds WHERE garden_id = ? ORDER BY created_at DESC, rowid DESC', g.id).map(seedOut),
    sowings: all("SELECT * FROM sowings WHERE garden_id = ? AND status = 'growing' ORDER BY sown_on, rowid", g.id).map((s) => sowingOut(s, today)),
    past: all("SELECT * FROM sowings WHERE garden_id = ? AND status <> 'growing' ORDER BY sown_on DESC, rowid DESC LIMIT 12", g.id).map((s) => sowingOut(s, today)),
  });
}));

seedsRouter.post('/gardens/:id/seeds', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id), s = cleanSeed(req.body), sid = id();
  if (one('SELECT COUNT(*) AS n FROM seeds WHERE garden_id = ?', g.id).n >= 300) throw new HttpError(400, 'Your seed box is full. Remove some packets first.');
  run('INSERT INTO seeds (id, garden_id, guide, name, variety, category, count, expires, notes, details) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    sid, g.id, s.guide, s.name, s.variety, s.category, s.count, s.expires, s.notes, s.details && JSON.stringify(s.details));
  res.json({ seed: seedOut(one('SELECT * FROM seeds WHERE id = ?', sid)) });
});

seedsRouter.patch('/seeds/:id', (req, res) => {
  const old = mine('seeds', req.params.id, req.user.id), s = cleanSeed(req.body, old);
  run('UPDATE seeds SET guide = ?, name = ?, variety = ?, category = ?, count = ?, expires = ?, notes = ?, details = ? WHERE id = ?',
    s.guide, s.name, s.variety, s.category, s.count, s.expires, s.notes, s.details && JSON.stringify(s.details), old.id);
  res.json({ seed: seedOut(one('SELECT * FROM seeds WHERE id = ?', old.id)) });
});

seedsRouter.delete('/seeds/:id', (req, res) => {
  run('DELETE FROM seeds WHERE id = ?', mine('seeds', req.params.id, req.user.id).id);
  res.json({ ok: true });
});

seedsRouter.post('/gardens/:id/sowings', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id), b = req.body, today = localDate(g.timezone);
  const seed = b.seed_id ? one('SELECT * FROM seeds WHERE id = ? AND garden_id = ?', String(b.seed_id), g.id) : null;
  if (b.seed_id && !seed) throw new HttpError(404, 'That packet is gone.');
  const guide = GUIDE[seed ? seed.guide : guideId(b.guide) || findGuide(b.name)?.id];
  const name = text(b.name, 60) || seed?.name || guide?.name.replace(/ \(.*/, '');
  if (!name) throw new HttpError(400, 'What did you sow?');
  if (one("SELECT COUNT(*) AS n FROM sowings WHERE garden_id = ? AND status = 'growing'", g.id).n >= 100) throw new HttpError(400, 'That’s a lot of seedlings. Finish some first.');
  const sown = b.sown_on ? realDate(b.sown_on) : today, count = num(b.count, 1, 10000), sid = id();
  if (!sown || sown > today) throw new HttpError(400, 'Pick today or an earlier day.');
  tx(() => {
    run('INSERT INTO sowings (id, garden_id, seed_id, guide, name, category, place, count, sown_on, details) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      sid, g.id, seed?.id ?? null, guide?.id ?? null, name, seed?.category || guide?.category || (CATEGORIES.includes(b.category) ? b.category : 'other'),
      b.place === 'ground' ? 'ground' : 'tray', count, sown, seed?.details ?? null);
    if (seed?.count != null && count) run('UPDATE seeds SET count = MAX(0, count - ?) WHERE id = ?', count, seed.id);
  });
  res.json({ sowing: sowingOut(one('SELECT * FROM sowings WHERE id = ?', sid), today) });
});

// Ticks off a step: sprouted, thinned, hardened, planted (with the new plant) or failed. "undo" takes the last one back.
const ORDER = ['sprouted', 'thinned', 'hardened'];
seedsRouter.patch('/sowings/:id', (req, res) => {
  const s = mine('sowings', req.params.id, req.user.id), { step, up: upNow, plant_id: pid } = req.body;
  const today = localDate(one('SELECT timezone FROM gardens WHERE id = ?', s.garden_id).timezone), done = parse(s.done, {});
  let { status, plant_id: plant, up } = s;
  if (step !== 'undo' && status !== 'growing') throw new HttpError(400, 'This sowing is already finished.');
  if (ORDER.includes(step)) {
    if (step !== 'sprouted' && !done.sprouted) throw new HttpError(400, 'They need to sprout first.');
    done[step] = today;
    if (step === 'sprouted') up = num(upNow, 0, 10000) ?? up;
  } else if (step === 'planted') {
    plant = pid ? one('SELECT id FROM plants WHERE id = ? AND garden_id = ?', String(pid), s.garden_id)?.id ?? null : null;
    status = 'planted'; done.planted = today;
  } else if (step === 'failed') status = 'failed';
  else if (step === 'undo') {
    if (status !== 'growing') { status = 'growing'; delete done.planted; }
    else delete done[ORDER.findLast((k) => done[k])];
  } else throw new HttpError(400, 'Unknown step.');
  run('UPDATE sowings SET done = ?, status = ?, plant_id = ?, up = ? WHERE id = ?', JSON.stringify(done), status, plant, up, s.id);
  res.json({ sowing: sowingOut(one('SELECT * FROM sowings WHERE id = ?', s.id), today) });
});

seedsRouter.delete('/sowings/:id', (req, res) => {
  run('DELETE FROM sowings WHERE id = ?', mine('sowings', req.params.id, req.user.id).id);
  res.json({ ok: true });
});

const TELL = {
  sprout: (n) => [`Look for ${n} sprouts`, 'They could be showing from today. Keep the soil damp, not soggy.'],
  late: (n) => [`No ${n} sprouts yet?`, 'They are later than usual. Open Seeds to see what might be wrong.'],
  thin: (n) => [`Thin your ${n} seedlings`, 'Keep the strongest and snip the rest, so they don’t compete.'],
  harden: (n) => [`Toughen up your ${n} seedlings`, 'Stand them outside for a little longer each day this week.'],
  plant: (n) => [`Your ${n} seedlings are ready`, 'Give them a place in your garden.'],
};
/** One reminder for each step, on its day. The scheduler calls this for every garden. */
export async function remindSowings(garden, today) {
  for (const row of all("SELECT * FROM sowings WHERE garden_id = ? AND status = 'growing'", garden.id)) {
    const s = sowingOut(row, today);
    if (!s.step || s.step.due > today) continue;
    const [title, body] = TELL[s.step.id](s.name);
    await notifyGarden(garden.id, { kind: 'task', title, body, url: '/seeds', dedupeKey: `seed:${s.id}:${s.step.id}:${s.step.due}` });
  }
}
