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

