import express from 'express';
import { one, all, run, id, parse, tx } from './db.js';
import { gardenFor, plantFor, taskFor, HttpError, h, safePhoto } from './access.js';
import { CATEGORIES, TASK_TYPES, defaultTasks, nextDueAfter, nineAm, localDate } from './care.js';
import { profileFromName, claudeEnabled } from './ai.js';
import { freeProfileFromName } from './freeId.js';
import { getForecast } from './weather.js';
import { ensureSpot } from './spots.js';

export const plantsRouter = express.Router();
const STATUSES = ['thriving', 'ok', 'needs_attention', 'sick', 'dormant'];

/** Adds up harvest logs: grams (g + kg), items and bunches, plus how many harvests and the last date. */
export function harvestTotals(rows) {
  const t = { grams: 0, items: 0, bunches: 0, harvests: rows.length, last: null };
  for (const r of rows) {
    const d = r.data;
    if (d?.unit === 'g') t.grams += d.amount;
    else if (d?.unit === 'kg') t.grams += d.amount * 1000;
    else if (d?.unit === 'bunches') t.bunches += d.amount;
    else if (d?.unit === 'items') t.items += d.amount;
    if (!t.last || r.created_at > t.last) t.last = r.created_at;
  }
  t.grams = Math.round(t.grams);
  return t;
}

export function plantOut(p) {
  const { profile, ...rest } = p;
  return { ...rest, indoor: !!p.indoor, profile: parse(profile, {}) };
}
const taskOut = (t) => ({ ...t, weather_aware: !!t.weather_aware, active: !!t.active });

function cleanPlant(body) {
  const out = {};
  const s = (v, n) => (v == null || v === '' ? null : String(v).trim().slice(0, n));
  if ('nickname' in body) { out.nickname = s(body.nickname, 60); if (!out.nickname) throw new HttpError(400, 'Give the plant a name.'); }
  if ('common_name' in body) out.common_name = s(body.common_name, 80);
  if ('scientific_name' in body) out.scientific_name = s(body.scientific_name, 120);
  if ('category' in body) out.category = CATEGORIES.includes(body.category) ? body.category : 'other';
  if ('photo' in body) out.photo = safePhoto(body.photo);
  if ('spot' in body) out.spot = s(body.spot, 60);
  if ('indoor' in body) out.indoor = body.indoor ? 1 : 0;
  if ('planted_on' in body) out.planted_on = s(body.planted_on, 10);
  if ('status' in body) out.status = STATUSES.includes(body.status) ? body.status : 'ok';
  if ('notes' in body) out.notes = s(body.notes, 2000);
  if ('profile' in body) out.profile = JSON.stringify(body.profile || {});
  return out;
}

function nextTaskSummary(plantIds) {
  if (!plantIds.length) return {};
  const rows = all(`SELECT * FROM care_tasks WHERE active = 1 AND plant_id IN (${plantIds.map(() => '?').join(',')}) ORDER BY next_due`, ...plantIds);
  const out = {};
  for (const t of rows) (out[t.plant_id] ||= []).push(taskOut(t));
  return out;
}

plantsRouter.get('/gardens/:id/plants', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  const cat = CATEGORIES.includes(req.query.category) ? req.query.category : null;
  const plants = all(`SELECT * FROM plants WHERE garden_id = ? ${cat ? 'AND category = ?' : ''} ORDER BY created_at DESC`, g.id, ...(cat ? [cat] : []));
  const tasks = nextTaskSummary(plants.map((p) => p.id));
  res.json({ plants: plants.map((p) => ({ ...plantOut(p), tasks: tasks[p.id] || [] })) });
});

