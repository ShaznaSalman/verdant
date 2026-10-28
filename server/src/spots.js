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

export function uniqueName(gardenId, base) {
  if (!byName(gardenId, base)) return base;
  for (let i = 2; ; i++) if (!byName(gardenId, `${base} ${i}`)) return `${base} ${i}`;
}

/** Every finished spot check is kept as a place on the map. */
export function spotFromCheck(gardenId, { checkId, photos, intended, answers, result }) {
  const base = intended ? `${clean(intended, 40)} spot` : 'New spot';
  const kind = { ground: 'bed', raised_bed: 'raised', pot: 'patio', paving: 'patio' }[answers?.surface] || guessKind(result.observed?.surface);
  return create(gardenId, {
    name: uniqueName(gardenId, base[0].toUpperCase() + base.slice(1)), kind, light: result.observed?.light_estimate, photo: photos?.[0], check_id: checkId,
    score: Number.isFinite(result.suitability_score) ? Math.round(result.suitability_score) : null, verdict: result.verdict, summary: result.summary,
  });
}

// First run after this feature arrived: bring in the spots people had already typed or checked.
if (isNew) {
  tx(() => {
    for (const p of all("SELECT id, garden_id, spot, indoor FROM plants WHERE spot IS NOT NULL AND spot != '' ORDER BY created_at")) run('UPDATE plants SET spot = ? WHERE id = ?', ensureSpot(p.garden_id, p.spot, p.indoor), p.id);
    for (const r of all("SELECT r.* FROM ai_results r JOIN gardens g ON g.id = r.garden_id WHERE r.kind = 'site' ORDER BY r.created_at")) {
      const input = parse(r.input, {}) || {}, result = parse(r.result, null);
      if (result) spotFromCheck(r.garden_id, { checkId: r.id, photos: parse(r.photos, []), intended: input.intended, answers: input.answers, result });
    }
  });
}

function room(table, gardenId) {
  if (one(`SELECT COUNT(*) AS n FROM ${table} WHERE garden_id = ?`, gardenId).n >= MOST[table]) throw new HttpError(400, 'Your map is full. Remove something first.');
}

function spotFor(spotId, userId) {
  const s = one('SELECT s.* FROM spots s JOIN garden_members m ON m.garden_id = s.garden_id WHERE s.id = ? AND m.user_id = ?', spotId, userId);
  if (!s) throw new HttpError(404, 'Spot not found.');
  return s;
}

spotsRouter.get('/gardens/:id/spots', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  res.json({ spots: all('SELECT * FROM spots WHERE garden_id = ? ORDER BY created_at, rowid', g.id).map(spotOut) });
});

spotsRouter.post('/gardens/:id/spots', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  let name = clean(req.body.name);
  if (!name) throw new HttpError(400, 'Give the spot a name.');
  room('spots', g.id);
  if (req.body.auto) name = uniqueName(g.id, name); // dropped from the tray: "Flower bed", "Flower bed 2"
  if (byName(g.id, name)) throw new HttpError(409, `You already have a spot called “${name}”.`);
  res.json({ spot: spotOut(create(g.id, { name, kind: req.body.kind || guessKind(name), light: req.body.light, photo: safePhoto(req.body.photo), x: req.body.x, y: req.body.y, size: req.body.size, data: req.body.data })) });
});

spotsRouter.patch('/spots/:id', (req, res) => {
  const s = spotFor(req.params.id, req.user.id), b = req.body, n = { ...s };
  if ('name' in b) {
    n.name = clean(b.name);
    if (!n.name) throw new HttpError(400, 'Give the spot a name.');
    const same = byName(s.garden_id, n.name);
    if (same && same.id !== s.id) throw new HttpError(409, `You already have a spot called “${same.name}”.`);
  }
  if (SPOT_KINDS.includes(b.kind)) n.kind = b.kind;
  if ('light' in b) n.light = LIGHTS.includes(b.light) ? b.light : null;
  Object.assign(n, placed(b, s));
  if (b.data) n.data = PONDS.includes(n.kind) ? JSON.stringify(cleanPond(b.data)) : s.data;
  tx(() => {
    run('UPDATE spots SET name = ?, kind = ?, light = ?, x = ?, y = ?, size = ?, data = ? WHERE id = ?', n.name, n.kind, n.light, n.x, n.y, n.size, n.data, s.id);
    if (n.name !== s.name) run('UPDATE plants SET spot = ? WHERE garden_id = ? AND spot = ?', n.name, s.garden_id, s.name);
  });
  res.json({ spot: spotOut(one('SELECT * FROM spots WHERE id = ?', s.id)) });
});

