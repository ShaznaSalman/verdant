import crypto from 'node:crypto';
import express from 'express';
import { one, all, run, id, parse, tx } from './db.js';
import { gardenFor, HttpError, h } from './access.js';
import { getForecast, getSoil, searchPlaces, reversePlace } from './weather.js';
import { advisoriesForDisplay } from './scheduler.js';
import { notifyGarden } from './notify.js';
import { careSummary } from './progress.js';

export const gardensRouter = express.Router();

const SETTINGS = ['outdoor', 'balcony', 'indoor', 'greenhouse', 'mixed'];
const code = () => crypto.randomBytes(5).toString('base64url').toUpperCase().replace(/[^A-Z0-9]/g, 'X').slice(0, 7);

export function gardenOut(g) {
  return {
    id: g.id, name: g.name, setting: g.setting, lat: g.lat, lon: g.lon, location_name: g.location_name,
    timezone: g.timezone, soil_type: g.soil_type, soil: parse(g.soil_details, null), sun_exposure: g.sun_exposure,
    invite_code: g.invite_code, role: g.role, owner_id: g.owner_id, created_at: g.created_at,
  };
}

gardensRouter.get('/places', h(async (req, res) => {
  if (req.query.lat && req.query.lon) return res.json({ name: await reversePlace(req.query.lat, req.query.lon) });
  const q = String(req.query.q || '').trim();
  res.json({ results: q.length < 2 ? [] : await searchPlaces(q) });
}));

gardensRouter.get('/soil', h(async (req, res) => {
  const lat = Number(req.query.lat), lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new HttpError(400, 'lat and lon are needed.');
  res.json({ soil: await getSoil(lat, lon).catch(() => null) });
}));

gardensRouter.get('/gardens', (req, res) => {
  const rows = all(`SELECT g.*, m.role,
      (SELECT COUNT(*) FROM garden_members x WHERE x.garden_id = g.id) AS member_count,
      (SELECT COUNT(*) FROM plants p WHERE p.garden_id = g.id) AS plant_count
    FROM gardens g JOIN garden_members m ON m.garden_id = g.id WHERE m.user_id = ? ORDER BY g.created_at`, req.user.id);
  res.json({ gardens: rows.map((g) => ({ ...gardenOut(g), member_count: g.member_count, plant_count: g.plant_count })) });
});

function cleanGarden(body, existing = {}) {
  const out = {};
  if ('name' in body) { out.name = String(body.name || '').trim().slice(0, 60); if (!out.name) throw new HttpError(400, 'Give your garden a name.'); }
  if ('setting' in body) out.setting = SETTINGS.includes(body.setting) ? body.setting : 'outdoor';
  if ('lat' in body) out.lat = body.lat == null ? null : Number(body.lat);
  if ('lon' in body) out.lon = body.lon == null ? null : Number(body.lon);
  if ('location_name' in body) out.location_name = body.location_name ? String(body.location_name).slice(0, 120) : null;
  if ('soil_type' in body) out.soil_type = body.soil_type ? String(body.soil_type).slice(0, 40) : null;
  if ('soil' in body) out.soil_details = body.soil ? JSON.stringify(body.soil) : null;
  if ('sun_exposure' in body) out.sun_exposure = body.sun_exposure ? String(body.sun_exposure).slice(0, 40) : null;
  return { ...existing, ...out };
}

async function fillAuto(gardenId) {
  const g = one('SELECT * FROM gardens WHERE id = ?', gardenId);
  if (g.lat == null) return;
  const f = await getForecast(g.lat, g.lon).catch(() => null);
  if (f?.timezone) run('UPDATE gardens SET timezone = ? WHERE id = ?', f.timezone, gardenId);
  if (!g.soil_type && !g.soil_details) {
    const soil = await getSoil(g.lat, g.lon).catch(() => null);
    if (soil) run('UPDATE gardens SET soil_type = COALESCE(soil_type, ?), soil_details = ? WHERE id = ?', soil.type, JSON.stringify(soil), gardenId);
  }
}

