// No-key spot check: scores a planting spot from the grower's answers (sun, surface, drainage),
// rough photo brightness, the area's soil (SoilGrids) and the forecast, against each plant's needs.
// Returns the same shape as the Claude spot check, so the page renders it the same way.
import { LIBRARY, NAMES, lookupByName } from './careLibrary.js';
import { photoStats } from './photoStats.js';

const SUN_HOURS = { lt2: 1, '2to4': 3, '4to6': 5, '6plus': 7 };
const SHADE_LOVERS = ['bright_indirect', 'medium_indirect', 'low_light', 'partial_shade', 'full_shade'];
const SURFACE_LABEL = { ground: 'Garden bed (in the ground)', raised_bed: 'Raised bed', pot: 'Pot or container', paving: 'Paving or hard ground' };
const title = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/** Turns a plant's saved profile or a library entry into one shape of needs. */
function needsFrom({ name, profile, entry }) {
  if (profile?.care) {
    const c = profile.care;
    return {
      name, category: profile.category || 'other',
      light: c.light?.level || 'full_sun', hours: c.light?.hours_min ?? 4,
      tmin: c.temperature?.min_c ?? 5, idealMin: c.temperature?.ideal_min_c ?? 15, idealMax: c.temperature?.ideal_max_c ?? 28, tmax: c.temperature?.max_c ?? 33,
      soils: c.soil?.types || ['loam'], ph: [c.soil?.ph_min ?? 6, c.soil?.ph_max ?? 7.5], water: c.water?.interval_days ?? 3, aquatic: !!profile.aquatic,
    };
  }
  const [tmin, idealMin, idealMax, tmax] = entry.t;
  return { name, category: entry.category, light: entry.light, hours: entry.hours, tmin, idealMin, idealMax, tmax, soils: entry.soil, ph: entry.ph, water: entry.water, aquatic: !!entry.aquatic };
}