// The plants stay: they just don't have a place any more.
spotsRouter.delete('/spots/:id', (req, res) => {
  const s = spotFor(req.params.id, req.user.id);
  tx(() => {
    run('UPDATE plants SET spot = NULL WHERE garden_id = ? AND spot = ?', s.garden_id, s.name);
    run('DELETE FROM spots WHERE id = ?', s.id);
  });
  res.json({ ok: true });
});

// ---- decorations
const decorOut = (d) => ({ ...d, flip: !!d.flip, data: parse(d.data, null) });
const CAT = { marks: ['plain', 'tabby', 'tuxedo', 'calico', 'points', 'spots'], wear: ['none', 'collar', 'bow', 'scarf', 'crown', 'hat', 'leaf'], roam: ['stay', 'near', 'far'] };
/** Keeps only what a cat can have, so nothing odd is shown to the other people in the garden. */
export function cleanCat(b) {
  const out = { name: clean(b?.name, 24) };
  for (const k of ['coat', 'eyes', 'tint']) if (/^#[0-9a-f]{6}$/i.test(b?.[k])) out[k] = b[k];
  for (const k of Object.keys(CAT)) if (CAT[k].includes(b?.[k])) out[k] = b[k];
  return out;
}
function decorFor(decorId, userId) {
  const d = one('SELECT d.* FROM decor d JOIN garden_members m ON m.garden_id = d.garden_id WHERE d.id = ? AND m.user_id = ?', decorId, userId);
  if (!d) throw new HttpError(404, 'That decoration is gone.');
  return d;
}

spotsRouter.get('/gardens/:id/decor', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id);
  res.json({ decor: all('SELECT * FROM decor WHERE garden_id = ? ORDER BY created_at, rowid', g.id).map(decorOut) });
});

spotsRouter.post('/gardens/:id/decor', (req, res) => {
  const g = gardenFor(req.params.id, req.user.id), b = req.body;
  if (!DECOR_KINDS.includes(b.kind)) throw new HttpError(400, 'Pick a decoration.');
  room('decor', g.id);
  const at = placed(b, { x: 50, y: 60 }), did = id();
  run('INSERT INTO decor (id, garden_id, kind, x, y, size, flip) VALUES (?, ?, ?, ?, ?, ?, ?)', did, g.id, b.kind, at.x, at.y, at.size, b.flip ? 1 : 0);
  res.json({ decor: decorOut(one('SELECT * FROM decor WHERE id = ?', did)) });
});

spotsRouter.patch('/decor/:id', (req, res) => {
  const d = decorFor(req.params.id, req.user.id), at = placed(req.body, d);
  const keep = d.kind === 'cat' ? cleanCat : WATERY.includes(d.kind) ? cleanPond : null;
  const data = keep && req.body.data ? JSON.stringify(keep(req.body.data)) : d.data;
  run('UPDATE decor SET x = ?, y = ?, size = ?, flip = ?, data = ? WHERE id = ?', at.x, at.y, at.size, ('flip' in req.body ? req.body.flip : d.flip) ? 1 : 0, data, d.id);
  res.json({ decor: decorOut(one('SELECT * FROM decor WHERE id = ?', d.id)) });
});

spotsRouter.delete('/decor/:id', (req, res) => {
  run('DELETE FROM decor WHERE id = ?', decorFor(req.params.id, req.user.id).id);
  res.json({ ok: true });
});
