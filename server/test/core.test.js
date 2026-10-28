import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'verdant-test-'));
const { textureClass } = await import('../src/weather.js');
const { nineAm, defaultTasks } = await import('../src/care.js');
const { advisories } = await import('../src/scheduler.js');
const { isQuiet } = await import('../src/notify.js');

test('soil texture triangle', () => {
  assert.equal(textureClass(40, 40, 20), 'Loam');
  assert.equal(textureClass(90, 5, 5), 'Sand');
  assert.equal(textureClass(20, 20, 60), 'Clay');
  assert.equal(textureClass(18, 54, 28), 'Silty clay loam');
});

test('9am local time across timezones', () => {
  assert.equal(nineAm('2026-12-15', 'Asia/Colombo'), '2026-12-15T03:30:00.000Z');
  assert.equal(nineAm('2026-12-15', 'America/New_York'), '2026-12-15T14:00:00.000Z');
  assert.equal(nineAm('2026-12-15', 'Pacific/Auckland'), '2026-12-14T20:00:00.000Z');
});

test('default care schedule follows the profile', () => {
  const tasks = defaultTasks({ care: { water: { interval_days: 4 }, fertilizer: { interval_days: 21 } } }, 'herb', false, 'UTC');
  const water = tasks.find((t) => t.type === 'water');
  assert.equal(water.interval_days, 4);
  assert.equal(water.weather_aware, 1);
  assert.ok(tasks.some((t) => t.type === 'harvest'));
  const indoor = defaultTasks({}, 'houseplant', true, 'UTC');
  assert.equal(indoor.find((t) => t.type === 'water').weather_aware, 0);
  assert.ok(indoor.some((t) => t.type === 'rotate'));
});

const day = (date, o) => ({ date, min: 15, max: 25, rain: 0, rainChance: 0, uv: 5, wind: 10, ...o });
const garden = { id: 'g', setting: 'outdoor' };
const basil = { id: 'p1', nickname: 'Basil', indoor: 0, profile: JSON.stringify({ care: { temperature: { min_c: 10, max_c: 35 } } }) };
const fern = { id: 'p2', nickname: 'Fern', indoor: 1, profile: '{}' };

test('frost warning names the tender outdoor plants only', () => {
  const f = { daily: [day('2026-12-14', { min: 3 }), day('2026-12-15'), day('2026-12-16'), day('2026-12-17'), day('2026-12-18')] };
  const a = advisories(garden, f, [basil, fern]);
  const frost = a.find((x) => x.kind === 'frost');
  assert.ok(frost);
  assert.deepEqual(frost.plants, ['p1']);
  assert.match(frost.body, /Basil/);
});

test('heavy rain and dry spells', () => {
  const wet = { daily: [day('2026-12-14', { rain: 30 }), day('2026-12-15'), day('2026-12-16'), day('2026-12-17'), day('2026-12-18')] };
  assert.ok(advisories(garden, wet, [basil]).some((x) => x.kind === 'rain'));
  const dry = { daily: [1, 2, 3, 4, 5].map((i) => day(`2026-12-1${i}`, { max: 31 })) };
  assert.ok(advisories(garden, dry, [basil]).some((x) => x.kind === 'dry'));
  assert.equal(advisories({ ...garden, setting: 'indoor' }, dry, [basil]).length, 0);
});

test('quiet hours wrap past midnight', () => {
  const h = new Date().getUTCHours();
  assert.equal(isQuiet({ tz: 'UTC', quietStart: h, quietEnd: (h + 1) % 24 }), true);
  assert.equal(isQuiet({ tz: 'UTC', quietStart: (h + 1) % 24, quietEnd: (h + 2) % 24 }), false);
});

const { cropCalendar } = await import('../src/sowing.js');
const { harvestTotals, harvestData } = await import('../src/plants.js');

