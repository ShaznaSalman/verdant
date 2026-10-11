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

const LABELS = {
  list_plants: 'Looking through your plants', get_plant: 'Reading the plant’s journal', get_care_schedule: 'Checking the care schedule',
  get_weather: 'Checking the forecast', get_garden_progress: 'Measuring garden progress', get_recent_activity: 'Reading recent activity',
  log_care: 'Updating the journal', set_task_interval: 'Updating the schedule', add_reminder: 'Adding a reminder',
  update_plant_status: 'Updating plant status', web_search: 'Searching the web',
};

// The API doesn't validate inputs when they stream eagerly, so check them against the schema here.
function validate(t, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'Input must be an object.';
  const { properties, required } = t.input_schema;
  for (const r of required) if (input[r] == null) return `Missing "${r}".`;
  for (const [k, v] of Object.entries(input)) {
    const p = properties[k];
    if (!p) return `Unknown field "${k}".`;
    if (p.type === 'integer' && !Number.isInteger(v)) return `"${k}" must be a whole number.`;
    if (p.type === 'number' && (typeof v !== 'number' || !Number.isFinite(v))) return `"${k}" must be a number.`;
    if (p.type === 'string' && typeof v !== 'string') return `"${k}" must be text.`;
    if (p.enum && !p.enum.includes(v)) return `"${k}" must be one of ${p.enum.join(', ')}.`;
  }
  return null;
}

