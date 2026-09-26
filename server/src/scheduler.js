// Background jobs: weather-aware care adjustments, weather alerts and care reminders.
import { remindSowings } from './seeds.js';
import { all, run, parse } from './db.js';
import { getForecast } from './weather.js';
import { notifyGarden, sendDigests } from './notify.js';
import { nineAm } from './care.js';
import { cleanupGuests } from './guest.js';
import { snapshotGarden, weekSummary } from './progress.js';

export function localNow(tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false,
  }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) % 24 };
}

const dayName = (iso, i) => (i === 0 ? 'today' : i === 1 ? 'tomorrow' : new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long' }));
const isOutdoor = (garden, p) => !p.indoor && garden.setting !== 'indoor';
const names = (ps) => ps.slice(0, 4).map((p) => p.nickname).join(', ') + (ps.length > 4 ? ` and ${ps.length - 4} more` : '');
const careOf = (p) => parse(p.profile, {}).care || {};

/** Weather advice for the next three days, specific to the plants in this garden. */
export function advisories(garden, forecast, plants) {
  if (!forecast) return [];
  const out = [];
  const outdoor = plants.filter((p) => isOutdoor(garden, p));
  forecast.daily.slice(0, 3).forEach((d, i) => {
    const when = dayName(d.date, i);
    const cold = outdoor.filter((p) => d.min <= (careOf(p).temperature?.min_c ?? 4) + 1);
    if (d.min <= 2 || cold.length) {
      out.push({ kind: 'frost', severity: d.min <= 0 ? 'high' : 'medium', date: d.date,
        title: `${d.min <= 0 ? 'Frost' : 'Cold night'} ${when}: ${Math.round(d.min)}°C`,
        body: cold.length ? `${names(cold)} could be harmed. Move pots indoors or cover beds with fleece before evening.` : 'Cover tender plants and move pots somewhere sheltered.',
        plants: cold.map((p) => p.id) });
    }
    const hot = outdoor.filter((p) => d.max > (careOf(p).temperature?.max_c ?? 35));
    if (d.max >= 35 || hot.length) {
      out.push({ kind: 'heat', severity: d.max >= 38 ? 'high' : 'medium', date: d.date,
        title: `Heat ${when}: up to ${Math.round(d.max)}°C`,
        body: `${hot.length ? names(hot) + ' may struggle. ' : ''}Water early in the morning, mulch the soil and give afternoon shade.`,
        plants: hot.map((p) => p.id) });
    }
    if (d.rain >= 20) {
      out.push({ kind: 'rain', severity: d.rain >= 40 ? 'high' : 'medium', date: d.date,
        title: `Heavy rain ${when}: ${Math.round(d.rain)} mm`,
        body: 'No need to water outdoor plants. Check that pots drain and lift saucers so roots don’t sit in water.',
        plants: outdoor.map((p) => p.id) });
    }
    if (d.wind >= 50) {
      out.push({ kind: 'wind', severity: d.wind >= 70 ? 'high' : 'medium', date: d.date,
        title: `Strong wind ${when}: ${Math.round(d.wind)} km/h`,
        body: 'Stake tall plants, tie in climbers and move light pots against a wall.', plants: outdoor.map((p) => p.id) });
    }
    const shadeLovers = outdoor.filter((p) => ['partial_shade', 'full_shade', 'bright_indirect', 'medium_indirect', 'low_light'].includes(careOf(p).light?.level));
    if (i === 0 && d.uv >= 9 && shadeLovers.length) {
      out.push({ kind: 'uv', severity: 'low', date: d.date, title: `Very strong sun today (UV ${Math.round(d.uv)})`,
        body: `${names(shadeLovers)} prefer shade. Give them cover at midday.`, plants: shadeLovers.map((p) => p.id) });
    }
  });
  const next5 = forecast.daily.slice(0, 5);
  const rain5 = next5.reduce((s, d) => s + (d.rain || 0), 0);
  const avgMax = next5.reduce((s, d) => s + d.max, 0) / next5.length;
  if (outdoor.length && rain5 < 2 && avgMax >= 27) {
    out.push({ kind: 'dry', severity: 'low', date: forecast.daily[0].date, title: 'A dry, warm spell is coming',
      body: `Barely any rain in the next 5 days and highs around ${Math.round(avgMax)}°C. Water deeply in the morning and mulch to keep moisture in.`,
      plants: outdoor.map((p) => p.id) });
  }
  return out;
}

/** One card per kind of warning (the earliest day), for showing in the app. */
export function advisoriesForDisplay(garden, forecast, plants) {
  const seen = new Set();
  return advisories(garden, forecast, plants).filter((a) => !seen.has(a.kind) && seen.add(a.kind));
}

/** Shifts watering for rain and heat. Returns human-readable changes. */
export function adjustForWeather(garden, forecast, plants) {
  if (!forecast) return [];
  const { date: today } = localNow(garden.timezone);
  const t = forecast.daily.find((d) => d.date === today) || forecast.daily[0];
  const tomorrow = forecast.daily[forecast.daily.indexOf(t) + 1];
  const byId = Object.fromEntries(plants.map((p) => [p.id, p]));
  const tasks = all(`SELECT t.* FROM care_tasks t JOIN plants p ON p.id = t.plant_id
    WHERE p.garden_id = ? AND t.active = 1 AND t.type = 'water' AND t.weather_aware = 1 AND (t.adjusted_on IS NULL OR t.adjusted_on <> ?)`, garden.id, today);
  const changes = { rain: [], heat: [] };
  const soon = (iso, hours) => new Date(iso).getTime() <= Date.now() + hours * 3600000;
  for (const task of tasks) {
    const p = byId[task.plant_id];
    if (!p || !isOutdoor(garden, p)) continue;
    const rainy = t.rain >= 5 || (t.rainChance >= 70 && t.rain >= 3);
    if (rainy && soon(task.next_due, 24) && tomorrow) {
      const note = `Rain expected today (${Math.round(t.rain)} mm), so watering moved to tomorrow.`;
      run('UPDATE care_tasks SET next_due = ?, adjusted_on = ?, adjusted_note = ? WHERE id = ?', nineAm(tomorrow.date, garden.timezone), today, note, task.id);
      changes.rain.push(p);
      continue;
    }
    const hotLimit = Math.max(32, (careOf(p).temperature?.ideal_max_c ?? 30) + 3);
    if (t.max >= hotLimit && !soon(task.next_due, 12) && soon(task.next_due, 72)) {
      const note = `Hot day (${Math.round(t.max)}°C), so watering moved earlier.`;
      run('UPDATE care_tasks SET next_due = ?, adjusted_on = ?, adjusted_note = ? WHERE id = ?', new Date().toISOString(), today, note, task.id);
      changes.heat.push(p);
    }
  }
  return changes;
}

async function gardenTick(garden) {
  const plants = all('SELECT * FROM plants WHERE garden_id = ?', garden.id);
  const { date, hour } = localNow(garden.timezone);
  if (hour >= 8) await remindSowings(garden, date); // seeds can be waiting before there is a single plant
  if (!plants.length) return;
  snapshotGarden(garden);
  let forecast = null;
  if (garden.lat != null) forecast = await getForecast(garden.lat, garden.lon).catch(() => null);