// Rough monthly normals: a London-like and a Kandy-like year.
const temperate = [4, 5, 7, 10, 13, 16, 18, 18, 15, 12, 7, 5].map((mean, month) => ({ month, mean, tmax: mean + 5, tmin: mean - 4, rain: 55 }));
const tropical = Array.from({ length: 12 }, (_, month) => ({ month, mean: 24, tmax: 29, tmin: 20, rain: 120 }));

test('sowing calendar follows the local climate', () => {
  const uk = cropCalendar('solanum lycopersicum', temperate);
  assert.equal(uk.months[0].sow, null, 'no outdoor tomatoes in a cold January');
  assert.ok(uk.months.some((m) => m.indoors), 'tomatoes start in trays somewhere in the year');
  assert.ok(uk.months[6].sow, 'July is warm enough');
  const lk = cropCalendar('solanum lycopersicum', tropical);
  assert.ok(lk.allYear, 'tomatoes grow all year in the tropics');
  assert.ok(lk.months.some((m) => m.harvest));
});

test('harvest amounts and totals', () => {
  assert.deepEqual(harvestData({ amount: '1.234', unit: 'kg' }), { amount: 1.23, unit: 'kg' });
  assert.equal(harvestData({ amount: -3, unit: 'g' }), null);
  assert.equal(harvestData({ amount: 2, unit: 'boxes' }).unit, 'items');
  const t = harvestTotals([
    { data: { amount: 500, unit: 'g' }, created_at: '2026-12-01 08:00:00' },
    { data: { amount: 1.2, unit: 'kg' }, created_at: '2026-12-05 08:00:00' },
    { data: { amount: 2, unit: 'bunches' }, created_at: '2026-12-03 08:00:00' },
    { data: null, created_at: '2026-11-30 08:00:00' },
  ]);
  assert.equal(t.grams, 1700);
  assert.equal(t.bunches, 2);
  assert.equal(t.harvests, 4);
  assert.equal(t.last, '2026-12-05 08:00:00');
});

