// No-key health check: the grower ticks what they see, and Verdant weighs that against the plant's
// needs, its watering and feeding history, the weather and rough photo colours.
// Returns the same shape as the Claude health check.
import { all } from './db.js';
import { photoStats } from './photoStats.js';

export const SYMPTOMS = {
  yellow_leaves: { label: 'Yellow leaves', weight: 12 },
  yellow_lower: { label: 'Only the older, lower leaves are yellow', weight: 8 },
  brown_tips: { label: 'Brown, crispy tips or edges', weight: 8 },
  brown_spots: { label: 'Brown or black spots', weight: 14 },
  wilting: { label: 'Wilting or drooping', weight: 15 },
  leaf_drop: { label: 'Dropping leaves', weight: 12 },
  pale_leggy: { label: 'Pale, stretched or leaning', weight: 8 },
  white_powder: { label: 'White powdery coating', weight: 14 },
  bugs: { label: 'Bugs I can see', weight: 15 },
  sticky: { label: 'Sticky leaves or sooty black film', weight: 10 },
  holes: { label: 'Holes or chewed leaves', weight: 10 },
  curling: { label: 'Curling or twisted leaves', weight: 9 },
  mushy_stem: { label: 'Soft, mushy or dark stem base', weight: 30 },
  no_flowers: { label: 'No flowers or fruit', weight: 5 },
  slow_growth: { label: 'Not growing', weight: 6 },
};

const CAUSES = {
  overwatering: { cause: 'Too much water', actions: [['Stop watering until the top 3–5 cm of soil is dry', 'today'], ['Check the pot drains freely; empty any saucer', 'today'], ['Water less often from now on', 'ongoing']] },
  underwatering: { cause: 'Not enough water', actions: [['Water slowly and deeply until it drains from the bottom', 'today'], ['Check the soil every couple of days and water when the top few cm are dry', 'ongoing']] },
  scorch: { cause: 'Too much sun or heat', actions: [['Give it shade in the afternoon, or move it out of the hottest sun', 'today'], ['Water early in the morning during hot spells', 'this_week']] },
  low_light: { cause: 'Not enough light', actions: [['Move it to a brighter spot, closer to a window or out of shade', 'this_week'], ['Turn the pot a quarter turn each week so it grows evenly', 'ongoing']] },
  hungry: { cause: 'Running low on nutrients', actions: [['Give a balanced liquid feed at half strength', 'this_week'], ['Feed regularly during the growing season', 'ongoing']] },
  fungus: { cause: 'Fungal disease', actions: [['Cut off the affected leaves and bin them (not the compost)', 'today'], ['Water the soil, not the leaves, and in the morning', 'ongoing'], ['Give it more space and airflow', 'this_week']] },
  rot: { cause: 'Root or stem rot', actions: [['Check the roots: healthy ones are firm and white; cut off brown, mushy ones', 'today'], ['Repot into fresh, well-draining mix in a pot with holes', 'today'], ['Water sparingly until it recovers', 'ongoing']] },
  pests: { cause: 'Pests', actions: [['Check under the leaves and along the stems; wipe or rinse pests off', 'today'], ['Spray with insecticidal soap or neem oil every 5–7 days, 3 times', 'this_week'], ['Keep it away from other plants until clear', 'this_week']] },
  chewers: { cause: 'Caterpillars, slugs or snails', actions: [['Look for them at dusk or under leaves and pick them off', 'today'], ['Use a slug barrier or a caterpillar spray (Bt) if it keeps happening', 'this_week']] },
  cold: { cause: 'Cold damage', actions: [['Move it somewhere sheltered or cover it with fleece on cold nights', 'today'], ['Don’t cut off damaged parts until the weather warms', 'ongoing']] },
  dry_air: { cause: 'Dry air', actions: [['Stand it on a tray of wet pebbles or group it with other plants', 'this_week'], ['Keep it away from heaters and air-conditioning', 'ongoing']] },
};

