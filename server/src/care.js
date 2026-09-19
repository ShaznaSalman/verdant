export const CATEGORIES = ['vegetable', 'fruit', 'herb', 'flower', 'houseplant', 'succulent', 'tree', 'grass', 'other'];

export const TASK_TYPES = {
  water: 'Water', fertilize: 'Feed', prune: 'Prune', repot: 'Repot', mist: 'Mist',
  rotate: 'Rotate', harvest: 'Harvest', pest_check: 'Check for pests', custom: 'Care',
};

const clampDays = (n, lo, hi, dflt) => {
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? Math.min(hi, Math.max(lo, Math.round(v))) : dflt;
};

export function addDays(date, days) {
  const d = new Date(date);
  d.setTime(d.getTime() + days * 86400000);
  return d.toISOString();
}

// The garden's local calendar date, `offset` days from today.
export function localDate(tz, offset = 0) {
  const d = new Date(Date.now() + offset * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

// 09:00 on a local date in the garden's timezone, as a UTC ISO string.
export function nineAm(dateStr, tz) {
  const guess = new Date(`${dateStr}T09:00:00Z`);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(guess).map((x) => [x.type, x.value]));
  // What the wall clock shows at `guess`, read as if it were UTC; the difference is the zone's offset.
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
  return new Date(guess.getTime() - (wall - guess.getTime())).toISOString();
}

// Next due time after completing a task now.
export const nextDueAfter = (intervalDays, tz) => nineAm(localDate(tz, intervalDays), tz);

// Builds the starting care schedule for a plant from its care profile.
export function defaultTasks(profile = {}, category = 'other', indoor = false, tz = 'UTC') {
  const care = profile.care || {};
  const at = (days) => nineAm(localDate(tz, Math.max(1, days)), tz);
  const tasks = [];
  const water = clampDays(care.water?.interval_days, 1, 60, category === 'succulent' ? 14 : 3);
  tasks.push({ type: 'water', interval_days: water, next_due: at(Math.min(water, 1)), weather_aware: indoor ? 0 : 1 });
  const floats = profile.aquatic && care.fertilizer?.type === 'Nothing';
  const feed = clampDays(care.fertilizer?.interval_days, 7, 180, category === 'succulent' ? 60 : 30);
  if (!floats) tasks.push({ type: 'fertilize', interval_days: feed, next_due: at(Math.min(feed, 7)), weather_aware: 0 });
  tasks.push({ type: 'pest_check', interval_days: 14, next_due: at(7), weather_aware: 0 });
  if (indoor && category !== 'succulent' && (care.humidity?.level === 'high')) {
    tasks.push({ type: 'mist', interval_days: 3, next_due: at(2), weather_aware: 0 });
  }
  if (indoor) tasks.push({ type: 'rotate', interval_days: 14, next_due: at(10), weather_aware: 0 });
  if (['vegetable', 'fruit', 'herb'].includes(category)) {
    const d = Number(profile.growth?.days_to_maturity);
    if (category === 'herb') tasks.push({ type: 'harvest', interval_days: 7, next_due: at(14), weather_aware: 0 });
    else if (Number.isFinite(d) && d > 0) tasks.push({ type: 'harvest', interval_days: 7, next_due: at(Math.min(d, 365)), weather_aware: 0 });
  }
  return tasks.map((t) => ({ ...t, label: profile.aquatic && t.type === 'water' ? 'Top up the water' : TASK_TYPES[t.type] }));
}
