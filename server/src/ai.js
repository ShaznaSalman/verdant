// Claude-powered features: plant identification, planting-spot checks and health checks.
import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { UPLOAD_DIR } from './db.js';
import { CATEGORIES } from './care.js';
import { freeIdentify, freeIdAvailable, plantNet } from './freeId.js';

export const claudeEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE);
const NEEDS_CLAUDE = 'This feature needs a Claude API key on the server (ANTHROPIC_API_KEY). Plant identification works without one if you add a free Pl@ntNet key.';

export const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5';
// Server-side fallback: if a safety classifier declines, the API re-runs the request on a fallback model.
export const FALLBACK = { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };

let _client;
export const claude = () => (_client ??= new Anthropic());

export class AIError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

export function explainAIError(err) {
  if (err instanceof AIError) return err;
  if (err instanceof Anthropic.AuthenticationError) return new AIError('The Claude API key was rejected. Check ANTHROPIC_API_KEY in .env.', 503);
  if (err instanceof Anthropic.RateLimitError) return new AIError('The plant expert is busy right now. Try again in a minute.', 429);
  if (err instanceof Anthropic.BadRequestError) return new AIError(`The AI request was rejected: ${err.message}`, 400);
  if (err instanceof Anthropic.APIConnectionError) return new AIError('Couldn’t reach the AI service. Check the server’s internet connection.', 503);
  if (err instanceof Anthropic.APIError) return new AIError(`AI service error (${err.status}). Try again shortly.`, 502);
  if (/api key|apiKey|authentication/i.test(String(err?.message))) return new AIError(NEEDS_CLAUDE, 503);
  if (err?.status && err.message) return new AIError(err.message, err.status);
  return new AIError('Something went wrong while thinking about that. Try again.', 500);
}

export function imageBlock(file) {
  const full = path.join(UPLOAD_DIR, path.basename(file));
  const ext = path.extname(full).toLowerCase();
  const media_type = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : 'image/jpeg';
  return { type: 'image', source: { type: 'base64', media_type, data: fs.readFileSync(full).toString('base64') } };
}

// --- JSON schema helpers (structured outputs need every key required and no extras) ---
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const str = (description) => ({ type: 'string', ...(description && { description }) });
const nstr = (description) => ({ type: ['string', 'null'], ...(description && { description }) });
const num = (description) => ({ type: 'number', ...(description && { description }) });
const nnum = (description) => ({ type: ['number', 'null'], ...(description && { description }) });
const int = (description) => ({ type: 'integer', ...(description && { description }) });
const bool = (description) => ({ type: 'boolean', ...(description && { description }) });
const arr = (items, description) => ({ type: 'array', items, ...(description && { description }) });
const en = (values, description) => ({ type: 'string', enum: values, ...(description && { description }) });

const LIGHT = ['full_sun', 'partial_sun', 'partial_shade', 'full_shade', 'bright_indirect', 'medium_indirect', 'low_light'];

const CARE_SCHEMA = obj({
  water: obj({ interval_days: int('Typical days between waterings in the growing season for this climate'), amount: str('How much, e.g. "until it drains from the pot"'), notes: str() }),
  light: obj({ level: en(LIGHT), hours_min: int('Minimum direct-sun hours per day (0 for indirect-light plants)'), notes: str() }),
  temperature: obj({ min_c: num('Lowest survivable temperature in °C'), max_c: num('Highest tolerated temperature in °C'), ideal_min_c: num(), ideal_max_c: num() }),
  humidity: obj({ level: en(['low', 'medium', 'high']), notes: str() }),
  soil: obj({ types: arr(str(), 'Suitable soil types, e.g. loam, sandy, well-draining potting mix'), ph_min: num(), ph_max: num(), notes: str() }),
  fertilizer: obj({ interval_days: int(), type: str(), notes: str() }),
  pruning: str(), repotting: str(), propagation: str(),
  common_problems: arr(obj({ problem: str(), signs: str(), fix: str() })),
  seasonal_tips: str('What to do this season, given the garden location and month'),
});

export const PROFILE_SCHEMA_PARTS = {
  category: en(CATEGORIES, 'vegetable, fruit, herb, flower, houseplant, succulent (incl. cacti), tree (incl. shrubs), grass, other'),
  about: str('2-3 friendly sentences about the plant'),
  fun_fact: str(), origin: str(),
  difficulty: en(['easy', 'moderate', 'hard']),
  toxicity: obj({ pets: str(), humans: str() }),
  growth: obj({
    lifecycle: en(['annual', 'biennial', 'perennial']),
    mature_height_cm: nnum(), growth_rate: en(['slow', 'medium', 'fast']),
    days_to_maturity: nnum('For edibles: days from planting to first harvest; otherwise null'),
    harvest_info: nstr('How and when to harvest, or null if not edible'),
  }),
  care: CARE_SCHEMA,
};