/** Each factor: { factor, status: good|warning|bad, detail, fix? } */
function assess(need, spot) {
  const out = [];
  const add = (factor, status, detail, fix) => out.push({ factor, status, detail, fix });
  const h = spot.hours;

  // Light
  if (SHADE_LOVERS.includes(need.light)) {
    if (h >= 6) add('light', spot.indoor ? 'warning' : 'bad', `About ${h} h of direct sun is too harsh: ${need.name} prefers bright shade.`, 'Choose a spot with morning sun only, or put up shade cloth.');
    else if (h >= 4) add('light', 'warning', `About ${h} h of sun: fine if it is gentle morning sun.`, 'Avoid hot afternoon sun on this plant.');
    else add('light', 'good', `${h <= 1 ? 'Little direct sun' : `About ${h} h of sun`}, which suits a plant that likes shade or indirect light.`);
  } else if (h >= need.hours) add('light', 'good', `About ${h} h of sun covers the ${need.hours}+ h ${need.name} needs.`);
  else if (h >= need.hours - 2) add('light', 'warning', `About ${h} h of sun, a little under the ${need.hours} h ${need.name} likes. Expect slower growth and fewer flowers or fruit.`, 'Trim back anything casting shade, or use a sunnier spot.');
  else add('light', 'bad', `Only about ${h} h of sun, but ${need.name} needs ${need.hours}+ h.`, `Find a spot with at least ${need.hours} hours of direct sun, or choose a shade-tolerant plant.`);

  // Soil
  const soilText = need.soils.join(', ').toLowerCase();
  if (need.aquatic) {
    add('soil', 'warning', `${need.name} grows in water, so this ground won’t do by itself.`, 'Plant it in a pond, or in a wide bowl or tub with no holes.');
  } else if (spot.surface === 'pot' || spot.surface === 'raised_bed') {
    add('soil', 'good', `In a ${spot.surface === 'pot' ? 'pot' : 'raised bed'} you choose the mix: use ${need.soils[need.soils.length - 1]}.`);
  } else if (spot.surface === 'paving') {
    add('soil', 'bad', 'There is no soil to plant into here.', 'Use a large pot or build a raised bed on top.');
  } else if (!spot.soil) {
    add('soil', 'warning', `Your garden’s soil type isn’t set. ${need.name} likes ${soilText}.`, 'Set the soil type in Garden settings for a better check.');
  } else if (soilText.includes(spot.soil)) {
    add('soil', 'good', `Your ${spot.soil} soil suits ${need.name}.`);
  } else if (spot.soil === 'clay') {
    const dryLover = need.water >= 5 || need.category === 'succulent';
    add('soil', dryLover ? 'bad' : 'warning', `Heavy clay holds water${dryLover ? `, and ${need.name} rots in wet soil` : ''}.`, 'Dig in plenty of compost and some grit, or plant in a raised bed.');
  } else if (spot.soil === 'sandy') {
    add('soil', need.water <= 2 ? 'warning' : 'good', need.water <= 2 ? `Sandy soil dries out fast, and ${need.name} is thirsty.` : `Sandy soil drains well, which ${need.name} likes.`, 'Mix in compost and mulch to hold moisture.');
  } else {
    add('soil', 'warning', `${title(spot.soil)} soil isn’t ideal: ${need.name} likes ${soilText}.`, 'Improve the bed with compost before planting.');
  }

  // pH (only meaningful in the ground)
  if (spot.ph != null && spot.surface === 'ground' && !need.aquatic) {
    const [lo, hi] = need.ph;
    const off = spot.ph < lo ? lo - spot.ph : spot.ph > hi ? spot.ph - hi : 0;
    if (!off) add('soil pH', 'good', `Area soil pH is about ${spot.ph}, inside the ${lo}–${hi} it likes.`);
    else add('soil pH', off <= 0.5 ? 'warning' : 'bad', `Area soil pH is about ${spot.ph}; ${need.name} likes ${lo}–${hi}.`, spot.ph < lo ? 'Raise the pH with garden lime or wood ash.' : 'Lower the pH with sulphur, pine-needle mulch or ericaceous compost.');
  }

  // Drainage
  if (spot.surface !== 'paving' && !need.aquatic) {
    const dryLover = need.water >= 5 || need.category === 'succulent';
    if (spot.drainage === 'slow') add('drainage', dryLover ? 'bad' : 'warning', `Water sits here after rain${dryLover ? `, and ${need.name} hates wet roots` : ''}.`, 'Raise the planting area by 15–20 cm or add grit and compost.');
    else if (spot.drainage === 'fast') add('drainage', need.water <= 2 ? 'warning' : 'good', need.water <= 2 ? 'Drains fast, so this thirsty plant will need frequent watering.' : 'Drains well.', 'Mulch to keep moisture in.');
    else if (spot.drainage === 'ok') add('drainage', 'good', 'Drains within a few hours after rain.');
    else if (spot.soil === 'clay' && spot.surface === 'ground') add('drainage', 'warning', 'Not checked, but clay soil often drains slowly.', 'Pour a bucket of water in a 30 cm hole: it should drain within a few hours.');
  }

  // Temperature from the 7-day forecast
  if (spot.lows != null && !spot.indoor) {
    if (spot.lows < need.tmin) add('temperature', 'bad', `Nights this week drop to ${spot.lows}°C, below the ${need.tmin}°C ${need.name} can take.`, `Wait until nights stay above ${need.tmin}°C, or protect it with fleece.`);
    else if (spot.highs > need.tmax) add('temperature', 'warning', `Days this week reach ${spot.highs}°C, above the ${need.tmax}°C it is comfortable with.`, 'Give afternoon shade and water early in the morning.');
    else if (spot.lows < need.idealMin - 3 || spot.highs > need.idealMax + 3) add('temperature', 'warning', `This week runs ${spot.lows}–${spot.highs}°C; it grows best at ${need.idealMin}–${need.idealMax}°C.`);
    else add('temperature', 'good', `This week’s ${spot.lows}–${spot.highs}°C suits it (best at ${need.idealMin}–${need.idealMax}°C).`);
  }

  // Rain
  if (spot.rain != null && !spot.indoor && spot.surface !== 'pot') {
    if (spot.rain >= 60 && need.water >= 5) add('rainfall', 'warning', `About ${spot.rain} mm of rain is due this week: a lot for a plant that likes to dry out.`, 'Plant on a mound or in a raised bed so it doesn’t sit wet.');
    else if (spot.rain < 2 && spot.highs >= 30) add('rainfall', 'warning', `Almost no rain and highs of ${spot.highs}°C this week.`, 'Water deeply every day or two while it settles in.');
  }

  if (spot.indoor && need.category !== 'houseplant' && need.category !== 'succulent' && need.category !== 'herb') {
    add('setting', 'warning', `${need.name} is normally grown outdoors.`, 'Give it your sunniest window, or grow it outside.');
  }
  return out;
}