const daysSince = (iso) => (iso ? (Date.now() - new Date(iso.replace(' ', 'T') + (iso.endsWith('Z') ? '' : 'Z')).getTime()) / 86400000 : null);

export async function freeHealthCheck({ photos, plant, forecast, garden, answers = {} }) {
  const care = plant.profile?.care || {};
  const symptoms = (Array.isArray(answers.symptoms) ? answers.symptoms : []).filter((s) => SYMPTOMS[s]);
  const has = (s) => symptoms.includes(s);
  const moisture = ['dry', 'moist', 'soggy'].includes(answers.moisture) ? answers.moisture : null;
  const stats = photos?.[0] ? await photoStats(photos[0]) : null;

  const lastWater = all("SELECT created_at FROM care_logs WHERE plant_id = ? AND type = 'water' ORDER BY created_at DESC LIMIT 1", plant.id)[0]?.created_at;
  const lastFeed = all("SELECT created_at FROM care_logs WHERE plant_id = ? AND type = 'fertilize' ORDER BY created_at DESC LIMIT 1", plant.id)[0]?.created_at;
  const sinceWater = daysSince(lastWater);
  const sinceFeed = daysSince(lastFeed);
  const sincePlanted = daysSince(plant.created_at);
  const waterEvery = care.water?.interval_days || 3;
  const feedEvery = care.fertilizer?.interval_days || 30;
  const indoor = !!plant.indoor || garden?.setting === 'indoor';
  const days = forecast?.daily?.slice(0, 3) || [];
  const highs = days.length ? Math.max(...days.map((d) => d.max)) : null;
  const lows = days.length ? Math.min(...days.map((d) => d.min)) : null;
  const rain = days.length ? days.reduce((s, d) => s + (d.rain || 0), 0) : null;
  const tmax = care.temperature?.max_c ?? 33;
  const tmin = care.temperature?.min_c ?? 5;
  const shadeLover = ['bright_indirect', 'medium_indirect', 'low_light', 'partial_shade', 'full_shade'].includes(care.light?.level);

  // Score each possible cause from the evidence; keep the reasons for display.
  const score = {};
  const why = {};
  const pond = !!plant.profile?.aquatic; // wet roots are what it wants
  const add = (cause, pts, reason) => { if (pond && ['overwatering', 'rot'].includes(cause)) return; score[cause] = (score[cause] || 0) + pts; (why[cause] ||= []).push(reason); };

  if (moisture === 'soggy') add('overwatering', 2, 'the soil is soggy');
  if (has('wilting') && moisture === 'soggy') add('overwatering', 2, 'it wilts even though the soil is wet');
  if (has('yellow_leaves') && moisture !== 'dry') add('overwatering', 1, 'yellow leaves with soil that isn’t dry');
  if (sinceWater != null && sinceWater < waterEvery / 2 && moisture !== 'dry') add('overwatering', 1, `it was watered ${Math.round(sinceWater)} day(s) ago but likes water every ${waterEvery}`);
  if (!indoor && rain >= 25 && (has('yellow_leaves') || has('wilting'))) add('overwatering', 1, `${Math.round(rain)} mm of rain in the last few days`);

  if (moisture === 'dry') add('underwatering', 2, 'the soil is dry');
  if (has('wilting') && moisture === 'dry') add('underwatering', 2, 'it wilts and the soil is dry');
  if (has('brown_tips') && moisture !== 'soggy') add('underwatering', 1, 'crispy brown tips');
  if (has('curling') && moisture === 'dry') add('underwatering', 1, 'curling leaves in dry soil');
  if (sinceWater != null && sinceWater > waterEvery * 1.5) add('underwatering', 2, `the last watering logged was ${Math.round(sinceWater)} days ago (it likes every ${waterEvery})`);
  if (!indoor && highs != null && highs >= 32 && (has('wilting') || has('brown_tips'))) add('underwatering', 1, `highs of ${Math.round(highs)}°C dry the soil fast`);

