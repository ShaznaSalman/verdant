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