function runTool(name, input, { garden, user }) {
  const plantIn = (pid) => {
    const p = one('SELECT * FROM plants WHERE id = ? AND garden_id = ?', pid, garden.id);
    if (!p) throw new Error(`No plant with id ${pid} in this garden. Use list_plants to find ids.`);
    return p;
  };
  const brief = (p) => ({ id: p.id, name: p.nickname, species: p.common_name, scientific: p.scientific_name, category: p.category, status: p.status, spot: p.spot, indoor: !!p.indoor, planted_on: p.planted_on });
  switch (name) {
    case 'list_plants': {
      const rows = all('SELECT * FROM plants WHERE garden_id = ? ORDER BY nickname', garden.id)
        .filter((p) => (!input.category || p.category === input.category) && (!input.status || p.status === input.status));
      return rows.map((p) => {
        const next = one('SELECT label, next_due FROM care_tasks WHERE plant_id = ? AND active = 1 ORDER BY next_due LIMIT 1', p.id);
        return { ...brief(p), next_task: next ? `${next.label} on ${next.next_due.slice(0, 10)}` : null };
      });
    }
    case 'get_plant': {
      let p = input.plant_id ? one('SELECT * FROM plants WHERE id = ? AND garden_id = ?', input.plant_id, garden.id) : null;
      if (!p && input.name) {
        const q = `%${input.name.toLowerCase()}%`;
        p = one('SELECT * FROM plants WHERE garden_id = ? AND (lower(nickname) LIKE ? OR lower(common_name) LIKE ? OR lower(scientific_name) LIKE ?)', garden.id, q, q, q);
      }
      if (!p) return { error: 'Plant not found. Use list_plants to see what is in the garden.' };
      const profile = parse(p.profile, {});
      return {
        ...brief(p), notes: p.notes, about: profile.about, care: profile.care, growth: profile.growth, toxicity: profile.toxicity,
        tasks: all('SELECT type, label, interval_days, next_due, last_done, adjusted_note FROM care_tasks WHERE plant_id = ? AND active = 1', p.id),
        journal: all(`SELECT l.type, l.note, l.created_at, u.name AS by FROM care_logs l LEFT JOIN users u ON u.id = l.user_id
                      WHERE l.plant_id = ? ORDER BY l.created_at DESC LIMIT 20`, p.id),
      };
    }
    case 'get_care_schedule': {
      const days = Math.min(30, Math.max(0, input.days_ahead ?? 7));
      return all(`SELECT t.label, t.type, t.next_due, t.interval_days, t.last_done, t.adjusted_note, p.nickname AS plant, p.id AS plant_id
                  FROM care_tasks t JOIN plants p ON p.id = t.plant_id WHERE p.garden_id = ? AND t.active = 1 AND t.next_due <= ? ORDER BY t.next_due`,
        garden.id, new Date(Date.now() + days * 86400000).toISOString())
        .map((t) => ({ ...t, overdue: t.next_due < new Date().toISOString() }));
    }
    case 'get_garden_progress': return gardenProgress(garden.id, Math.min(365, Math.max(7, input.days ?? 30)));
    case 'get_recent_activity':
      return all(`SELECT l.type, l.note, l.created_at, p.nickname AS plant, u.name AS by FROM care_logs l JOIN plants p ON p.id = l.plant_id
                  LEFT JOIN users u ON u.id = l.user_id WHERE p.garden_id = ? ORDER BY l.created_at DESC LIMIT ?`, garden.id, Math.min(50, Math.max(1, input.limit ?? 20)));
    case 'log_care': {
      const p = plantIn(input.plant_id);
      const data = input.type === 'harvest' ? harvestData(input) : null;
      const r = addLog(p, user.id, { type: input.type, note: input.note || null, data });
      return r.task ? { done: true, next_due: r.task.next_due, ...(data ? { harvest: data } : {}) } : { done: true, logged: input.type, ...(data ? { harvest: data } : {}) };
    }
    case 'set_task_interval': {
      const p = plantIn(input.plant_id);
      const t = one('SELECT * FROM care_tasks WHERE plant_id = ? AND type = ? AND active = 1', p.id, input.type);
      if (!t) return { error: `${p.nickname} has no active ${input.type} task. Use add_reminder to create one.` };
      run('UPDATE care_tasks SET interval_days = ? WHERE id = ?', Math.min(365, Math.max(1, input.interval_days)), t.id);
      return { updated: true, plant: p.nickname, type: input.type, interval_days: input.interval_days };
    }
    case 'add_reminder': {
      const p = plantIn(input.plant_id);
      const type = input.type || 'custom';
      const due = nineAm(localDate(garden.timezone, Math.max(0, input.in_days)), garden.timezone);
      const repeat = input.repeat_every_days ? Math.min(365, Math.max(1, input.repeat_every_days)) : 365;
      run('INSERT INTO care_tasks (id, plant_id, type, label, interval_days, next_due, weather_aware) VALUES (?, ?, ?, ?, ?, ?, 0)',
        id(), p.id, type, input.label.slice(0, 40), repeat, due);
      return { created: true, plant: p.nickname, label: input.label, due, repeats: !!input.repeat_every_days };
    }
    case 'update_plant_status': {
      const p = plantIn(input.plant_id);
      run('UPDATE plants SET status = ? WHERE id = ?', input.status, p.id);
      if (input.note) addLog(p, user.id, { type: 'note', note: `Status: ${input.status}. ${input.note}` });
      return { updated: true, plant: p.nickname, status: input.status };
    }
    default: return { error: `Unknown tool ${name}` };
  }
}

async function runToolAsync(name, input, ctx) {
  if (name === 'get_weather') {
    const g = ctx.garden;
    if (g.lat == null) return { error: 'This garden has no location set, so there is no forecast. Suggest setting it in Garden settings.' };
    const f = await getForecast(g.lat, g.lon);
    return { current: f.current, daily: f.daily, warnings: advisories(g, f, all('SELECT * FROM plants WHERE garden_id = ?', g.id)).map(({ plants, ...a }) => a) };
  }
  return runTool(name, input, ctx);
}

// Stored messages keep photos as file references; swap in the image data when sending.
const hydrate = (messages) => messages.map((m) => (Array.isArray(m.content)
  ? { ...m, content: m.content.map((b) => (b.type === 'image' && b.source?.type === 'verdant_upload' ? imageBlock(b.source.file) : b)) }
  : m));