test('spots are saved once, whatever the capitals, and checks become places', async () => {
  const { run, all } = await import('../src/db.js');
  const { ensureSpot, spotFromCheck, guessKind } = await import('../src/spots.js');
  run("INSERT INTO users (id, email, name, password_hash) VALUES ('su', 's@x', 'S', 'x')");
  run("INSERT INTO gardens (id, name, owner_id, invite_code) VALUES ('sg', 'G', 'su', 'SPOT')");
  assert.equal(ensureSpot('sg', 'Back bed'), 'Back bed');
  assert.equal(ensureSpot('sg', '  back  BED '), 'Back bed');
  const check = { checkId: 'c', photos: [], answers: { surface: 'raised_bed' }, result: { verdict: 'good', suitability_score: 71.6, observed: { light_estimate: 'full_sun' } } };
  assert.equal(spotFromCheck('sg', check).name, 'New spot');
  const b = spotFromCheck('sg', check);
  assert.equal(b.name, 'New spot 2'); assert.equal(b.kind, 'raised'); assert.equal(b.score, 72); assert.equal(b.light, 'full_sun');
  const spots = all("SELECT x, y FROM spots WHERE garden_id = 'sg'");
  assert.equal(new Set(spots.map((s) => `${s.x},${s.y}`)).size, 3);
  assert.deepEqual(all("SELECT kind FROM decor WHERE garden_id = 'sg' ORDER BY kind").map((d) => d.kind), ['house', 'pond']); // every garden starts with these
  const { uniqueName, SPOT_KINDS, DECOR_KINDS } = await import('../src/spots.js');
  assert.equal(uniqueName('sg', 'Flower bed'), 'Flower bed'); assert.equal(uniqueName('sg', 'back bed'), 'back bed 2');
  // The app and the server must agree on what can be placed.
  const { readFileSync } = await import('node:fs');
  const places = readFileSync(new URL('../../web/src/components/Places.jsx', import.meta.url), 'utf8'), decor = readFileSync(new URL('../../web/src/components/Decor.jsx', import.meta.url), 'utf8');
  assert.deepEqual([...places.matchAll(/(\w+): \{ label: '[^']+', like:/g)].map((m) => m[1]).sort(), [...SPOT_KINDS].sort());
  assert.deepEqual([...decor.matchAll(/^ {2}(\w+): \{ label:/gm)].map((m) => m[1]).sort(), [...DECOR_KINDS].sort());
  for (let i = 0; i < 12; i++) ensureSpot('sg', `Row ${i}`);
  const many = all("SELECT x, y FROM spots WHERE garden_id = 'sg'");
  assert.equal(new Set(many.map((s) => `${s.x},${s.y}`)).size, 15); // still no two in the same place
  assert.ok(many.some((s) => s.y > 100)); // and they spill into the next area
  const { cleanCat } = await import('../src/spots.js');
  assert.deepEqual(cleanCat({ name: '  Miso  ', coat: '#3a3236', eyes: 'red;}', marks: 'tuxedo', wear: 'cape', roam: 'far', extra: 1 }), { name: 'Miso', coat: '#3a3236', marks: 'tuxedo', roam: 'far' });
  assert.equal(guessKind('Window box'), 'windowbox');
  assert.equal(guessKind('Kitchen window'), 'indoor'); assert.equal(guessKind('Balcony pots'), 'patio'); assert.equal(guessKind('Potato patch'), 'bed');
});

test('seed guide is complete, seedlings move through their steps, and Fern answers', async () => {
  const { GUIDE, findGuide } = await import('../src/seedGuide.js');
  const { LIBRARY, lookupByName } = await import('../src/careLibrary.js');
  const { cropCalendar } = await import('../src/sowing.js');
  const { nextStep } = await import('../src/seeds.js');
  const { seedAnswer } = await import('../src/seedFern.js');
  for (const g of Object.values(GUIDE)) {
    assert.ok(LIBRARY[g.key], `${g.id} has care details`);
    if (g.way === 'other') { assert.ok(g.alt, g.id); continue; }
    assert.ok(g.days[0] < g.days[1] && g.warm[0] < g.warm[1] && g.depth >= 0 && g.space > 0 && g.save?.length > 20, g.id);
    assert.equal(findGuide(`${g.name} seeds`).id, g.id);
  }
  assert.ok(cropCalendar);
  assert.equal(findGuide('why didn’t my water melon sprout').id, 'watermelon');
  assert.equal(findGuide('karawila seeds').id, 'bittergourd');
  assert.ok(lookupByName('Sweet corn') && lookupByName('Basil'));
  const s = { guide: 'tomato', status: 'growing', place: 'tray', sown_on: '2026-03-01', done: {} };
  assert.equal(nextStep(s, '2026-03-02').due, '2026-03-06');
  assert.equal(nextStep(s, '2026-03-20').id, 'late');
  s.done.sprouted = '2026-03-08';
  assert.deepEqual(nextStep(s, '2026-03-09'), { id: 'thin', due: '2026-03-18' });
  s.done.thinned = '2026-03-18';
  assert.deepEqual(nextStep(s, '2026-03-19'), { id: 'harden', due: '2026-04-05' });
  s.done.hardened = '2026-04-05';
  assert.deepEqual(nextStep(s, '2026-04-06'), { id: 'plant', due: '2026-04-12' });
  const fern = (q) => seedAnswer(q, { id: 'none', timezone: 'UTC' });
  assert.match(fern('Why didn’t my chilli seeds sprout?'), /24–32°C/);
  assert.match(fern('How deep do I sow carrot seeds?'), /5 mm deep/);
  assert.match(fern('How do I save lotus seeds?'), /rattle/);
  assert.match(fern('How long do onion seeds last?'), /1 year/);
  assert.match(fern('can I grow mint from seed'), /isn’t usually grown from seed/);
  assert.match(fern('why are my seedlings leggy'), /more light/);
  for (const q of ['when should I sow tomato seeds', 'water the basil', 'what can I sow this month']) assert.equal(fern(q), null, q);
});