const scoreOf = (factors) => Math.max(5, Math.min(100, 100 - factors.reduce((s, f) => s + (f.status === 'bad' ? 25 : f.status === 'warning' ? 10 : 0), 0)));
const verdictOf = (score) => (score >= 85 ? 'great' : score >= 65 ? 'good' : score >= 45 ? 'fair' : 'poor');
const lightLevel = (h) => (h >= 6 ? 'full_sun' : h >= 4 ? 'partial_sun' : h >= 2 ? 'partial_shade' : 'full_shade');

function bestPlants(spot, exclude) {
  const seen = new Set();
  const scored = [];
  for (const [name, key] of Object.entries(NAMES)) {
    if (seen.has(key) || key === exclude || !LIBRARY[key] || LIBRARY[key].aquatic) continue;
    seen.add(key);
    const entry = LIBRARY[key];
    if (spot.indoor && !['houseplant', 'succulent', 'herb'].includes(entry.category)) continue;
    if (!spot.indoor && entry.category === 'houseplant' && spot.hours >= 4) continue;
    const need = needsFrom({ name: title(name), entry });
    const factors = assess(need, spot);
    scored.push({ name: title(name), category: entry.category, score: scoreOf(factors), factors, need });
  }
  scored.sort((a, b) => b.score - a.score);
  const picks = [];
  const perCat = {};
  for (const s of scored) {
    if ((perCat[s.category] || 0) >= 2) continue;
    perCat[s.category] = (perCat[s.category] || 0) + 1;
    const goods = s.factors.filter((f) => f.status === 'good').map((f) => f.factor);
    const why = [
      SHADE_LOVERS.includes(s.need.light) ? 'happy with little direct sun' : `needs ${s.need.hours}+ h of sun`,
      goods.includes('soil') && spot.soil ? `suits ${spot.soil} soil` : null,
      goods.includes('temperature') ? `comfortable at ${s.need.idealMin}–${s.need.idealMax}°C` : null,
    ].filter(Boolean).join(', ');
    picks.push({ name: s.name, category: s.category, why: why.charAt(0).toUpperCase() + why.slice(1) + '.', score: s.score });
    if (picks.length === 6) break;
  }
  return picks;
}

function plantingSteps(need, spot) {
  if (need.aquatic) return [
    'Choose a pond, or a wide bowl or tub without drainage holes, at least 40 cm across and 30 cm deep.',
    'If it has roots to plant, set them in a basket of heavy loam with the growing tip showing. If it floats, skip this.',
    'Cover the soil with a layer of gravel so it stays put.',
    'Lower the basket in slowly and start shallow. Move it deeper as the leaves reach the surface.',
    'Keep mosquitoes out: add a few small fish such as guppies, or change the water every week.',
    `Keep the water topped up, then follow ${need.name}’s reminders in Verdant.`,
  ];
  const steps = [];
  if (spot.surface === 'pot') steps.push(`Pick a pot with drainage holes, at least ${need.category === 'vegetable' || need.category === 'fruit' ? 30 : 20} cm wide, and fill it with ${need.soils[need.soils.length - 1]}.`);
  else if (spot.surface === 'paving') steps.push('Set a large pot or raised bed on the paving first; plants can’t root into hard ground.');
  else {
    steps.push('Clear weeds and grass from a patch about twice as wide as the plant’s pot.');
    if (spot.soil === 'clay') steps.push('Loosen the soil 30 cm deep and dig in a bucket of compost and a few handfuls of grit to open up the clay.');
    else if (spot.soil === 'sandy') steps.push('Dig in a bucket of compost so the sandy soil holds more water and food.');
    else steps.push('Mix a few handfuls of compost into the planting hole.');
  }
  steps.push('Water the plant in its nursery pot an hour before planting.');
  steps.push('Make a hole as deep as the root ball and twice as wide, then set the plant at the same depth it was growing.');
  steps.push('Fill in, firm gently and water slowly until the soil is soaked.');
  steps.push(need.category === 'succulent' ? 'Top with a layer of gravel to keep the stem dry.' : 'Mulch 5 cm deep around it, keeping the mulch off the stem.');
  steps.push(`Keep the soil lightly moist for the first two weeks while it settles, then follow ${need.name}’s reminders in Verdant.`);
  return steps;
}