plantsRouter.post('/gardens/:id/plants', h(async (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  const p = cleanPlant({ category: 'other', indoor: g.setting === 'indoor', ...req.body });
  if (!p.nickname) p.nickname = p.common_name || null;
  if (!p.nickname) throw new HttpError(400, 'Give the plant a name.');
  let profile = parse(p.profile, {});
  // Added by hand with only a name: ask the expert to fill in the care profile.
  if (!profile.care && req.body.autoProfile && (p.common_name || p.nickname)) {
    try {
      const forecast = g.lat != null ? await getForecast(g.lat, g.lon).catch(() => null) : null;
      const ai = claudeEnabled()
        ? await profileFromName({ name: p.common_name || p.nickname, garden: g, forecast })
        : freeProfileFromName(p.common_name || p.nickname, { forecast, indoor: !!p.indoor });
      if (!ai) throw new Error('not in the care library');
      const { common_name, scientific_name, family, category, ...rest } = ai;
      if (!claudeEnabled()) rest.about = rest.about || 'Care guide from Verdant’s plant library. Add a Claude key for guides written for your exact plant and climate.';
      profile = { ...rest, family };
      p.common_name ||= common_name;
      p.scientific_name ||= scientific_name;
      if (!req.body.category) p.category = category;
    } catch (e) { console.warn('auto profile failed:', e.message); }
  }
  const pid = id();
  if (p.spot) p.spot = ensureSpot(g.id, p.spot, p.indoor);
  const tasks = defaultTasks(profile, p.category, !!p.indoor, g.timezone);
  tx(() => {
    run(`INSERT INTO plants (id, garden_id, created_by, nickname, common_name, scientific_name, category, photo, spot, indoor, planted_on, status, notes, profile)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, pid, g.id, req.user.id, p.nickname, p.common_name ?? null, p.scientific_name ?? null,
      p.category, p.photo ?? null, p.spot ?? null, p.indoor ?? 0, p.planted_on ?? localDate(g.timezone), p.status ?? 'thriving', p.notes ?? null, JSON.stringify(profile));
    for (const t of tasks) {
      run('INSERT INTO care_tasks (id, plant_id, type, label, interval_days, next_due, weather_aware) VALUES (?, ?, ?, ?, ?, ?, ?)',
        id(), pid, t.type, t.label, t.interval_days, t.next_due, t.weather_aware);
    }
    run("INSERT INTO care_logs (id, plant_id, user_id, type, note, photo) VALUES (?, ?, ?, 'added', ?, ?)", id(), pid, req.user.id, `Added ${p.nickname} to ${g.name}`, p.photo ?? null);
    if (req.body.identificationId) run('UPDATE ai_results SET plant_id = ? WHERE id = ? AND user_id = ?', pid, req.body.identificationId, req.user.id);
  });
  res.json({ plant: plantOut(one('SELECT * FROM plants WHERE id = ?', pid)) });
}));

plantsRouter.get('/plants/:id', (req, res) => {
  const p = plantFor(req.params.id, req.user.id);
  const tasks = all('SELECT * FROM care_tasks WHERE plant_id = ? ORDER BY active DESC, next_due', p.id).map(taskOut);
  const logs = all(`SELECT l.*, u.name AS user_name FROM care_logs l LEFT JOIN users u ON u.id = l.user_id
                    WHERE l.plant_id = ? ORDER BY l.created_at DESC LIMIT 100`, p.id).map((l) => ({ ...l, data: parse(l.data, null) }));
  const harvests = logs.filter((l) => l.type === 'harvest');
  res.json({ plant: plantOut(p), tasks, logs, harvest: harvestTotals(all("SELECT data, created_at FROM care_logs WHERE plant_id = ? AND type = 'harvest'", p.id).map((l) => ({ ...l, data: parse(l.data, null) }))), harvestCount: harvests.length });
});

plantsRouter.patch('/plants/:id', (req, res) => {
  const p = plantFor(req.params.id, req.user.id);
  const n = cleanPlant(req.body);
  if (n.spot) n.spot = ensureSpot(p.garden_id, n.spot, n.indoor ?? p.indoor);
  const keys = Object.keys(n);
  if (keys.length) run(`UPDATE plants SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...keys.map((k) => n[k]), p.id);
  if ('indoor' in n) run("UPDATE care_tasks SET weather_aware = ? WHERE plant_id = ? AND type = 'water'", n.indoor ? 0 : 1, p.id);
  res.json({ plant: plantOut(one('SELECT * FROM plants WHERE id = ?', p.id)) });
});

plantsRouter.delete('/plants/:id', (req, res) => {
  const p = plantFor(req.params.id, req.user.id);
  run('DELETE FROM plants WHERE id = ?', p.id);
  res.json({ ok: true });
});

// --- journal & care logs ---
export const LOG_TYPES = [...Object.keys(TASK_TYPES), 'note', 'photo', 'health', 'added', 'bloom', 'planted'];

export function completeTask(task, userId, note = null, photo = null, data = null) {
  const g = one('SELECT timezone FROM gardens WHERE id = (SELECT garden_id FROM plants WHERE id = ?)', task.plant_id);
  tx(() => {
    run('UPDATE care_tasks SET last_done = ?, next_due = ?, adjusted_note = NULL, notified_for = NULL WHERE id = ?',
      new Date().toISOString(), nextDueAfter(task.interval_days, g?.timezone), task.id);
    run('INSERT INTO care_logs (id, plant_id, user_id, type, note, photo, data) VALUES (?, ?, ?, ?, ?, ?, ?)', id(), task.plant_id, userId, task.type, note, photo, data ? JSON.stringify(data) : null);
  });
  return taskOut(one('SELECT * FROM care_tasks WHERE id = ?', task.id));
}

export const HARVEST_UNITS = ['g', 'kg', 'items', 'bunches'];
/** Validates a harvest amount: { amount, unit } or null. */
export function harvestData(body) {
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) return null;
  const unit = HARVEST_UNITS.includes(body.unit) ? body.unit : 'items';
  return { amount: Math.round(amount * 100) / 100, unit };
}