const IDENTIFY_SCHEMA = obj({
  is_plant: bool('false if no plant is clearly visible'),
  confidence: num('0 to 1: how sure you are of the species'),
  common_name: str(), scientific_name: str(), family: str(),
  ...PROFILE_SCHEMA_PARTS,
  alternatives: arr(obj({ common_name: str(), scientific_name: str(), confidence: num(), how_to_tell_apart: str() }), 'Up to 3 lookalikes when not certain'),
  health_observation: str('What the photo shows about this plant’s current health'),
  photo_tip: nstr('If a different photo would make the ID more certain, say what to photograph; else null'),
});

const SITE_SCHEMA = obj({
  suitability_score: int('0-100 for the intended plant, or for planting in general if none given'),
  verdict: en(['great', 'good', 'fair', 'poor']),
  summary: str('2-3 sentences'),
  observed: obj({
    surface: str('What the ground/container is, e.g. bare soil, lawn, raised bed, pot, paving'),
    light_estimate: en(LIGHT), light_hours_estimate: nnum('Estimated direct-sun hours per day, or null if unclear'),
    light_reasoning: str('Shadows, sky, walls or trees that support the light estimate'),
    soil_look: str('What the visible soil suggests (colour, texture, compaction, moisture)'),
    drainage: en(['good', 'moderate', 'poor', 'unknown']),
    space: str('Roughly how much room there is'),
    hazards: arr(str(), 'e.g. tree roots, run-off, pets, foot traffic, reflected heat'),
  }),
  factors: arr(obj({ factor: str('light, soil, drainage, temperature, rainfall, space, wind, ...'), status: en(['good', 'warning', 'bad']), detail: str() })),
  improvements: arr(str(), 'Concrete fixes ordered by impact'),
  best_plants_for_spot: arr(obj({ name: str(), category: en(CATEGORIES), why: str() }), '4-6 plants that would thrive here in this climate'),
  planting_steps: arr(str(), 'Step-by-step for planting the intended plant (or the top suggestion) here'),
  best_time_to_plant: str(),
});

const HEALTH_SCHEMA = obj({
  health: en(['thriving', 'okay', 'stressed', 'sick']),
  score: int('0-100'),
  summary: str(),
  observations: arr(str()),
  likely_causes: arr(obj({ cause: str(), likelihood: en(['high', 'medium', 'low']), evidence: str() })),
  actions: arr(obj({ action: str(), when: en(['today', 'this_week', 'ongoing']) })),
  urgent: bool(),
  growth_note: str('Progress compared with earlier notes/photos, if any history is given'),
});

async function structured({ system, content, schema, effort = 'high' }) {
  if (!claudeEnabled()) throw new AIError(NEEDS_CLAUDE, 503);
  let msg;
  try {
    msg = await claude().beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      ...FALLBACK,
      thinking: { type: 'adaptive' },
      output_config: { effort, format: { type: 'json_schema', schema } },
      system,
      messages: [{ role: 'user', content }],
    });
  } catch (err) { throw explainAIError(err); }
  if (msg.stop_reason === 'refusal') throw new AIError('The assistant couldn’t help with that photo. Try a different one.', 422);
  if (msg.stop_reason === 'max_tokens') throw new AIError('The answer ran too long. Please try again.', 502);
  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  try { return JSON.parse(text); }
  catch { throw new AIError('The answer came back garbled. Please try again.', 502); }
}

