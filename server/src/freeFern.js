// Built-in Fern: answers common garden questions and carries out simple requests from the garden's
// own data, with no AI service. Understands schedules, weather, progress, care guides, logging care,
// reminders, problems and plant photos. Returns { text, tools, changed }.
import { seedAnswer } from './seedFern.js';
import { all, parse } from './db.js';
import { lookupByName, displayName } from './careLibrary.js';
import { buildProfile, freeIdentify, freeIdAvailable } from './freeId.js';
import { suggestForGarden } from './freeSite.js';
import { harvestTotals } from './plants.js';
import { getClimate } from './weather.js';
import { cropCalendar } from './sowing.js';
import { LIBRARY } from './careLibrary.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmtHarvest = (h) => [h.grams ? (h.grams >= 1000 ? `${(h.grams / 1000).toFixed(1)} kg` : `${h.grams} g`) : null, h.items ? `${h.items} picked` : null, h.bunches ? `${h.bunches} bunch${h.bunches === 1 ? '' : 'es'}` : null].filter(Boolean).join(', ') || `${h.harvests} harvest${h.harvests === 1 ? '' : 's'}`;

/** "500 g", "1.5kg", "6 chillies", "2 bunches" -> { amount, unit } */
function parseAmount(t) {
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(kg|kilos?|kilograms?|g|grams?|gm|bunch(?:es)?)?\b/);
  if (!m) return null;
  const amount = Number(m[1].replace(',', '.'));
  const u = m[2] || '';
  const unit = /^k/.test(u) ? 'kg' : /^g/.test(u) ? 'g' : /^bunch/.test(u) ? 'bunches' : 'items';
  return amount > 0 ? { amount, unit } : null;
}


const title = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const list = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const lightText = (l) => ({ full_sun: 'full sun', partial_sun: 'part sun', partial_shade: 'part shade', full_shade: 'shade', bright_indirect: 'bright, indirect light', medium_indirect: 'medium, indirect light', low_light: 'low light' })[l] || l;

const LOG_VERBS = [
  [/\b(watered|gave (it|them|\w+) (a )?(drink|water))\b/, 'water'],
  [/\b(fed|fertili[sz]ed)\b/, 'fertilize'],
  [/\b(pruned|trimmed|cut back|pinched)\b/, 'prune'],
  [/\b(repotted|re-potted)\b/, 'repot'],
  [/\b(misted|sprayed)\b/, 'mist'],
  [/\b(harvested|picked)\b/, 'harvest'],
  [/\b(rotated|turned)\b/, 'rotate'],
  [/\b(checked (it |them )?for (pests|bugs))\b/, 'pest_check'],
];
const TASK_WORDS = [[/water/, 'water'], [/feed|fertili/, 'fertilize'], [/prune|trim|pinch/, 'prune'], [/repot/, 'repot'], [/mist/, 'mist'], [/harvest|pick/, 'harvest'], [/rotate|turn/, 'rotate'], [/pest|bug|spray/, 'pest_check']];
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const HELP = `I’m Fern, Verdant’s built-in garden helper. Try asking me:
- **“What needs doing today?”**
- **“How’s my garden doing?”**
- **“Will it rain this week?”**
- **“How do I care for basil?”**
- **“I watered the tomatoes”** (I’ll log it)
- **“Remind me to feed the roses on Friday”**
- **“Why are my leaves turning yellow?”**
- Send a **photo** and I’ll tell you what plant it is.`;

function plantsIn(gardenId) {
  return all('SELECT * FROM plants WHERE garden_id = ? ORDER BY nickname', gardenId);
}

