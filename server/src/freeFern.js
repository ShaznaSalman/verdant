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