export function season(lat, date = new Date()) {
  const m = date.getMonth();
  if (lat != null && Math.abs(lat) < 23.5) return 'tropical (wet/dry seasons rather than four seasons)';
  const north = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
  const s = north[m];
  if (lat != null && lat < 0) return { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' }[s];
  return s;
}

export function gardenContext(garden, forecast) {
  if (!garden) return 'No garden details given.';
  const lines = [
    `Garden: "${garden.name}" (${garden.setting})`,
    garden.location_name ? `Location: ${garden.location_name} (lat ${garden.lat?.toFixed(2)}, lon ${garden.lon?.toFixed(2)})` : 'Location: unknown',
    `Today: ${new Date().toDateString()}, season: ${season(garden.lat)}`,
    `Soil: ${garden.soil_type || 'unknown'}${garden.soil_details ? ` (${garden.soil_details})` : ''}`,
    garden.sun_exposure ? `Sun exposure: ${garden.sun_exposure}` : null,
  ];
  if (forecast) {
    const c = forecast.current;
    lines.push(`Weather now: ${c.temp}°C, ${c.text}, humidity ${c.humidity}%, wind ${c.wind} km/h`);
    lines.push('Next 7 days: ' + forecast.daily.map((d) => `${d.date.slice(5)} ${Math.round(d.min)}-${Math.round(d.max)}°C rain ${d.rain}mm (${d.rainChance}%) UV ${d.uv}`).join('; '));
  }
  return lines.filter(Boolean).join('\n');
}

// Optional second opinion from Pl@ntNet's botanical image-recognition database.
async function plantNetCandidates(photos) {
  try {
    const r = await plantNet(photos);
    return r?.slice(0, 5).map(({ scientific, common, family, score }) => ({ scientific, common: common.slice(0, 3), family, score: Math.round(score * 1000) / 1000 }));
  } catch { return null; }
}

const EXPERT = `You are Verdant's resident botanist and horticulturist. You identify plants precisely from photos and give care advice that fits the grower's actual climate, season and soil. Be accurate and honest about uncertainty: if features that separate lookalikes aren't visible, lower your confidence and list the alternatives with how to tell them apart. Use metric units. Write in a warm, plain, encouraging voice for beginners.`;

export async function identifyPlant({ photos, garden, forecast, note }) {
  // No Claude key: identify with Pl@ntNet and the built-in care library instead.
  if (!claudeEnabled()) {
    if (!freeIdAvailable()) throw new AIError('To identify plants, add a free Pl@ntNet key (PLANTNET_API_KEY) to .env, or turn the offline model back on, then restart the server.', 503);
    try { return await freeIdentify({ photos, garden, forecast }); }
    catch (err) { throw new AIError(err.message, err.status || 502); }
  }
  const candidates = await plantNetCandidates(photos);
  const content = [
    ...photos.map(imageBlock),
    {
      type: 'text',
      text: [
        `Identify the plant in ${photos.length > 1 ? 'these photos (all the same plant)' : 'this photo'} and write its full care profile for this grower.`,
        `\n<grower_context>\n${gardenContext(garden, forecast)}\n</grower_context>`,
        candidates?.length ? `\n<image_database_candidates source="Pl@ntNet">\n${JSON.stringify(candidates)}\n</image_database_candidates>\nTreat these as hints from an image-recognition database. Check them against what you can see; don't simply copy the top one.` : '',
        note ? `\nThe grower adds: "${note}"` : '',
        '\nTailor watering interval, seasonal tips and temperature warnings to the location and the forecast. If no plant is visible, set is_plant to false and fill the other fields with your best placeholders.',
      ].join('\n'),
    },
  ];
  const result = await structured({ system: EXPERT, content, schema: IDENTIFY_SCHEMA, effort: 'high' });
  return { ...result, sources: candidates?.length ? ['Claude vision', 'Pl@ntNet'] : ['Claude vision'] };
}

export async function checkSite({ photos, garden, forecast, plant, intended, note }) {
  const target = plant
    ? `The grower wants to plant: ${plant.common_name || plant.nickname}${plant.scientific_name ? ` (${plant.scientific_name})` : ''}. Its needs: ${JSON.stringify(plant.profile?.care || {})}`
    : intended ? `The grower wants to plant: ${intended}.` : 'The grower hasn’t picked a plant yet: judge the spot in general and recommend what would thrive.';
  const content = [
    ...photos.map(imageBlock),
    {
      type: 'text',
      text: `Assess this spot for planting.\n${target}\n\n<grower_context>\n${gardenContext(garden, forecast)}\n</grower_context>${note ? `\n\nThe grower adds: "${note}"` : ''}\n\nEstimate light from shadows, sky and surroundings; judge the soil and drainage from what is visible; and weigh the local climate and forecast. Be specific about what you can and can't tell from the photo.`,
    },
  ];
  return structured({ system: EXPERT, content, schema: SITE_SCHEMA, effort: 'high' });
}

export async function checkHealth({ photos, plant, garden, forecast, history }) {
  const content = [
    ...photos.map(imageBlock),
    {
      type: 'text',
      text: `Do a health check of this plant: ${plant.nickname} (${plant.common_name || 'unknown species'}${plant.scientific_name ? `, ${plant.scientific_name}` : ''}).\nCare profile: ${JSON.stringify(plant.profile?.care || {})}\n\n<grower_context>\n${gardenContext(garden, forecast)}\n</grower_context>\n\n<recent_history>\n${history || 'No history yet.'}\n</recent_history>`,
    },
  ];
  return structured({ system: EXPERT, content, schema: HEALTH_SCHEMA, effort: 'high' });
}

// Builds a profile from just a name (for plants added by hand).
export async function profileFromName({ name, garden, forecast }) {
  const schema = obj({ common_name: str(), scientific_name: str(), family: str(), ...PROFILE_SCHEMA_PARTS });
  return structured({
    system: EXPERT,
    content: [{ type: 'text', text: `Write the care profile for: "${name}".\n\n<grower_context>\n${gardenContext(garden, forecast)}\n</grower_context>` }],
    schema,
    effort: 'medium',
  });
}