function bestTime(need, spot, lat) {
  const tropical = lat != null && Math.abs(lat) < 23.5;
  if (spot.indoor) return 'Any time of year indoors. Spring is best, when it starts growing again.';
  if (spot.lows == null) return tropical ? 'Early in the rainy season, so the rain helps it settle.' : 'In spring, once the risk of frost has passed.';
  if (spot.lows < need.tmin) return `Not yet: wait until nights stay above ${need.tmin}°C.`;
  if (spot.highs > need.tmax) return 'Plant on a cooler, cloudy day or in the evening, and shade it for the first week.';
  return `Now is a good time: this week’s ${spot.lows}–${spot.highs}°C suits it.${tropical ? ' Planting just before a rainy spell helps it settle.' : ''} Plant in the morning or evening, not the midday heat.`;
}

/** Plants that suit the garden right now, from its setting, soil and forecast (for the chat). */
export function suggestForGarden(garden, forecast) {
  const soilDetails = (() => { try { return garden?.soil_details ? JSON.parse(garden.soil_details) : null; } catch { return null; } })();
  const days = forecast?.daily?.slice(0, 7) || [];
  const hours = { full_sun: 7, partial_sun: 5, partial_shade: 3, full_shade: 1 }[garden?.sun_exposure] ?? (garden?.setting === 'indoor' ? 2 : 6);
  const spot = {
    hours, surface: garden?.setting === 'balcony' ? 'pot' : 'ground', drainage: null,
    soil: garden?.soil_type && !['potting mix', 'raised-bed mix'].includes(garden.soil_type) ? garden.soil_type : null,
    ph: soilDetails?.ph ?? null, indoor: garden?.setting === 'indoor',
    lows: days.length ? Math.round(Math.min(...days.map((d) => d.min))) : null,
    highs: days.length ? Math.round(Math.max(...days.map((d) => d.max))) : null,
    rain: days.length ? Math.round(days.reduce((s, d) => s + (d.rain || 0), 0)) : null,
  };
  return { spot, plants: bestPlants(spot, null) };
}