/** Garden plants mentioned in the text, by nickname or species (plural forms allowed). */
function mentioned(text, plants) {
  const t = ` ${text.toLowerCase()} `;
  if (/\b(all|every|everything)\b.*\b(plants?|garden|everything)\b|\beverything\b|\ball of them\b/.test(t)) return { all: true, plants };
  const hits = plants.filter((p) => [p.nickname, p.common_name].filter(Boolean).some((n) => {
    const name = n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${name}(e?s)?\\b`).test(t);
  }));
  return { all: false, plants: hits };
}

/** Parses "today", "tomorrow", "in 3 days", "next week", "on friday" -> days from now. */
function whenIn(text, tz) {
  const t = text.toLowerCase();
  if (/\btoday|tonight|this evening\b/.test(t)) return 0;
  if (/\btomorrow\b/.test(t)) return 1;
  let m = t.match(/\bin (\d+|a|an|one|two|three) (day|days|week|weeks)\b/);
  if (m) {
    const n = { a: 1, an: 1, one: 1, two: 2, three: 3 }[m[1]] ?? Number(m[1]);
    return m[2].startsWith('week') ? n * 7 : n;
  }
  if (/\bnext week\b/.test(t)) return 7;
  const wd = WEEKDAYS.findIndex((d) => t.includes(d));
  if (wd >= 0) {
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: tz || 'UTC' }));
    return ((wd - now.getDay() + 7) % 7) || 7;
  }
  return null;
}

function careSummary(name, profile, focus) {
  const c = profile.care || {};
  const lines = {
    water: c.water && `💧 **Water** about every ${c.water.interval_days} day${c.water.interval_days === 1 ? '' : 's'}. ${c.water.notes || ''}`.trim(),
    light: c.light && `☀️ **Light:** ${lightText(c.light.level)}${c.light.hours_min ? `, at least ${c.light.hours_min} h of direct sun` : ''}.`,
    temp: c.temperature && `🌡️ **Temperature:** best at ${c.temperature.ideal_min_c}–${c.temperature.ideal_max_c}°C; ${c.temperature.min_c <= 0 ? `hardy down to about ${c.temperature.min_c}°C` : `protect it below ${c.temperature.min_c}°C`}.`,
    soil: c.soil && `🪴 **Soil:** ${(c.soil.types || []).join(' or ')}${c.soil.ph_min ? `, pH ${c.soil.ph_min}–${c.soil.ph_max}` : ''}.`,
    feed: c.fertilizer && `🌱 **Feed:** ${c.fertilizer.type?.toLowerCase() || 'balanced feed'} about every ${c.fertilizer.interval_days} days. ${c.fertilizer.notes || ''}`.trim(),
    prune: c.pruning && `✂️ **Pruning:** ${c.pruning}`,
    harvest: profile.growth?.harvest_info && `🧺 **Harvest:** ${profile.growth.harvest_info}${profile.growth.days_to_maturity ? ` (about ${profile.growth.days_to_maturity} days from planting)` : ''}`,
    safety: profile.toxicity && `🐾 **Pets:** ${profile.toxicity.pets}. **People:** ${profile.toxicity.humans}.`,
    tips: c.seasonal_tips && `📅 ${c.seasonal_tips}`,
  };
  if (focus && lines[focus]) return `${lines[focus]}${['water', 'temp'].includes(focus) && lines.tips ? `\n\n${lines.tips}` : ''}`;
  return [`Here’s how to look after **${name}**:`, '', ...['water', 'light', 'temp', 'soil', 'feed', 'prune', 'harvest', 'safety', 'tips'].map((k) => lines[k]).filter(Boolean).map((l) => `- ${l}`)].join('\n');
}

const FOCUS = [[/\bwater|thirsty|how often\b/, 'water'], [/\bsun|light|shade|bright\b/, 'light'], [/\btemperature|cold|hot|heat|frost\b/, 'temp'], [/\bsoil|ph\b/, 'soil'], [/\bfeed|fertili[sz]|food\b/, 'feed'], [/\bprune|trim|cut\b/, 'prune'], [/\bharvest|pick|ready\b/, 'harvest'], [/\btoxic|poison|pets?|cats?|dogs?|safe|eat\b/, 'safety']];

const PROBLEMS = [
  [/yellow/, 'Yellow leaves', 'Most often **too much water** (soil stays wet) or, if only the old lower leaves yellow, **hunger**: give a balanced feed. Yellowing with dry soil means it needs a drink.'],
  [/brown (tips|edges)|crispy/, 'Brown, crispy tips', 'Usually **underwatering**, **dry air** or **too much sun**. Water deeply when the top few cm are dry, and keep it away from heaters.'],
  [/spots?|blotch/, 'Spots on leaves', 'Often a **fungal leaf spot**, especially after wet weather. Remove affected leaves, water the soil rather than the leaves, and give it airflow.'],
  [/wilt|droop|floppy/, 'Wilting', 'Feel the soil. **Dry**: water it slowly and deeply. **Wet**: stop watering; the roots may be rotting. In strong heat, plants can wilt at midday and recover by evening.'],
  [/powder|mildew|white/, 'White powder', 'That’s **powdery mildew**. Cut off the worst leaves, improve airflow, and spray with diluted milk (1:9) or a sulphur fungicide.'],
  [/aphid|bug|pest|insect|mite|whitefly|mealy|scale|sticky/, 'Pests', 'Rinse them off with a strong spray of water, then use **insecticidal soap or neem oil** every 5–7 days, three times. Check under the leaves.'],
  [/holes?|chewed|eaten|slug|snail|caterpillar/, 'Holes in leaves', 'Look for **slugs, snails or caterpillars** at dusk and pick them off. A slug barrier or a Bt spray for caterpillars helps.'],
  [/rot|mushy|black stem/, 'Rot', 'A soft, dark stem base is **rot** from wet soil. Cut away mushy roots, repot in fresh well-draining mix, and water much less.'],
  [/leggy|stretch|lean/, 'Leggy growth', 'It’s reaching for **more light**. Move it somewhere brighter and pinch back the tips to make it bushier.'],
  [/dying|sick|unhealthy|not (doing )?well|wrong/, 'Unwell plant', 'Check the soil moisture first (too wet or too dry causes most problems), then look under the leaves for pests.'],
];

/** Builds the reply. ctx: { garden, user, forecast, runTool(name, input) }. */
export async function freeFern({ text, photos = [], ctx }) {
  const { garden, forecast } = ctx;
  const t = (text || '').toLowerCase().trim();
  const plants = plantsIn(garden.id);
  const tools = [];
  let changed = false;
  const use = async (label, name, input = {}) => { tools.push(label); return ctx.runTool(name, input); };
  const reply = (s) => ({ text: s, tools, changed });

  // A photo: identify it.
  if (photos.length) {
    if (!freeIdAvailable()) return reply('I can’t identify photos yet: plant ID isn’t set up on this server.');
    tools.push('Identifying the plant');
    try {
      const r = await freeIdentify({ photos, garden, forecast });
      if (!r.is_plant) return reply(`I couldn’t recognise a plant in that photo. ${r.photo_tip}`);
      const sure = r.confidence >= 0.6 ? 'This looks like' : 'My best guess is';
      const alts = r.alternatives?.length ? `\n\nIt could also be ${list(r.alternatives.map((a) => `**${a.common_name}**`))}.` : '';
      return reply(`${sure} **${r.common_name}** (*${r.scientific_name}*), ${Math.round(r.confidence * 100)}% sure.${alts}\n\n${r.about}\n\n${careSummary(r.common_name, r)}\n\nTo add it with reminders, use **Identify** on the + menu.`);
    } catch (e) { return reply(`I couldn’t identify that photo: ${e.message}`); }
  }

  if (!t) return reply(HELP);
  if (/^(hi|hello|hey|good (morning|afternoon|evening)|yo|hiya)\b/.test(t) && t.split(' ').length <= 4) {
    return reply(`Hi ${ctx.user.name?.split(' ')[0] || 'there'}! 🌿 ${plants.length ? `You have ${plants.length} plant${plants.length === 1 ? '' : 's'} in ${garden.name}.` : ''} What can I help with?\n\n${HELP.split('\n').slice(1).join('\n')}`);
  }
  if (/^(thanks|thank you|thx|cheers|great|ok|okay|cool|nice)\b/.test(t)) return reply('You’re welcome! Happy growing 🌱');
  if (/\b(help|what can you do|how do you work)\b/.test(t)) return reply(HELP);

  const { all: everyone, plants: named } = mentioned(t, plants);

  // "I watered the tomatoes" -> log it.
  const logType = LOG_VERBS.find(([re]) => re.test(t))?.[1];
  if (logType && !/\?$/.test(t) && !/\b(should|when|how|do i|did i|remind|reminder)\b/.test(t)) {
    let targets = everyone ? plants : named;
    if (everyone && logType !== 'note') {
      const withTask = all('SELECT DISTINCT plant_id FROM care_tasks WHERE type = ? AND active = 1', logType).map((r) => r.plant_id);
      const due = plants.filter((p) => withTask.includes(p.id));
      if (due.length) targets = due;
    }
    if (!targets.length) {
      return reply(plants.length ? `Which plant? You have ${list(plants.map((p) => `**${p.nickname}**`))}. Try “I watered ${plants[0].nickname}”.` : 'There are no plants in this garden yet. Add one first!');
    }
    const done = [];
    const amount = logType === 'harvest' && targets.length === 1 ? parseAmount(t) : null;
    for (const p of targets) {
      const r = await use('Updating the journal', 'log_care', { plant_id: p.id, type: logType, ...(amount || {}) });
      done.push(r.next_due ? `**${p.nickname}** (next: ${new Date(r.next_due).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: garden.timezone || 'UTC' })})` : `**${p.nickname}**`);
    }
    changed = true;
    const verb = { water: 'watering', fertilize: 'feeding', prune: 'pruning', repot: 'repotting', mist: 'misting', harvest: 'harvest', rotate: 'turning', pest_check: 'pest check' }[logType];
    if (logType === 'harvest') {
      const total = harvestTotals(all("SELECT data, created_at FROM care_logs WHERE plant_id = ? AND type = 'harvest'", targets[0].id).map((l) => ({ ...l, data: parse(l.data, null) })));
      return reply(`Nice harvest! 🧺 I logged ${amount ? `**${amount.amount} ${amount.unit === 'items' ? 'picked' : amount.unit}** from ` : 'it for '}${list(done)}.${targets.length === 1 ? ` That’s ${fmtHarvest(total)} from ${targets[0].nickname} so far.` : ''}${amount ? '' : ' Tip: add an amount next time, like “I picked 300 g of tomatoes”.'}`);
    }
    return reply(`Done! I logged the ${verb} for ${list(done)}. ✅`);
  }

  // "Remind me to feed the roses on Friday"
  if (/\bremind me\b|\b(add|set|create) (a )?reminder\b/.test(t)) {
    if (!named.length) return reply(plants.length ? `Which plant is the reminder for? You have ${list(plants.map((p) => `**${p.nickname}**`))}.` : 'Add a plant first, then I can set reminders for it.');
    const inDays = whenIn(t, garden.timezone) ?? 0;
    const every = t.match(/\bevery (\d+) (day|days|week|weeks)\b/);
    const repeat = every ? Number(every[1]) * (every[2].startsWith('week') ? 7 : 1) : /\bevery week|weekly\b/.test(t) ? 7 : null;
    const type = TASK_WORDS.find(([re]) => re.test(t))?.[1] || 'custom';
    let label = (t.match(/\bto (.+)/)?.[1] || '').replace(/\b(today|tomorrow|tonight|in \w+ (days?|weeks?)|next week|on \w+day|every \d+ \w+|every week|weekly)\b.*$/, '').trim();
    for (const p of named) for (const n of [p.nickname, p.common_name].filter(Boolean)) label = label.replace(new RegExp(`\\b(the |my )?${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(e?s)?\\b`, 'g'), '');
    label = label.replace(/\s+/g, ' ').replace(/\b(for|on|of)\s*$/, '').trim();
    label = title(label || ({ water: 'Water', fertilize: 'Feed', prune: 'Prune', repot: 'Repot', mist: 'Mist', harvest: 'Harvest', rotate: 'Rotate', pest_check: 'Check for pests' }[type] || 'Check on it'));
    const made = [];
    for (const p of named) {
      await use('Adding a reminder', 'add_reminder', { plant_id: p.id, label: label.slice(0, 40), type, in_days: inDays, ...(repeat ? { repeat_every_days: repeat } : {}) });
      made.push(`**${p.nickname}**`);
    }
    changed = true;
    const when = inDays === 0 ? 'today' : inDays === 1 ? 'tomorrow' : `in ${inDays} days`;
    return reply(`Reminder set for ${list(made)}: “${label}” ${when} at 9 am${repeat ? `, then every ${repeat} days` : ''}. 🔔`);
  }

  // "Water the basil every 3 days"
  const intervalMatch = t.match(/\b(water|feed|fertili[sz]e|mist|prune)\b.*\bevery (\d+) (day|days|week|weeks)\b/);
  if (intervalMatch && named.length && !/\?$/.test(t)) {
    const type = TASK_WORDS.find(([re]) => re.test(intervalMatch[1]))?.[1];
    const days = Number(intervalMatch[2]) * (intervalMatch[3].startsWith('week') ? 7 : 1);
    const out = [];
    for (const p of named) {
      const r = await use('Updating the schedule', 'set_task_interval', { plant_id: p.id, type, interval_days: days });
      out.push(r.error ? r.error : `**${p.nickname}**`);
    }
    changed = true;
    return reply(`Updated: ${list(out)} now ${named.length === 1 ? 'repeats' : 'repeat'} every ${days} days.`);
  }

  // Harvest totals.
  if (/\bhow much\b.*\b(harvest\w*|picked|grown|got)\b|\bharvest(s|ed)? (total|so far|this (year|month|week))\b|\btotal harvest\b/.test(t)) {
    tools.push('Adding up your harvests');
    const since = /\bthis week\b/.test(t) ? '-7 days' : /\bthis month\b/.test(t) ? '-30 days' : '-365 days';
    const label = since === '-7 days' ? 'this week' : since === '-30 days' ? 'in the last 30 days' : 'in the last year';
    const rows = all(`SELECT l.data, l.created_at, p.id AS plant_id, p.nickname FROM care_logs l JOIN plants p ON p.id = l.plant_id
                      WHERE p.garden_id = ? AND l.type = 'harvest' AND l.created_at >= datetime('now', ?)`, garden.id, since).map((l) => ({ ...l, data: parse(l.data, null) }));
    const pick = named.length ? rows.filter((r) => named.some((p) => p.id === r.plant_id)) : rows;
    if (!pick.length) return reply(`No harvests logged ${label}${named.length ? ` for ${named[0].nickname}` : ''}. When you pick something, tell me (“I picked 200 g of basil”) or tap **Harvested** on the plant.`);
    const per = {};
    for (const r of pick) (per[r.nickname] ||= []).push(r);
    const lines = Object.entries(per).map(([n, rs]) => ({ n, h: harvestTotals(rs) })).sort((a, b) => b.h.grams - a.h.grams || b.h.harvests - a.h.harvests);
    return reply(`🧺 **${fmtHarvest(harvestTotals(pick))}** harvested ${label}:\n${lines.map(({ n, h }) => `- **${n}:** ${fmtHarvest(h)}`).join('\n')}\n\nSee charts on the **Progress** page.`);
  }

  // Growing from seed: depth, soaking, saving, why nothing came up.
  const seedy = seedAnswer(t, garden);
  if (seedy) { tools.push('Looking in the seed guide'); return reply(seedy); }

  // Sowing calendar.
  const sowAsk = /\b(sow|sowing|seeds?)\b|\bwhen (do|should|can|to) (i )?(plant|grow|start)\b|\bwhat (can|could|should) i (plant|grow|sow)\b|\b(plant|grow) (this|next) month\b/.test(t);
  if (sowAsk && garden.lat != null) {
    tools.push('Checking your sowing calendar');
    let climate;
    try { climate = await getClimate(garden.lat, garden.lon); } catch { climate = null; }
    if (climate) {
      const month = Number(new Intl.DateTimeFormat('en-CA', { timeZone: garden.timezone || 'UTC', month: 'numeric' }).format(new Date())) - 1;
      const hitKey = lookupByName(t)?.key;
      if (hitKey && LIBRARY[hitKey]) {
        let cal;
        try { cal = cropCalendar(hitKey, climate); } catch { cal = null; }
        if (cal) {
          const sowM = cal.months.map((m, i) => (m.sow ? MONTHS[i] : null)).filter(Boolean);
          const inM = cal.months.map((m, i) => (m.indoors ? MONTHS[i] : null)).filter(Boolean);
          if (!cal.suitable) return reply(`**${cal.name}:** ${cal.note}`);
          const when = cal.allYear ? 'any month of the year' : list(sowM);
          return reply(`**${cal.name}** where you are: ${cal.howLabel.toLowerCase()} in **${when}**.${inM.length ? ` Start seeds in trays indoors in ${list(inM)}.` : ''}${cal.days ? ` Ready about ${cal.days} days later.` : ''}${cal.tip ? `\n\n💡 ${cal.tip}` : ''}${cal.note ? `\n\n${cal.note}` : ''}\n\nSee the full year on the **Sowing calendar**.`);
        }
      }
      const next = /\bnext month\b/.test(t) ? (month + 1) % 12 : month;
      const crops = Object.keys(LIBRARY).map((k) => { try { return cropCalendar(k, climate); } catch { return null; } }).filter(Boolean);
      const now = crops.filter((c) => c.months[next].sow === 'good');
      const trays = crops.filter((c) => c.months[next].indoors);
      if (!now.length && !trays.length) return reply(`${MONTHS[next]} is a quiet month for sowing where you are. Check the **Sowing calendar** to plan ahead.`);
      const byCat = (cat) => now.filter((c) => c.category === cat).map((c) => c.name);
      const parts = [['vegetable', '🥕 Vegetables'], ['herb', '🌿 Herbs'], ['flower', '🌸 Flowers'], ['fruit', '🍓 Fruit']]
        .map(([c, l]) => (byCat(c).length ? `- **${l}:** ${byCat(c).join(', ')}` : null)).filter(Boolean);
      return reply(`Good to sow or plant in **${MONTHS[next]}** where you are:\n${parts.join('\n')}${trays.length ? `\n- **🪴 Start in trays:** ${trays.map((c) => c.name).join(', ')}` : ''}\n\nOpen the **Sowing calendar** for the full year.`);
    }
  }

  // Problems and symptoms.
  const problem = PROBLEMS.find(([re]) => re.test(t));
  if (problem && /\b(why|what|how|help|turning|keep|has|have|got|there are|are|is|my)\b/.test(t)) {
    const p = named[0];
    const extra = p ? (parse(p.profile, {}).care?.common_problems || []).map((x) => `- **${x.problem}:** ${x.signs}. ${x.fix}`).join('\n') : '';
    return reply(`**${problem[1]}:** ${problem[2]}${extra ? `\n\nCommon problems for ${p.nickname}:\n${extra}` : ''}\n\nFor a closer look, open ${p ? `**${p.nickname}**` : 'the plant'} and tap **Health check**: tick what you see and I’ll weigh it against its watering and the weather.`);
  }

  // Care guides: a plant in the garden, or any plant in the library.
  const focus = FOCUS.find(([re]) => re.test(t))?.[1];
  const careAsk = /\b(how|what|when|should|does|do|can|is|care|grow|tips?|look after|about|need|like)\b/.test(t);
  if (named.length && careAsk && !/\b(due|today|schedule|overdue|this week)\b/.test(t)) {
    const p = named[0];
    tools.push('Reading the plant’s journal');
    return reply(careSummary(p.nickname, parse(p.profile, {}), focus));
  }

  // What's due?
  if (/\b(what|which|anything).*(need|due|do|water|attention)|\b(to-?do|tasks?|schedule|overdue|chores|jobs)\b|\bdue\b/.test(t)) {
    const days = /\btoday|now\b/.test(t) ? 0 : /\btomorrow\b/.test(t) ? 1 : 7;
    const rows = await use('Checking the care schedule', 'get_care_schedule', { days_ahead: days });
    if (!rows.length) return reply(`Nothing is due ${days === 0 ? 'today' : days === 1 ? 'by tomorrow' : 'this week'}. Enjoy the garden! 🌿`);
    const fmt = (iso) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: garden.timezone || 'UTC' });
    const overdue = rows.filter((r) => r.overdue);
    const later = rows.filter((r) => !r.overdue);
    const lines = [];
    if (overdue.length) lines.push(`**Due now (${overdue.length}):**`, ...overdue.map((r) => `- ${r.label}: **${r.plant}**${r.adjusted_note ? ` (${r.adjusted_note})` : ''}`));
    if (later.length) lines.push('', `**Coming up:**`, ...later.map((r) => `- ${fmt(r.next_due)}: ${r.label}, **${r.plant}**`));
    return reply(`${lines.join('\n').trim()}\n\nTell me when you’ve done one (“I watered ${overdue[0]?.plant || later[0].plant}”) and I’ll tick it off.`);
  }

  // What to plant now.
  if (/\bwhat (can|could|should) i (plant|grow|sow)\b|\b(suggest|recommend)\b.*\bplants?\b|\bwhat (grows|will grow) (well )?here\b/.test(t)) {
    tools.push('Checking your weather and season');
    const { spot, plants: picks } = suggestForGarden(garden, forecast);
    if (!picks.length) return reply('I couldn’t find a good match. Try setting your garden’s location and soil in **Garden** settings.');
    const basis = [spot.lows != null ? `this week’s ${spot.lows}–${spot.highs}°C` : null, spot.soil ? `${spot.soil} soil` : null, `about ${spot.hours} h of sun`].filter(Boolean);
    return reply(`Based on ${list(basis)}, these would do well right now:\n${picks.map((p) => `- **${p.name}** (${p.category}): ${p.why}`).join('\n')}\n\nFor a specific spot, try **Spot check** on the + menu.`);
  }

  // Weather.
  if (/\b(weather|rain|forecast|hot|heat|cold|frost|temperature|wind|sunny|storm|humid|uv)\b/.test(t)) {
    if (garden.lat == null) return reply('This garden has no location yet, so I can’t check the weather. Set it in **Garden** settings.');
    const w = await use('Checking the forecast', 'get_weather');
    if (w.error) return reply(w.error);
    const days = w.daily.slice(0, 5).map((d, i) => `- **${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : new Date(d.date).toLocaleDateString('en-GB', { weekday: 'long' })}:** ${d.text}, ${Math.round(d.min)}–${Math.round(d.max)}°C${d.rain >= 1 ? `, ${Math.round(d.rain)} mm rain (${d.rainChance}%)` : ''}`);
    const warn = w.warnings.length ? `\n\n**Heads-up for your plants:**\n${w.warnings.map((a) => `- ${a.title}. ${a.body}`).join('\n')}` : '\n\nNothing in the forecast should worry your plants.';
    return reply(`Right now it’s **${Math.round(w.current.temp)}°C** and ${w.current.text.toLowerCase()} in ${garden.location_name?.split(',')[0] || garden.name}.\n\n${days.join('\n')}${warn}`);
  }

  // Progress.
  if (/\b(progress|how('?s| is| are)( my)? (garden|plants|things|everything)|doing|stats|statistics|streak|summary|report|overview)\b/.test(t)) {
    const p = await use('Measuring garden progress', 'get_garden_progress', { days: 30 });
    if (!p.plantCount) return reply('Your garden is empty so far. Add your first plant from the + button!');
    const cats = Object.entries(p.byCategory).map(([c, n]) => `${n} ${c}${n === 1 ? '' : 's'}`);
    const sick = (p.byStatus.sick || 0) + (p.byStatus.needs_attention || 0);
    const lines = [
      `**${garden.name}** has **${p.plantCount} plant${p.plantCount === 1 ? '' : 's'}** (${list(cats)}).`,
      '',
      `- 💚 Health: **${p.healthScore}%** doing well${sick ? `, ${sick} need${sick === 1 ? 's' : ''} attention` : ''}`,
      `- ✅ ${p.careActions} care action${p.careActions === 1 ? '' : 's'} in the last 30 days, on ${p.activeDays} day${p.activeDays === 1 ? '' : 's'}`,
      `- 🔥 Streak: **${p.streak} day${p.streak === 1 ? '' : 's'}** in a row`,
      p.newPlants ? `- 🌱 ${p.newPlants} new plant${p.newPlants === 1 ? '' : 's'} this month` : null,
      p.overdue ? `- ⏰ ${p.overdue} task${p.overdue === 1 ? ' is' : 's are'} overdue` : '- ⏰ Nothing overdue',
    ].filter((l) => l != null);
    const next = p.overdue ? 'Next step: ask me **“what needs doing?”** to catch up.' : sick ? 'Next step: run a **Health check** on the plants that need attention.' : 'You’re doing great. Keep it up! 🌿';
    return reply(`${lines.join('\n')}\n\n${next}`);
  }

  // Recent activity / who did what.
  if (/\b(who|recent|activity|history|last time|when did)\b/.test(t)) {
    const rows = await use('Reading recent activity', 'get_recent_activity', { limit: 10 });
    const filtered = named.length ? rows.filter((r) => named.some((p) => p.nickname === r.plant)) : rows;
    if (!filtered.length) return reply('No care has been logged yet.');
    return reply(`Recent activity:\n${filtered.slice(0, 8).map((r) => `- ${new Date(r.created_at.replace(' ', 'T') + 'Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: **${r.by || 'Someone'}**, ${r.type.replace('_', ' ')} → ${r.plant}${r.note && !['added', 'health'].includes(r.type) ? ` (${r.note.length > 60 ? `${r.note.slice(0, 57).replace(/\s+\S*$/, '')}…` : r.note})` : ''}`).join('\n')}`);
  }

  // List plants.
  if (/\b(list|show|which|what)\b.*\bplants\b|\bhow many plants\b|\bmy plants\b/.test(t)) {
    const rows = await use('Looking through your plants', 'list_plants', {});
    if (!rows.length) return reply('No plants yet. Tap **+** to add your first!');
    return reply(`You have ${rows.length} plant${rows.length === 1 ? '' : 's'}:\n${rows.map((p) => `- **${p.name}**${p.species && p.species !== p.name ? ` (${p.species})` : ''}: ${p.status.replace('_', ' ')}${p.next_task ? `, next: ${p.next_task}` : ''}`).join('\n')}`);
  }

  // Any plant from the library ("how do I grow mint?").
  const hit = lookupByName(t);
  if (hit) {
    const name = displayName(hit.key) || title(hit.key);
    const profile = buildProfile(hit.entry, { forecast, indoor: garden.setting === 'indoor' });
    return reply(`${careSummary(name, profile, focus)}\n\nWant to grow it? Tap **+** and add “${name}”, and I’ll set up its reminders.`);
  }

  if (named.length) return reply(careSummary(named[0].nickname, parse(named[0].profile, {})));

  return reply(`I’m not sure about that one. I’m the built-in helper, so I stick to your garden and common plants.\n\n${HELP.split('\n').slice(1).join('\n')}`);
}
