// Saved planting spots: the places in a garden, where they sit on the map and what grows there.
// A plant belongs to a spot by name (plants.spot), so typing a new spot on a plant creates the place too.
import express from 'express';
import { db, one, all, run, id, parse, tx } from './db.js';
import { gardenFor, HttpError, safePhoto } from './access.js';

export const spotsRouter = express.Router();
export const SPOT_KINDS = ['bed', 'raised', 'patio', 'indoor', 'greenhouse', 'lawn', 'rows', 'spiral', 'rockery', 'pergola', 'balcony', 'waterside',
  'windowbox', 'baskets', 'wall', 'berries', 'cactus', 'wildflower', 'vineyard', 'glade', 'roof', 'logs', 'terrarium', 'steps', 'lilypond', 'bowl'];
export const DECOR_KINDS = ['house', 'shed', 'appletree', 'blossom', 'pine', 'bush', 'sunflowers', 'pond', 'fountain', 'birdbath', 'path', 'fence', 'arch', 'bench', 'table', 'swing', 'lantern', 'beehive', 'gnome', 'scarecrow', 'barrow', 'can', 'mushrooms', 'cat', 'lilybowl', 'lotusurn',
  'stringlights', 'paperlanterns', 'starlights', 'lightcurtain', 'lighttree', 'jarlights', 'vesak', 'oillamp', 'firepit', 'bunting', 'birdhouse', 'well', 'picnic'];
const MOST = { spots: 80, decor: 200 }; // per garden
const LIGHTS = ['full_sun', 'partial_sun', 'partial_shade', 'full_shade'];
// The map is six areas, three across and two down. The home garden is 0 to 100 both ways, so x runs from -100 to 200 and y from 0 to 200.
const AREAS = [[0, 0], [0, 1], [1, 0], [-1, 0], [1, 1], [-1, 1]];
// Where new places appear in an area, as percentages. Chosen so the first eight don't overlap.
const PLACES = [[27, 37], [72, 35], [25, 66], [75, 64], [28, 91], [73, 90], [50, 51], [50, 78]];

const isNew = !one("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'spots'");
db.exec(`CREATE TABLE IF NOT EXISTS spots (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'bed',
  light TEXT,
  photo TEXT,
  check_id TEXT,
  score INTEGER,
  verdict TEXT,
  summary TEXT,
  x REAL NOT NULL,
  y REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS spots_garden ON spots(garden_id);`);
if (!all('PRAGMA table_info(spots)').some((c) => c.name === 'size')) db.exec('ALTER TABLE spots ADD COLUMN size REAL NOT NULL DEFAULT 1');
if (!all('PRAGMA table_info(spots)').some((c) => c.name === 'data')) db.exec('ALTER TABLE spots ADD COLUMN data TEXT'); // the fish in a pond

// Decorations: things on the map that nothing grows in. Every garden starts with a house and a pond.
const noDecor = !one("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'decor'");
db.exec(`CREATE TABLE IF NOT EXISTS decor (
  id TEXT PRIMARY KEY,
  garden_id TEXT NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  size REAL NOT NULL DEFAULT 1,
  flip INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS decor_garden ON decor(garden_id);
CREATE TRIGGER IF NOT EXISTS garden_decor AFTER INSERT ON gardens BEGIN
  INSERT INTO decor (id, garden_id, kind, x, y) VALUES (lower(hex(randomblob(10))), NEW.id, 'house', 50, 23), (lower(hex(randomblob(10))), NEW.id, 'pond', 68, 92);
END;`);
if (!all('PRAGMA table_info(decor)').some((c) => c.name === 'data')) db.exec('ALTER TABLE decor ADD COLUMN data TEXT'); // how a cat looks
if (noDecor) {
  db.exec(`INSERT INTO decor (id, garden_id, kind, x, y) SELECT lower(hex(randomblob(10))), id, 'house', 50, 23 FROM gardens;
    INSERT INTO decor (id, garden_id, kind, x, y) SELECT lower(hex(randomblob(10))), id, 'pond', 68, 92 FROM gardens g WHERE NOT EXISTS (SELECT 1 FROM spots s WHERE s.garden_id = g.id AND s.x > 48 AND s.y > 80);`);
}

