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

