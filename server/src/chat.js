// "Fern", the garden assistant: a streaming Claude chat with tools over the user's garden data.
import express from 'express';
import { one, all, run, id, parse } from './db.js';
import { gardenFor, HttpError, h, safePhoto } from './access.js';
import { claude, MODEL, FALLBACK, imageBlock, explainAIError, gardenContext, claudeEnabled } from './ai.js';
import { freeFern } from './freeFern.js';
import { aiLimit } from './aiRoutes.js';
import { getForecast } from './weather.js';
import { advisories } from './scheduler.js';
import { gardenProgress } from './gardens.js';
import { addLog, harvestData } from './plants.js';
import { CATEGORIES, TASK_TYPES, nineAm, localDate } from './care.js';

export const chatRouter = express.Router();

const SYSTEM = `You are Fern, the friendly garden assistant inside Verdant, an app where people (often beginners) track and care for their plants, alone or with family and housemates.

How you help:
- Answer any plant, gardening, soil, pest, harvest or landscaping question with practical, accurate advice.
- Ground answers in the user's real garden: use the tools to look up their plants, care schedule, journal, weather and progress instead of guessing. When they ask how the garden is doing, look at progress and recent activity and give an honest, encouraging summary with one or two next steps.
- Tie advice to their location, season, soil and the forecast in the context block.
- Use web search only for things that need fresh or very specific information (a new pest outbreak, a cultivar's details); say where the information came from.
- Change data (log care, add reminders, change a schedule, set a plant's status) only when the user clearly asks or tells you they did something ("I watered the tomatoes"). Afterwards, say what you changed.
- If they send a photo, look closely and say what you see before advising. If you're not sure, say so and suggest what would help.

Style: warm, plain and concise. Short paragraphs, a few bullet points when listing steps, **bold** for the key action. Metric units. No tables. Never invent plants, dates or numbers that aren't in the tool results or the context.`;

const s = (description, extra = {}) => ({ type: 'string', description, ...extra });
const n = (description) => ({ type: 'integer', description });
const tool = (name, description, properties = {}, required = []) => ({
  name, description, eager_input_streaming: true,
  input_schema: { type: 'object', properties, required, additionalProperties: false },
});

const TOOLS = [
  tool('list_plants', 'List the plants in the current garden with category, status, spot and next care task.', {
    category: s('Only this category', { enum: CATEGORIES }),
    status: s('Only this status', { enum: ['thriving', 'ok', 'needs_attention', 'sick', 'dormant'] }),
  }),
  tool('get_plant', 'Full details of one plant: care profile, schedule and recent journal. Give plant_id, or a name to search for.', {
    plant_id: s('The plant id'), name: s('Nickname or species to search for if the id is unknown'),
  }),
  tool('get_care_schedule', 'Care tasks that are overdue or due within the next days, across the garden.', { days_ahead: n('How many days ahead (0-30). Default 7.') }),
  tool('get_weather', 'Current weather, the 7-day forecast and plant-specific weather warnings for the garden.'),
  tool('get_garden_progress', 'Garden statistics: plant counts by category and health, care actions, active days, streak, overdue tasks.', { days: n('Period in days (7-365). Default 30.') }),
  tool('get_recent_activity', 'Recent journal entries across the garden: who did what, to which plant, and when.', { limit: n('How many entries (1-50). Default 20.') }),
  tool('log_care', 'Record care the user did for a plant (marks the matching task done and reschedules it), or add a journal note.', {
    plant_id: s('The plant id'),
    type: s('What was done', { enum: [...Object.keys(TASK_TYPES), 'note', 'bloom'] }),
    note: s('Optional short note'),
    amount: { type: 'number', description: 'For harvests: how much was picked' },
    unit: s('For harvests: unit of amount', { enum: ['g', 'kg', 'items', 'bunches'] }),
  }, ['plant_id', 'type']),
  tool('set_task_interval', 'Change how often a recurring care task repeats for a plant.', {
    plant_id: s('The plant id'), type: s('Task type', { enum: Object.keys(TASK_TYPES) }), interval_days: n('New interval in days (1-365)'),
  }, ['plant_id', 'type', 'interval_days']),
  tool('add_reminder', 'Create a reminder for a plant. One-off if repeat_every_days is omitted.', {
    plant_id: s('The plant id'), label: s('Short label, e.g. "Spray neem oil"'),
    type: s('Task type', { enum: Object.keys(TASK_TYPES) }),
    in_days: n('Days from today until it is due (0 = today)'), repeat_every_days: n('Repeat interval in days'),
  }, ['plant_id', 'label', 'in_days']),
  tool('update_plant_status', 'Set a plant’s health status.', {
    plant_id: s('The plant id'), status: s('New status', { enum: ['thriving', 'ok', 'needs_attention', 'sick', 'dormant'] }), note: s('Why'),
  }, ['plant_id', 'status']),
];
const WEB_SEARCH = { type: 'web_search_20260318', name: 'web_search', max_uses: 3 };

