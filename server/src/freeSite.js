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

