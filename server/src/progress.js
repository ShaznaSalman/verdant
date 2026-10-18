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

  const plants = all('SELECT id, nickname, common_name, scientific_name, indoor, category, status, created_at, photo FROM plants WHERE garden_id = ?', g.id);
  const logs = all(`SELECT l.type, l.created_at, l.data, l.user_id, u.name AS user_name, p.nickname AS plant, p.id AS plant_id, p.category
                    FROM care_logs l JOIN plants p ON p.id = l.plant_id LEFT JOIN users u ON u.id = l.user_id
                    WHERE p.garden_id = ? ORDER BY l.created_at`, g.id);
  const withDay = logs.map((l) => ({ ...l, day: localDay(l.created_at, tz) }));
  const inRange = withDay.filter((l) => l.day >= from);

  // Daily series.
  const daily = [];
  for (let d = from; d <= today; d = addDays(d, 1)) daily.push({ date: d, care: 0, byType: {}, harvests: 0, grams: 0, items: 0, bunches: 0, notes: 0 });
  const byDay = Object.fromEntries(daily.map((d) => [d.date, d]));
  const byType = {};
  for (const l of inRange) {
    const d = byDay[l.day];
    if (!d) continue;
    if (CARE.includes(l.type)) {
      d.care++; d.byType[l.type] = (d.byType[l.type] || 0) + 1;
      byType[l.type] = (byType[l.type] || 0) + 1;
    } else if (['note', 'photo', 'bloom', 'health'].includes(l.type)) d.notes++;
    if (l.type === 'harvest') {
      d.harvests++;
      const h = parse(l.data, null);
      if (h?.unit === 'g') d.grams += h.amount; else if (h?.unit === 'kg') d.grams += h.amount * 1000;
      else if (h?.unit === 'bunches') d.bunches += h.amount; else if (h) d.items += h.amount;
    }
  }

  // Plants in the garden over time (plants that still exist, by the day they were added).
  const added = plants.map((p) => localDay(p.created_at, tz)).sort();
  for (const d of daily) d.plants = added.filter((a) => a <= d.date).length;

  // Health through the days: stored daily snapshots, with today live.
  const snaps = Object.fromEntries(all('SELECT * FROM garden_snapshots WHERE garden_id = ? AND day >= ?', g.id, from).map((s) => [s.day, s]));
  const live = {
    plants: plants.length,
    healthy: plants.filter((p) => ['thriving', 'ok'].includes(p.status)).length,
    attention: plants.filter((p) => p.status === 'needs_attention').length,
    sick: plants.filter((p) => p.status === 'sick').length,
  };
  snaps[today] = { day: today, ...live };
  for (const d of daily) {
    const s = snaps[d.date];
    d.health = s && s.plants ? Math.round((s.healthy / s.plants) * 100) : null;
  }

  // Per-plant health checks (scores over time).
  const checks = withDay.filter((l) => l.type === 'health');
  const plantHealth = plants.map((p) => {
    const mine = checks.filter((c) => c.plant_id === p.id).map((c) => ({ date: c.day, score: parse(c.data, {})?.score ?? null })).filter((c) => c.score != null);
    return { id: p.id, nickname: p.nickname, common_name: p.common_name, scientific_name: p.scientific_name, indoor: !!p.indoor, category: p.category, status: p.status, photo: p.photo, checks: mine.slice(-12) };
  }).sort((a, b) => ['sick', 'needs_attention', 'ok', 'dormant', 'thriving'].indexOf(a.status) - ['sick', 'needs_attention', 'ok', 'dormant', 'thriving'].indexOf(b.status));

  // Harvests in range.
  const harvestLogs = inRange.filter((l) => l.type === 'harvest').map((l) => ({ ...l, data: parse(l.data, null) }));
  const harvestByPlant = plants.map((p) => ({ id: p.id, nickname: p.nickname, category: p.category, ...harvestTotals(harvestLogs.filter((l) => l.plant_id === p.id)) }))
    .filter((h) => h.harvests > 0)
    .sort((a, b) => b.grams - a.grams || b.items + b.bunches - (a.items + a.bunches));
  const bucket = days <= 30 ? 'day' : days <= 90 ? 'week' : 'month';
  const keyOf = (day) => (bucket === 'day' ? day : bucket === 'month' ? day.slice(0, 7) : addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7)));
  const buckets = new Map();
  for (const d of daily) if (!buckets.has(keyOf(d.date))) buckets.set(keyOf(d.date), { key: keyOf(d.date), grams: 0, items: 0, bunches: 0, harvests: 0, care: 0 });
  for (const d of daily) { const b = buckets.get(keyOf(d.date)); b.care += d.care; }
  for (const l of harvestLogs) {
    const b = buckets.get(keyOf(l.day));
    if (!b) continue;
    b.harvests++;
    const h = l.data;
    if (h?.unit === 'g') b.grams += h.amount; else if (h?.unit === 'kg') b.grams += h.amount * 1000;
    else if (h?.unit === 'bunches') b.bunches += h.amount; else if (h) b.items += h.amount;
  }

  // Who did the work.
  const members = {};
  for (const l of inRange.filter((x) => CARE.includes(x.type))) {
    const k = l.user_id || 'unknown';
    members[k] ||= { name: l.user_name || 'Someone', count: 0 };
    members[k].count++;
  }

  const careDays = withDay.filter((l) => CARE.includes(l.type)).map((l) => l.day);
  const { current, best } = streaks(careDays, today);
  const careInRange = inRange.filter((l) => CARE.includes(l.type)).length;
  // The same-length period before, for "vs last period".
  const prevFrom = addDays(from, -days);
  const careBefore = withDay.filter((l) => CARE.includes(l.type) && l.day >= prevFrom && l.day < from).length;

  res.json({
    days, from, to: today, bucket,
    totals: {
      care: careInRange,
      careBefore,
      activeDays: new Set(inRange.filter((l) => CARE.includes(l.type)).map((l) => l.day)).size,
      streak: current,
      bestStreak: best,
      plants: plants.length,
      newPlants: plants.filter((p) => localDay(p.created_at, tz) >= from).length,
      health: live.plants ? Math.round((live.healthy / live.plants) * 100) : null,
      harvest: harvestTotals(harvestLogs),
    },
    daily,
    byType,
    harvestBuckets: [...buckets.values()],
    harvestByPlant,
    plantHealth,
    members: Object.values(members).sort((a, b) => b.count - a.count),
    milestones: milestones(logs, plants, tz).slice(0, 12),
  });
});

