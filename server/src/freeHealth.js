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

  if ((has('brown_spots') || has('brown_tips')) && highs != null && highs > tmax && !indoor) add('scorch', 2, `${Math.round(highs)}°C is above the ${tmax}°C it’s comfortable with`);
  if ((has('brown_spots') || has('yellow_leaves')) && shadeLover && !indoor) add('scorch', 1, 'it prefers shade or indirect light');
  if (has('wilting') && moisture === 'moist' && highs != null && highs > tmax) add('scorch', 1, 'it wilts in the heat even with moist soil');

  if (has('pale_leggy')) add('low_light', 2, 'pale, stretched growth that leans');
  if (has('no_flowers') && !shadeLover) add('low_light', 1, 'no flowers or fruit');
  if (has('slow_growth') && indoor && !shadeLover) add('low_light', 1, 'slow growth indoors for a plant that likes sun');

  if (has('yellow_lower')) add('hungry', 2, 'older, lower leaves turn yellow first');
  if (has('pale_leggy') || has('slow_growth')) add('hungry', 1, 'pale or slow growth');
  if ((sinceFeed == null && sincePlanted > feedEvery * 2) || sinceFeed > feedEvery * 2) add('hungry', 1, sinceFeed == null ? 'no feeding has been logged yet' : `last fed ${Math.round(sinceFeed)} days ago`);

  if (has('white_powder')) add('fungus', 3, 'a white powdery coating (powdery mildew)');
  if (has('brown_spots') && (rain >= 15 || moisture === 'soggy')) add('fungus', 2, 'spots after wet weather or soggy soil');
  else if (has('brown_spots')) add('fungus', 1, 'brown or black spots');

  if (has('mushy_stem')) add('rot', 4, 'a soft, dark stem base');
  if (has('wilting') && moisture === 'soggy' && has('yellow_leaves')) add('rot', 1, 'wilting and yellowing in wet soil');

  if (has('bugs')) add('pests', 3, 'bugs you can see');
  if (has('sticky')) add('pests', 2, 'sticky leaves (honeydew from aphids, scale or whitefly)');
  if (has('curling') && !has('bugs')) add('pests', 1, 'curled leaves (aphids and mites hide in them)');
  if (has('holes')) add('chewers', 3, 'holes in the leaves');

  if (!indoor && lows != null && lows < tmin && (has('brown_spots') || has('leaf_drop') || has('wilting'))) add('cold', 3, `nights down to ${Math.round(lows)}°C, below its ${tmin}°C limit`);
  if (has('leaf_drop') && !indoor && lows != null && lows < tmin + 3) add('cold', 1, 'leaf drop during cool nights');
  if (has('leaf_drop')) add(moisture === 'dry' ? 'underwatering' : moisture === 'soggy' ? 'overwatering' : 'low_light', 1, 'dropping leaves');

  if (has('brown_tips') && indoor && care.humidity?.level === 'high') add('dry_air', 2, 'it likes humid air and indoor air is often dry');

  const ranked = Object.entries(score).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const likely_causes = ranked.map(([k, pts]) => ({
    cause: CAUSES[k].cause,
    likelihood: pts >= 3 ? 'high' : pts >= 2 ? 'medium' : 'low',
    evidence: `Because ${[...new Set(why[k])].join('; ')}.`,
  }));
  const seen = new Set();
  const actions = ranked.slice(0, 3).flatMap(([k]) => CAUSES[k].actions)
    .filter(([a]) => !seen.has(a) && seen.add(a))
    .map(([action, when]) => ({ action, when }));

  let hp = 100 - symptoms.reduce((s, k) => s + SYMPTOMS[k].weight, 0);
  if (moisture === 'soggy') hp -= 5;
  if (has('wilting') && moisture === 'soggy') hp -= 15;
  hp = Math.max(10, Math.min(100, hp));
  const health = hp >= 85 ? 'thriving' : hp >= 65 ? 'okay' : hp >= 40 ? 'stressed' : 'sick';
  const urgent = has('mushy_stem') || (has('wilting') && moisture === 'soggy') || has('bugs') && has('sticky') || hp < 40;

  const observations = symptoms.map((s) => SYMPTOMS[s].label);
  if (moisture) observations.push(`Soil feels ${moisture}`);
  if (stats && stats.plantShare > 0.12) {
    const off = Math.round((stats.yellowOfPlant + stats.brownOfPlant) * 100);
    if (off >= 15) observations.push(`In the photo, about ${off}% of the leafy area looks yellow or brown (a rough colour reading)`);
    else observations.push('In the photo, the leaves look mostly green (a rough colour reading)');
  }
  if (sinceWater != null) observations.push(`Last watering logged ${Math.round(sinceWater) || 'less than 1'} day(s) ago`);

  const prev = all("SELECT data, created_at FROM care_logs WHERE plant_id = ? AND type = 'health' ORDER BY created_at DESC LIMIT 1", plant.id)[0];
  let growth_note = '';
  try {
    const p = prev?.data ? JSON.parse(prev.data) : null;
    if (p?.score != null) {
      const diff = hp - p.score;
      growth_note = `Last check (${prev.created_at.slice(0, 10)}) scored ${p.score}. ${diff > 5 ? 'It’s improving: keep going!' : diff < -5 ? 'It has slipped since then, so act on the steps above.' : 'About the same as last time.'}`;
    }
  } catch { /* ignore */ }

  const summary = !symptoms.length
    ? `${plant.nickname} looks healthy from what you’ve told me. Keep following its reminders.`
    : ranked.length
      ? `${plant.nickname} looks ${health}. The most likely cause is ${CAUSES[ranked[0][0]].cause.toLowerCase()}: ${CAUSES[ranked[0][0]].actions[0][0].charAt(0).toLowerCase()}${CAUSES[ranked[0][0]].actions[0][0].slice(1)}.`
      : `${plant.nickname} looks ${health}, but the signs don’t point to one clear cause. Watch it for a few days and check again.`;

  return {
    health, score: hp, summary, observations, likely_causes,
    actions: actions.length ? actions : [{ action: 'Keep following its care reminders', when: 'ongoing' }],
    urgent: !!urgent, growth_note, method: 'free',
  };
}