gardensRouter.post('/gardens', h(async (req, res) => {
  const g = cleanGarden({ name: req.body.name, setting: req.body.setting || 'outdoor', ...req.body });
  const gid = id();
  tx(() => {
    run(`INSERT INTO gardens (id, name, owner_id, invite_code, setting, lat, lon, location_name, soil_type, soil_details, sun_exposure)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, gid, g.name, req.user.id, code(), g.setting, g.lat ?? null, g.lon ?? null,
      g.location_name ?? null, g.soil_type ?? null, g.soil_details ?? null, g.sun_exposure ?? null);
    run("INSERT INTO garden_members (garden_id, user_id, role) VALUES (?, ?, 'owner')", gid, req.user.id);
  });
  await fillAuto(gid);
  res.json({ garden: gardenOut(gardenFor(gid, req.user.id)) });
}));

gardensRouter.get('/gardens/:id', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  const members = all(`SELECT u.id, u.name, CASE WHEN u.is_guest = 1 THEN 'guest account' ELSE u.email END AS email, m.role, m.joined_at FROM garden_members m JOIN users u ON u.id = m.user_id
                       WHERE m.garden_id = ? ORDER BY m.joined_at`, g.id);
  res.json({ garden: gardenOut(g), members });
});

gardensRouter.patch('/gardens/:id', h(async (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  const n = cleanGarden(req.body, g);
  const moved = n.lat !== g.lat || n.lon !== g.lon;
  run(`UPDATE gardens SET name = ?, setting = ?, lat = ?, lon = ?, location_name = ?, soil_type = ?, soil_details = ?, sun_exposure = ? WHERE id = ?`,
    n.name, n.setting, n.lat, n.lon, n.location_name, n.soil_type, n.soil_details, n.sun_exposure, g.id);
  if (moved) await fillAuto(g.id);
  res.json({ garden: gardenOut(gardenFor(g.id, req.user.id)) });
}));

gardensRouter.delete('/gardens/:id', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  if (g.role !== 'owner') throw new HttpError(403, 'Only the owner can delete this garden.');
  run('DELETE FROM gardens WHERE id = ?', g.id);
  res.json({ ok: true });
});

gardensRouter.post('/gardens/join', h(async (req, res) => {
  const c = String(req.body.code || '').trim().toUpperCase();
  const g = one('SELECT * FROM gardens WHERE invite_code = ?', c);
  if (!g) throw new HttpError(404, 'That invite code didn’t match a garden. Check it and try again.');
  const already = one('SELECT 1 AS x FROM garden_members WHERE garden_id = ? AND user_id = ?', g.id, req.user.id);
  if (!already) {
    run("INSERT INTO garden_members (garden_id, user_id, role) VALUES (?, ?, 'member')", g.id, req.user.id);
    await notifyGarden(g.id, { kind: 'member', title: `${req.user.name} joined ${g.name}`, body: 'You can now care for the plants together.', url: `/garden` }, { exceptUser: req.user.id });
  }
  res.json({ garden: gardenOut(gardenFor(g.id, req.user.id)) });
}));

gardensRouter.post('/gardens/:id/invite/reset', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  if (g.role !== 'owner') throw new HttpError(403, 'Only the owner can change the invite code.');
  run('UPDATE gardens SET invite_code = ? WHERE id = ?', code(), g.id);
  res.json({ garden: gardenOut(gardenFor(g.id, req.user.id)) });
});

gardensRouter.delete('/gardens/:id/members/:userId', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  const self = req.params.userId === req.user.id;
  if (!self && g.role !== 'owner') throw new HttpError(403, 'Only the owner can remove people.');
  if (req.params.userId === g.owner_id) throw new HttpError(400, 'The owner can’t leave. Delete the garden instead.');
  run('DELETE FROM garden_members WHERE garden_id = ? AND user_id = ?', g.id, req.params.userId);
  res.json({ ok: true });
});

gardensRouter.get('/gardens/:id/weather', h(async (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  if (g.lat == null) return res.json({ forecast: null, advisories: [] });
  const forecast = await getForecast(g.lat, g.lon);
  const plants = all('SELECT * FROM plants WHERE garden_id = ?', g.id);
  res.json({ forecast, advisories: advisoriesForDisplay(g, forecast, plants) });
}));

gardensRouter.get('/gardens/:id/activity', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  const rows = all(`SELECT l.id, l.type, l.note, l.photo, l.created_at, p.id AS plant_id, p.nickname, p.photo AS plant_photo, u.name AS user_name
    FROM care_logs l JOIN plants p ON p.id = l.plant_id LEFT JOIN users u ON u.id = l.user_id
    WHERE p.garden_id = ? ORDER BY l.created_at DESC LIMIT 40`, g.id);
  res.json({ activity: rows });
});

export function gardenProgress(gardenId, days = 30) {
  days = Math.max(1, Math.min(365, days));
  const plants = all('SELECT category, status, created_at FROM plants WHERE garden_id = ?', gardenId);
  const tz = one('SELECT timezone FROM gardens WHERE id = ?', gardenId)?.timezone;
  const tasks = all(`SELECT t.next_due, t.active FROM care_tasks t JOIN plants p ON p.id = t.plant_id WHERE p.garden_id = ? AND t.active = 1`, gardenId);
  const nowIso = new Date().toISOString();
  const overdue = tasks.filter((t) => t.next_due < new Date(Date.now() - 86400000).toISOString()).length;
  const dueNow = tasks.filter((t) => t.next_due <= nowIso).length;
  const byCategory = {}, byStatus = {};
  for (const p of plants) { byCategory[p.category] = (byCategory[p.category] || 0) + 1; byStatus[p.status] = (byStatus[p.status] || 0) + 1; }
  const healthy = (byStatus.thriving || 0) + (byStatus.ok || 0);
  return {
    days, plantCount: plants.length, byCategory, byStatus,
    ...careSummary(gardenId, tz, days), overdue, dueNow,
    healthScore: plants.length ? Math.round((healthy / plants.length) * 100) : null,
    newPlants: plants.filter((p) => p.created_at >= new Date(Date.now() - days * 86400000).toISOString().replace('T', ' ').slice(0, 19)).length,
  };
}

gardensRouter.get('/gardens/:id/progress', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  res.json({ progress: gardenProgress(g.id, Number(req.query.days) || 30) });
});