/** Totals for the weekly recap and the chat. */
/** Care in the last `days` local days: real care only, not notes, photos or "plant added". */
export function careSummary(gardenId, tz, days) {
  const today = todayIn(tz);
  const from = addDays(today, -(days - 1));
  const care = all(`SELECT l.type, l.created_at FROM care_logs l JOIN plants p ON p.id = l.plant_id WHERE p.garden_id = ? AND l.type IN (${CARE.map(() => '?').join(',')})`, gardenId, ...CARE)
    .map((l) => ({ type: l.type, day: localDay(l.created_at, tz) }));
  const recent = care.filter((l) => l.day >= from);
  const byType = {};
  for (const l of recent) byType[l.type] = (byType[l.type] || 0) + 1;
  return { careActions: recent.length, byType, activeDays: new Set(recent.map((l) => l.day)).size, streak: streaks(care.map((l) => l.day), today).current };
}

export function weekSummary(gardenId, tz) {
  const today = todayIn(tz);
  const from = addDays(today, -6);
  const logs = all(`SELECT l.type, l.created_at, l.data FROM care_logs l JOIN plants p ON p.id = l.plant_id WHERE p.garden_id = ? AND l.created_at >= datetime('now', '-8 days')`, gardenId)
    .map((l) => ({ ...l, day: localDay(l.created_at, tz), data: parse(l.data, null) }))
    .filter((l) => l.day >= from);
  const care = logs.filter((l) => CARE.includes(l.type));
  const allCare = all(`SELECT l.created_at FROM care_logs l JOIN plants p ON p.id = l.plant_id WHERE p.garden_id = ? AND l.type IN (${CARE.map(() => '?').join(',')})`, gardenId, ...CARE)
    .map((l) => localDay(l.created_at, tz));
  return {
    care: care.length,
    activeDays: new Set(care.map((l) => l.day)).size,
    harvest: harvestTotals(logs.filter((l) => l.type === 'harvest')),
    streak: streaks(allCare, today).current,
  };
}