export async function freeSiteCheck({ photos, garden, forecast, plant, intended, answers = {} }) {
  const soilDetails = (() => { try { return garden?.soil_details ? JSON.parse(garden.soil_details) : null; } catch { return null; } })();
  const stats = photos[0] ? await photoStats(photos[0]) : null;

  // Sun hours: the grower's answer first, then the garden setting, then a guess from the photo.
  let hours = SUN_HOURS[answers.sun];
  let lightReason = hours != null ? 'From your answer.' : '';
  if (hours == null && stats) {
    hours = stats.sky > 0.3 && stats.brightness > 0.55 ? 6 : stats.brightness < 0.3 || stats.dark > 0.35 ? 2 : 4;
    lightReason = `Estimated from the photo (${stats.sky > 0.3 ? 'open sky' : 'little open sky'}, ${stats.brightness > 0.55 ? 'bright' : stats.brightness < 0.3 ? 'dark' : 'medium'} light). Tell Verdant the real sun hours for a better check.`;
  }
  if (hours == null) { hours = 4; lightReason = 'Not known: assumed about 4 hours.'; }

  const days = forecast?.daily?.slice(0, 7) || [];
  const spot = {
    hours,
    surface: answers.surface || (garden?.setting === 'balcony' ? 'pot' : 'ground'),
    drainage: answers.drainage || null,
    soil: garden?.soil_type && !['potting mix', 'raised-bed mix'].includes(garden.soil_type) ? garden.soil_type : null,
    ph: soilDetails?.ph ?? null,
    indoor: garden?.setting === 'indoor',
    lows: days.length ? Math.round(Math.min(...days.map((d) => d.min))) : null,
    highs: days.length ? Math.round(Math.max(...days.map((d) => d.max))) : null,
    rain: days.length ? Math.round(days.reduce((s, d) => s + (d.rain || 0), 0)) : null,
  };

  // What is being planted?
  let target = null;
  if (plant) target = needsFrom({ name: plant.nickname || plant.common_name, profile: plant.profile, entry: lookupByName(plant.common_name || '')?.entry || LIBRARY.ocimum });
  else if (intended) {
    const hit = lookupByName(intended);
    if (hit) target = needsFrom({ name: title(intended.trim()), entry: hit.entry });
  }
  const unknownIntended = intended && !target;

  const best = bestPlants(spot, plant ? null : intended ? lookupByName(intended)?.key : null);
  let factors, score;
  if (target) {
    factors = assess(target, spot);
    score = scoreOf(factors);
  } else {
    // No plant chosen: judge the spot by what grows well here.
    const general = needsFrom({ name: 'most plants', entry: { ...LIBRARY.ocimum, light: lightLevel(hours), hours: Math.min(hours, 6), water: 4, category: 'other' } });
    factors = assess(general, spot).filter((f) => f.factor !== 'light');
    factors.unshift({ factor: 'light', status: hours >= 4 ? 'good' : 'warning', detail: hours >= 6 ? `About ${hours} h of sun: room for sun-lovers like vegetables and most flowers.` : hours >= 4 ? `About ${hours} h of sun: good for herbs, leafy greens and many flowers.` : `About ${hours} h of sun: best for shade plants and leafy greens.` });
    score = best.length ? Math.round(best.slice(0, 3).reduce((s, b) => s + b.score, 0) / Math.min(3, best.length)) : scoreOf(factors);
  }
  const issues = factors.filter((f) => f.status !== 'good');
  const name = target?.name;
  const main = issues.find((f) => f.status === 'bad') || issues[0];
  const summary = target
    ? `For ${name}, this spot scores ${score}/100. ${main ? `The main thing to sort out is ${main.factor}: ${main.detail.charAt(0).toLowerCase()}${main.detail.slice(1)}` : 'Light, soil and this week’s weather all suit it.'}`
    : `${unknownIntended ? `Verdant’s plant library doesn’t know “${intended}”, so this is a general check. ` : ''}This spot would suit ${best.slice(0, 3).map((b) => b.name.toLowerCase()).join(', ')} best.`;

  return {
    suitability_score: score,
    verdict: verdictOf(score),
    summary,
    observed: {
      surface: SURFACE_LABEL[spot.surface] || 'Garden bed',
      light_estimate: lightLevel(hours),
      light_hours_estimate: hours,
      light_reasoning: lightReason,
      soil_look: spot.surface === 'pot' || spot.surface === 'raised_bed'
        ? 'You’ll fill it with your own mix.'
        : soilDetails?.texture ? `Area soil: ${soilDetails.texture}${soilDetails.ph ? `, pH about ${soilDetails.ph}` : ''} (SoilGrids map estimate; your bed may differ).` : spot.soil ? `Garden soil set to ${spot.soil}.` : 'Soil type not set for this garden.',
      drainage: { fast: 'good', ok: 'moderate', slow: 'poor' }[spot.drainage] || 'unknown',
      space: 'Not measured from the photo.',
      hazards: spot.surface === 'paving' && spot.highs >= 30 ? ['reflected heat from paving'] : [],
    },
    factors: factors.map(({ fix, ...f }) => f),
    improvements: [...new Set(issues.map((f) => f.fix).filter(Boolean))],
    best_plants_for_spot: best.map(({ score: _s, ...b }) => b),
    planting_steps: plantingSteps(target || needsFrom({ name: best[0]?.name || 'your plant', entry: LIBRARY[NAMES[(best[0]?.name || 'basil').toLowerCase()]] || LIBRARY.ocimum }), spot),
    best_time_to_plant: bestTime(target || needsFrom({ name: 'it', entry: LIBRARY[NAMES[(best[0]?.name || 'basil').toLowerCase()]] || LIBRARY.ocimum }), spot, garden?.lat),
    method: 'free',
  };
}