chatRouter.get('/chat/threads', (req, res) => {
  const rows = all(`SELECT id, title, garden_id, updated_at FROM chat_threads WHERE user_id = ? ${req.query.gardenId ? 'AND garden_id = ?' : ''}
                    ORDER BY updated_at DESC LIMIT 50`, req.user.id, ...(req.query.gardenId ? [req.query.gardenId] : []));
  res.json({ threads: rows });
});

chatRouter.get('/chat/threads/:id', (req, res) => {
  const t = one('SELECT * FROM chat_threads WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!t) throw new HttpError(404, 'Chat not found.');
  res.json({ thread: { id: t.id, title: t.title, garden_id: t.garden_id, messages: parse(t.display, []) } });
});

chatRouter.delete('/chat/threads/:id', (req, res) => {
  run('DELETE FROM chat_threads WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  res.json({ ok: true });
});

chatRouter.post('/chat', aiLimit, h(async (req, res) => {
  const text = String(req.body.text || '').trim().slice(0, 4000);
  const photos = (Array.isArray(req.body.photos) ? req.body.photos : []).slice(0, 3).map(safePhoto).filter(Boolean);
  if (!text && !photos.length) throw new HttpError(400, 'Type a message or add a photo.');
  let thread = req.body.threadId ? one('SELECT * FROM chat_threads WHERE id = ? AND user_id = ?', req.body.threadId, req.user.id) : null;
  const garden = gardenFor(thread?.garden_id || req.body.gardenId, req.user.id);
  if (!thread) {
    const tid = id();
    run('INSERT INTO chat_threads (id, user_id, garden_id, title) VALUES (?, ?, ?, ?)', tid, req.user.id, garden.id, (text || 'Photo question').slice(0, 60));
    thread = one('SELECT * FROM chat_threads WHERE id = ?', tid);
  }

  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
  send({ type: 'thread', threadId: thread.id, title: thread.title });

  const forecast = garden.lat != null ? await getForecast(garden.lat, garden.lon).catch(() => null) : null;
  const plantCount = one('SELECT COUNT(*) AS c FROM plants WHERE garden_id = ?', garden.id).c;
  const context = `<context>\nUser: ${req.user.name}\n${gardenContext(garden, forecast)}\nPlants in this garden: ${plantCount}\nLocal time: ${new Date().toLocaleString('en-GB', { timeZone: garden.timezone || 'UTC' })}\n</context>`;

  const messages = parse(thread.messages, []);
  const display = parse(thread.display, []);
  const turnStart = messages.length;
  messages.push({ role: 'user', content: [
    { type: 'text', text: context },
    ...photos.map((file) => ({ type: 'image', source: { type: 'verdant_upload', file } })),
    { type: 'text', text: text || 'What can you tell me from this photo?' },
  ] });
  display.push({ role: 'user', text, photos });
  const reply = { role: 'assistant', text: '', tools: [] };
  const ctx = { garden, user: req.user };
  let aborted = false;

  // No Claude key: the built-in Fern answers from the garden's data.
  if (!claudeEnabled()) {
    try {
      const out = await freeFern({ text, photos, ctx: { ...ctx, forecast, runTool: (name, input) => runToolAsync(name, input, ctx) } });
      for (const label of [...new Set(out.tools)]) send({ type: 'tool', label });
      // Send in small pieces so it types out like the full assistant.
      for (const piece of out.text.match(/[\s\S]{1,24}/g) || []) send({ type: 'text', text: piece });
      if (out.changed) send({ type: 'changed' });
      messages.push({ role: 'assistant', content: [{ type: 'text', text: out.text }] });
      display.push({ role: 'assistant', text: out.text, tools: [...new Set(out.tools)] });
    } catch (err) {
      console.warn('free fern error:', err);
      send({ type: 'error', error: 'Something went wrong. Try asking another way.' });
      messages.length = turnStart; display.pop();
    }
    run('UPDATE chat_threads SET messages = ?, display = ?, updated_at = datetime(\'now\') WHERE id = ?', JSON.stringify(messages), JSON.stringify(display), thread.id);
    send({ type: 'done' });
    return res.end();
  }
  req.on('close', () => { aborted = true; });

  try {
    for (let step = 0; step < 10 && !aborted; step++) {
      const stream = claude().beta.messages.stream({
        model: MODEL,
        max_tokens: 64000,
        ...FALLBACK,
        thinking: { type: 'adaptive' },
        output_config: { effort: 'medium' },
        cache_control: { type: 'ephemeral' },
        system: SYSTEM,
        tools: [...TOOLS, WEB_SEARCH],
        messages: hydrate(messages),
      });
      for await (const ev of stream) {
        if (aborted) { stream.abort(); break; }
        if (ev.type === 'content_block_start' && (ev.content_block.type === 'tool_use' || ev.content_block.type === 'server_tool_use')) {
          const label = LABELS[ev.content_block.name] || 'Working on it';
          reply.tools.push(label);
          send({ type: 'tool', label });
        } else if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
          reply.text += ev.delta.text;
          send({ type: 'text', text: ev.delta.text });
        }
      }
      if (aborted) break;
      const msg = await stream.finalMessage();
      if (msg.stop_reason === 'refusal') {
        const sorry = '\n\nSorry, I can’t help with that one. Ask me anything about your plants!';
        reply.text += sorry; send({ type: 'text', text: sorry });
        messages.push({ role: 'assistant', content: [{ type: 'text', text: reply.text || sorry.trim() }] });
        break;
      }
      messages.push({ role: 'assistant', content: msg.content });
      if (msg.stop_reason === 'pause_turn') continue;
      const uses = msg.content.filter((b) => b.type === 'tool_use');
      if (!uses.length) break;
      if (msg.stop_reason === 'max_tokens') throw new Error('Reply cut off');
      const results = [];
      for (const u of uses) {
        const def = TOOLS.find((t) => t.name === u.name);
        const problem = def ? validate(def, u.input) : `Unknown tool ${u.name}`;
        if (problem) { results.push({ type: 'tool_result', tool_use_id: u.id, is_error: true, content: `Invalid input: ${problem}` }); continue; }
        try {
          const out = await runToolAsync(u.name, u.input, ctx);
          results.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(out) });
          if (['log_care', 'set_task_interval', 'add_reminder', 'update_plant_status'].includes(u.name)) send({ type: 'changed' });
        } catch (e) {
          results.push({ type: 'tool_result', tool_use_id: u.id, is_error: true, content: e.message });
        }
      }
      messages.push({ role: 'user', content: results });
    }
  } catch (err) {
    const e = explainAIError(err);
    console.warn('chat error:', err?.message);
    send({ type: 'error', error: e.message });
    // Roll back this turn so the stored history stays valid.
    messages.length = turnStart;
    display.pop();
    run('UPDATE chat_threads SET messages = ?, display = ?, updated_at = datetime(\'now\') WHERE id = ?', JSON.stringify(messages), JSON.stringify(display), thread.id);
    return res.end();
  }
  // If the last stored message is a tool_result turn (aborted mid-loop), close it off so the history stays valid.
  if (messages.at(-1)?.role === 'user' && messages.length > turnStart + 1) messages.push({ role: 'assistant', content: [{ type: 'text', text: reply.text || '(stopped)' }] });
  if (messages.length === turnStart + 1) { messages.length = turnStart; display.pop(); }
  else display.push(reply);
  run('UPDATE chat_threads SET messages = ?, display = ?, updated_at = datetime(\'now\') WHERE id = ?', JSON.stringify(messages), JSON.stringify(display), thread.id);
  send({ type: 'done' });
  res.end();
}));