// Ponds remember which fish swim in them and which flowers float there.
const PONDS = ['lilypond', 'waterside'], WATERY = ['pond', 'lilybowl', 'lotusurn'];
export const FISH_KINDS = ['goldfish', 'koi', 'shubunkin', 'fantail', 'guppy', 'barb', 'betta', 'catfish'];
export const FLOAT_KINDS = ['lilypink', 'lilywhite', 'lilyblue', 'lilyred', 'lotus', 'kumudu', 'hyacinth', 'lettuce'];
export function cleanPond(b) {
  const fish = {};
  let left = 14;
  for (const k of FISH_KINDS) { const n = Math.min(6, left, Math.max(0, Math.round(Number(b?.fish?.[k]) || 0))); if (n) { fish[k] = n; left -= n; } }
  return { fish, flowers: FLOAT_KINDS.filter((k) => Array.isArray(b?.flowers) && b.flowers.includes(k)) };
}
const spotOut = (s) => ({ ...s, data: parse(s.data, null) });

const within = (v, lo, hi, old) => (Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 10) / 10 : old);
const placed = (b, old = {}) => ({ x: within(b.x, -96, 196, old.x), y: within(b.y, 14, 198, old.y), size: within(b.size, 0.6, 1.8, old.size ?? 1) });
const clean = (v, n = 60) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
// Compared in JavaScript because SQLite only ignores case for English letters.
const byName = (gardenId, name) => all('SELECT * FROM spots WHERE garden_id = ?', gardenId).find((s) => s.name.toLowerCase() === name.toLowerCase()) || null;

export function guessKind(text, indoor) {
  const t = String(text || '').toLowerCase();
  if (/window ?box/.test(t)) return 'windowbox';
  if (/\b(water|lily|lotus|cement|stone|pedestal) (bowl|urn|tub|pot)|\burn\b/.test(t)) return 'bowl';
  if (/\bpond|lily pool|water garden|pokuna/.test(t)) return /edge|bank|side/.test(t) ? 'waterside' : 'lilypond';
  if (/hanging|basket/.test(t)) return 'baskets';
  if (/terrarium/.test(t)) return 'terrarium';
  if (/greenhouse|polytunnel|conservatory/.test(t)) return 'greenhouse';
  if (/vineyard/.test(t)) return 'vineyard';
  if (/(roof|rooftop) garden/.test(t)) return 'roof';
  if (/raised/.test(t)) return 'raised';
  if (/balcony|patio|deck|terrace|veranda|porch|paving|\bpots?\b|container|doorstep|roof/.test(t)) return 'patio';
  if (indoor || /window|sill|room|kitchen|bath|office|desk|shelf|hall|indoor|stairs/.test(t)) return 'indoor';
  if (/lawn|grass|orchard|yard|tree/.test(t)) return 'lawn';
  return 'bed';
}

function freePlace(gardenId) {
  const taken = all('SELECT x, y FROM spots WHERE garden_id = ? UNION ALL SELECT x, y FROM decor WHERE garden_id = ?', gardenId, gardenId);
  for (const [ax, ay] of AREAS) { // the home garden first, then the areas around it
    const free = PLACES.map(([x, y]) => [x + ax * 100, y + ay * 100]).find(([x, y]) => !taken.some((t) => Math.abs(t.x - x) < 14 && Math.abs(t.y - y) < 11));
    if (free) return free;
  }
  const n = taken.length; // Crowded: scatter them, and people can drag them apart.
  return [18 + ((n * 37) % 65), 40 + ((n * 23) % 55)];
}

function create(gardenId, s) {
  const at = placed(s), [fx, fy] = at.x == null || at.y == null ? freePlace(gardenId) : [at.x, at.y], sid = id();
  run(`INSERT INTO spots (id, garden_id, name, kind, light, photo, check_id, score, verdict, summary, x, y, size, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    sid, gardenId, s.name, SPOT_KINDS.includes(s.kind) ? s.kind : 'bed', LIGHTS.includes(s.light) ? s.light : null, s.photo ?? null, s.check_id ?? null, s.score ?? null, s.verdict ?? null, s.summary ?? null, fx, fy, at.size, s.data && PONDS.includes(s.kind) ? JSON.stringify(cleanPond(s.data)) : null);
  return one('SELECT * FROM spots WHERE id = ?', sid);
}

/** Makes sure a spot typed on a plant exists. Returns the saved spelling, so "back bed" joins "Back bed". */
export function ensureSpot(gardenId, name, indoor) {
  const n = clean(name);
  if (!n) return null;
  return (byName(gardenId, n) || create(gardenId, { name: n, kind: guessKind(n, indoor) })).name;
}

