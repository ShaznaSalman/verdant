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

export function addLog(plant, userId, { type, note, photo, data }) {
  if (!LOG_TYPES.includes(type)) throw new HttpError(400, 'Unknown entry type.');
  const task = one('SELECT * FROM care_tasks WHERE plant_id = ? AND type = ? AND active = 1 ORDER BY next_due LIMIT 1', plant.id, type);
  if (task) return { task: completeTask(task, userId, note, photo, data) };
  const lid = id();
  run('INSERT INTO care_logs (id, plant_id, user_id, type, note, photo, data) VALUES (?, ?, ?, ?, ?, ?, ?)', lid, plant.id, userId, type, note ?? null, photo ?? null, data ? JSON.stringify(data) : null);
  if (photo && (type === 'photo' || !plant.photo)) run('UPDATE plants SET photo = ? WHERE id = ?', photo, plant.id);
  return { log: one('SELECT * FROM care_logs WHERE id = ?', lid) };
}

plantsRouter.post('/plants/:id/logs', (req, res) => {
  const p = plantFor(req.params.id, req.user.id);
  const note = req.body.note ? String(req.body.note).slice(0, 2000) : null;
  const type = String(req.body.type || 'note');
  const data = type === 'harvest' ? harvestData(req.body) : null;
  res.json(addLog(p, req.user.id, { type, note, photo: safePhoto(req.body.photo), data }));
});

plantsRouter.delete('/logs/:id', (req, res) => {
  const l = one(`SELECT l.* FROM care_logs l JOIN plants p ON p.id = l.plant_id JOIN garden_members m ON m.garden_id = p.garden_id
                 WHERE l.id = ? AND m.user_id = ?`, req.params.id, req.user.id);
  if (!l) throw new HttpError(404, 'Entry not found.');
  run('DELETE FROM care_logs WHERE id = ?', l.id);
  res.json({ ok: true });
});

// --- care tasks ---
plantsRouter.get('/tasks', (req, res) => {
  const days = Math.min(60, Math.max(0, Number(req.query.days ?? 7)));
  const until = new Date(Date.now() + days * 86400000).toISOString();
  const gardenFilter = req.query.gardenId ? 'AND p.garden_id = ?' : '';
  const rows = all(`SELECT t.*, p.nickname, p.common_name, p.scientific_name, p.indoor, p.photo, p.category, p.garden_id, g.name AS garden_name,
      (SELECT u.name FROM care_logs l JOIN users u ON u.id = l.user_id WHERE l.plant_id = t.plant_id AND l.type = t.type ORDER BY l.created_at DESC LIMIT 1) AS last_by
    FROM care_tasks t JOIN plants p ON p.id = t.plant_id JOIN gardens g ON g.id = p.garden_id
    JOIN garden_members m ON m.garden_id = p.garden_id AND m.user_id = ?
    WHERE t.active = 1 AND t.next_due <= ? ${gardenFilter} ORDER BY t.next_due`, req.user.id, until, ...(req.query.gardenId ? [req.query.gardenId] : []));
  res.json({ tasks: rows.map(taskOut) });
});

plantsRouter.post('/plants/:id/tasks', (req, res) => {
  const p = plantFor(req.params.id, req.user.id);
  const g = one('SELECT timezone FROM gardens WHERE id = ?', p.garden_id);
  const type = TASK_TYPES[req.body.type] ? req.body.type : 'custom';
  const interval = Math.min(365, Math.max(1, Number(req.body.interval_days) || 7));
  const label = String(req.body.label || TASK_TYPES[type]).slice(0, 40);
  const due = req.body.next_due ? new Date(req.body.next_due).toISOString() : nineAm(localDate(g?.timezone, Number(req.body.in_days ?? 1)), g?.timezone);
  const tid = id();
  run('INSERT INTO care_tasks (id, plant_id, type, label, interval_days, next_due, weather_aware) VALUES (?, ?, ?, ?, ?, ?, ?)',
    tid, p.id, type, label, interval, due, type === 'water' && !p.indoor ? 1 : 0);
  res.json({ task: taskOut(one('SELECT * FROM care_tasks WHERE id = ?', tid)) });
});

plantsRouter.patch('/tasks/:id', (req, res) => {
  const t = taskFor(req.params.id, req.user.id);
  const n = {
    label: req.body.label != null ? String(req.body.label).slice(0, 40) : t.label,
    interval_days: req.body.interval_days != null ? Math.min(365, Math.max(1, Number(req.body.interval_days) || t.interval_days)) : t.interval_days,
    next_due: req.body.next_due ? new Date(req.body.next_due).toISOString() : t.next_due,
    active: req.body.active != null ? (req.body.active ? 1 : 0) : t.active,
    weather_aware: req.body.weather_aware != null ? (req.body.weather_aware ? 1 : 0) : t.weather_aware,
  };
  run('UPDATE care_tasks SET label = ?, interval_days = ?, next_due = ?, active = ?, weather_aware = ? WHERE id = ?',
    n.label, n.interval_days, n.next_due, n.active, n.weather_aware, t.id);
  res.json({ task: taskOut(one('SELECT * FROM care_tasks WHERE id = ?', t.id)) });
});

plantsRouter.post('/tasks/:id/complete', (req, res) => {
  const t = taskFor(req.params.id, req.user.id);
  res.json({ task: completeTask(t, req.user.id, req.body.note ? String(req.body.note).slice(0, 500) : null, safePhoto(req.body.photo), t.type === 'harvest' ? harvestData(req.body) : null) });
});

plantsRouter.post('/tasks/:id/snooze', (req, res) => {
  const t = taskFor(req.params.id, req.user.id);
  const days = Math.min(14, Math.max(1, Number(req.body.days) || 1));
  const g = one('SELECT timezone FROM gardens WHERE id = ?', t.garden_id);
  run('UPDATE care_tasks SET next_due = ?, notified_for = NULL WHERE id = ?', nineAm(localDate(g?.timezone, days), g?.timezone), t.id);
  res.json({ task: taskOut(one('SELECT * FROM care_tasks WHERE id = ?', t.id)) });
});

plantsRouter.delete('/tasks/:id', (req, res) => {
  const t = taskFor(req.params.id, req.user.id);
  run('DELETE FROM care_tasks WHERE id = ?', t.id);
  res.json({ ok: true });
});
