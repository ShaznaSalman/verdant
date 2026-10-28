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

