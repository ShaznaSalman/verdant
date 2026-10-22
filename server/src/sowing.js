// Sowing calendar: for each crop in the care library, which months to sow or plant, start indoors,
// and harvest, worked out from the crop's temperature needs and the garden's own monthly climate.
import { EXTRA_SOW, guideFor } from './seedGuide.js';
import express from 'express';
import { gardenFor, HttpError, h } from './access.js';
import { LIBRARY } from './careLibrary.js';
import { getClimate } from './weather.js';

export const sowingRouter = express.Router();

// How each crop is started. weeks = how long seedlings grow in trays before planting out.
const SOW = {
  ocimum: { name: 'Basil', how: 'transplant', weeks: 4 },
  mentha: { name: 'Mint', how: 'plant', tip: 'Grow from a rooted cutting or a small plant, in a pot.' },
  'salvia rosmarinus': { name: 'Rosemary', how: 'plant' },
  thymus: { name: 'Thyme', how: 'plant' },
  salvia: { name: 'Sage', how: 'plant' },
  petroselinum: { name: 'Parsley', how: 'seed', tip: 'Slow to sprout (2–4 weeks): soak the seeds overnight first.' },
  coriandrum: { name: 'Coriander', how: 'seed', tip: 'Sow a short row every 3 weeks for a steady supply.' },
  cymbopogon: { name: 'Lemongrass', how: 'plant', tip: 'Root a stalk from the shop in water, then plant it.' },
  lavandula: { name: 'Lavender', how: 'plant' },
  allium: { name: 'Onion, garlic & chives', how: 'plant', tip: 'Plant onion sets or garlic cloves pointy end up; sow chives from seed.' },
  'solanum lycopersicum': { name: 'Tomato', how: 'transplant', weeks: 6, span: 2 },
  'solanum melongena': { name: 'Eggplant (brinjal)', how: 'transplant', weeks: 8, span: 2 },
  'solanum tuberosum': { name: 'Potato', how: 'plant', tip: 'Plant seed potatoes 10 cm deep and earth them up as they grow.' },
  capsicum: { name: 'Chilli & pepper', how: 'transplant', weeks: 8, span: 2 },
  'cucumis sativus': { name: 'Cucumber', how: 'seed', span: 2, tip: 'Sow 2 seeds per spot and keep the stronger one.' },
  cucurbita: { name: 'Pumpkin & squash', how: 'seed', span: 2 },
  lactuca: { name: 'Lettuce', how: 'seed', tip: 'Sow little and often; it bolts in hot weather.' },
  spinacia: { name: 'Spinach', how: 'seed' },
  brassica: { name: 'Cabbage, broccoli & cauliflower', how: 'transplant', weeks: 5 },
  daucus: { name: 'Carrot', how: 'seed', tip: 'Sow directly where they will grow: carrots don’t like being moved.' },
  phaseolus: { name: 'Beans', how: 'seed', span: 2 },
  pisum: { name: 'Peas', how: 'seed', span: 2 },
  abelmoschus: { name: 'Okra', how: 'seed', span: 2, tip: 'Soak seeds overnight; it loves heat.' },
  beta: { name: 'Beetroot & chard', how: 'seed' },
  raphanus: { name: 'Radish', how: 'seed', tip: 'Ready in about 4 weeks: great for beginners.' },
  fragaria: { name: 'Strawberry', how: 'plant' },
  citrus: { name: 'Lemon & lime', how: 'plant' },
  mangifera: { name: 'Mango', how: 'plant' },
  musa: { name: 'Banana', how: 'plant' },
  carica: { name: 'Papaya', how: 'seed' },
  vitis: { name: 'Grape', how: 'plant' },
  rubus: { name: 'Raspberry & blackberry', how: 'plant' },
  vaccinium: { name: 'Blueberry', how: 'plant', tip: 'Needs acidic soil (pH 4.5–5.5): grow in ericaceous compost.' },
  'ficus carica': { name: 'Fig', how: 'plant' },
  psidium: { name: 'Guava', how: 'plant' },
  'passiflora edulis': { name: 'Passion fruit', how: 'plant' },
  rosa: { name: 'Rose', how: 'plant' },
  hibiscus: { name: 'Hibiscus', how: 'plant' },
  helianthus: { name: 'Sunflower', how: 'seed' },
  tagetes: { name: 'Marigold', how: 'seed', tip: 'Plant near tomatoes and beans to help keep pests away.' },
  bougainvillea: { name: 'Bougainvillea', how: 'plant' },
  jasminum: { name: 'Jasmine', how: 'plant' },
  chrysanthemum: { name: 'Chrysanthemum', how: 'plant' },
  dahlia: { name: 'Dahlia', how: 'tuber' },
  tulipa: { name: 'Tulip', how: 'bulb', chill: true, tip: 'Needs a cold winter to flower.' },
  petunia: { name: 'Petunia', how: 'transplant', weeks: 8 },
  zinnia: { name: 'Zinnia', how: 'seed' },
  pelargonium: { name: 'Geranium', how: 'plant' },
  hydrangea: { name: 'Hydrangea', how: 'plant' },
  gardenia: { name: 'Gardenia', how: 'plant' },
  lantana: { name: 'Lantana', how: 'plant' },
};
// Plants that came with the seed guide.
for (const [k, v] of Object.entries(EXTRA_SOW)) SOW[k] ||= v;

const HOW_LABEL = { seed: 'Sow seeds', transplant: 'Sow in trays, then plant out', plant: 'Plant', tuber: 'Plant tubers', bulb: 'Plant bulbs' };
const mod = (n) => ((n % 12) + 12) % 12;

/** Is the month warm/cool enough for the crop to grow? 'good', 'ok' or null. */
function monthFit(e, m, warmer = 0) {
  const [min, idealMin, idealMax, max] = e.t;
  // `warmer` relaxes the upper limits, for heat-tolerant varieties grown in part shade.
  const maxT = max + warmer, idealMaxT = idealMax + warmer;
  const tender = min >= 5;
  const okMin = tender ? m.tmin >= min : m.tmin >= min + 3;
  const ok = okMin && m.tmax <= maxT && m.mean >= idealMin - 5 && m.mean <= idealMaxT + 3;
  if (!ok) return null;
  return !warmer && m.mean >= idealMin - 1 && m.mean <= idealMax + 1 ? 'good' : 'ok';
}

