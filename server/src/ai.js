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

