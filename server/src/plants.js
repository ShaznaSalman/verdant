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

