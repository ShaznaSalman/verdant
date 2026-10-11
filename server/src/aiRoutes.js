import { spotFromCheck } from './spots.js';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { one, all, run, id, parse, UPLOAD_DIR } from './db.js';
import { gardenFor, plantFor, HttpError, h, safePhoto } from './access.js';
import { identifyPlant, checkSite, checkHealth, claudeEnabled } from './ai.js';
import { freeSiteCheck } from './freeSite.js';
import { freeHealthCheck } from './freeHealth.js';
import { getForecast } from './weather.js';
import { addLog } from './plants.js';

export const aiRouter = express.Router();

// --- photo uploads ---
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const ext = { 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' }[file.mimetype] || '.jpg';
      cb(null, `${id()}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 4 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)),
});

aiRouter.post('/uploads', upload.array('photos', 4), (req, res) => {
  if (!req.files?.length) throw new HttpError(400, 'Add a JPG, PNG or WebP photo.');
  res.json({ photos: req.files.map((f) => f.filename) });
});

function checkPhotos(list, max = 3, optional = false) {
  const raw = (Array.isArray(list) ? list : []).slice(0, max);
  const photos = raw.map(safePhoto).filter(Boolean);
  if (photos.length !== raw.length || (!photos.length && !optional)) throw new HttpError(400, 'Add at least one photo.');
  for (const p of photos) if (!fs.existsSync(path.join(UPLOAD_DIR, p))) throw new HttpError(400, 'A photo is missing. Upload it again.');
  return photos;
}

const cleanAnswers = (a, allowed) => Object.fromEntries(Object.entries(allowed).map(([k, opts]) => [k, opts.includes(a?.[k]) ? a[k] : null]));

// Simple per-user limit on AI calls, so one account can't run up the bill.
const usage = new Map();
export function aiLimit(req, res, next) {
  const max = Number(process.env.AI_CALLS_PER_HOUR || 40);
  const now = Date.now();
  const list = (usage.get(req.user.id) || []).filter((t) => now - t < 3600000);
  if (list.length >= max) return res.status(429).json({ error: 'You’ve used the plant expert a lot this hour. Take a break and try again soon.' });
  list.push(now);
  usage.set(req.user.id, list);
  next();
}

async function contextFor(gardenId, userId) {
  if (!gardenId) return { garden: null, forecast: null };
  const garden = gardenFor(gardenId, userId);
  const forecast = garden.lat != null ? await getForecast(garden.lat, garden.lon).catch(() => null) : null;
  return { garden, forecast };
}

function save(userId, kind, { gardenId = null, plantId = null, photos, input = null, result }) {
  const rid = id();
  run('INSERT INTO ai_results (id, user_id, garden_id, plant_id, kind, photos, input, result) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    rid, userId, gardenId, plantId, kind, JSON.stringify(photos), input ? JSON.stringify(input) : null, JSON.stringify(result));
  return rid;
}

aiRouter.post('/ai/identify', aiLimit, h(async (req, res) => {
  const photos = checkPhotos(req.body.photos);
  const { garden, forecast } = await contextFor(req.body.gardenId, req.user.id);
  const note = req.body.note ? String(req.body.note).slice(0, 300) : null;
  const result = await identifyPlant({ photos, garden, forecast, note });
  const rid = save(req.user.id, 'identify', { gardenId: garden?.id, photos, input: { note }, result });
  res.json({ id: rid, photos, result });
}));

aiRouter.post('/ai/site-check', aiLimit, h(async (req, res) => {
  const photos = checkPhotos(req.body.photos);
  const { garden, forecast } = await contextFor(req.body.gardenId, req.user.id);
  let plant = null;
  if (req.body.plantId) {
    const p = plantFor(req.body.plantId, req.user.id);
    plant = { ...p, profile: parse(p.profile, {}) };
  }
  const intended = req.body.intended ? String(req.body.intended).slice(0, 120) : null;
  const note = req.body.note ? String(req.body.note).slice(0, 300) : null;
  const answers = cleanAnswers(req.body.answers, { sun: ['lt2', '2to4', '4to6', '6plus'], surface: ['ground', 'raised_bed', 'pot', 'paving'], drainage: ['fast', 'ok', 'slow'] });
  const result = claudeEnabled()
    ? await checkSite({ photos, garden, forecast, plant, intended, note })
    : await freeSiteCheck({ photos, garden, forecast, plant, intended, answers });
  const rid = save(req.user.id, 'site', { gardenId: garden?.id, plantId: plant?.id, photos, input: { intended: intended || plant?.nickname || null, note, answers }, result });
  const spot = garden ? spotFromCheck(garden.id, { checkId: rid, photos, intended: intended || plant?.nickname, answers, result }) : null;
  res.json({ id: rid, photos, result, spot });
}));

aiRouter.post('/plants/:id/health-check', aiLimit, h(async (req, res) => {
  const p = plantFor(req.params.id, req.user.id);
  const free = !claudeEnabled();
  const photos = checkPhotos(req.body.photos, 3, free);
  const { garden, forecast } = await contextFor(p.garden_id, req.user.id);
  const logs = all('SELECT type, note, created_at FROM care_logs WHERE plant_id = ? ORDER BY created_at DESC LIMIT 25', p.id);
  const history = logs.map((l) => `${l.created_at.slice(0, 10)} ${l.type}${l.note ? `: ${l.note}` : ''}`).join('\n');
  const plant = { ...p, profile: parse(p.profile, {}) };
  const result = free
    ? await freeHealthCheck({ photos, plant, garden, forecast, answers: { symptoms: Array.isArray(req.body.symptoms) ? req.body.symptoms.slice(0, 20) : [], moisture: req.body.moisture } })
    : await checkHealth({ photos, plant, garden, forecast, history });
  const status = { thriving: 'thriving', okay: 'ok', stressed: 'needs_attention', sick: 'sick' }[result.health] || 'ok';
  run('UPDATE plants SET status = ? WHERE id = ?', status, p.id);
  addLog(p, req.user.id, { type: 'health', note: result.summary, photo: photos[0] || null, data: result });
  save(req.user.id, 'health', { gardenId: p.garden_id, plantId: p.id, photos, result });
  res.json({ photos, result, status });
}));

aiRouter.get('/ai/history', (req, res) => {
  const kind = ['identify', 'site', 'health'].includes(req.query.kind) ? req.query.kind : null;
  const rows = all(`SELECT * FROM ai_results WHERE user_id = ? ${kind ? 'AND kind = ?' : ''} ORDER BY created_at DESC LIMIT 30`, req.user.id, ...(kind ? [kind] : []));
  res.json({ items: rows.map((r) => ({ ...r, photos: parse(r.photos, []), input: parse(r.input, null), result: parse(r.result, {}) })) });
});

aiRouter.get('/ai/history/:id', (req, res) => {
  const r = one(`SELECT * FROM ai_results WHERE id = ? AND (user_id = ? OR id IN (SELECT s.check_id FROM spots s JOIN garden_members m ON m.garden_id = s.garden_id WHERE m.user_id = ?))`, req.params.id, req.user.id, req.user.id);
  if (!r) throw new HttpError(404, 'Not found.');
  res.json({ item: { ...r, photos: parse(r.photos, []), input: parse(r.input, null), result: parse(r.result, {}) } });
});
