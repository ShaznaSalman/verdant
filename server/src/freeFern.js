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

