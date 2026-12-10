import { api } from './api.js';

let cached = null;
/** The seed guide doesn't change while the app is open, so it's fetched once. */
export function loadGuide() {
  cached ||= api('/seed-guide').then((d) => d.guide).catch((e) => { cached = null; throw e; });
  return cached;
}

const bare = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/ \(.*/, '');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The guide entry a typed name belongs to. The longest name wins, as on the server. */
export function matchGuide(guide, name) {
  const t = bare(name || '');
  let best = null, len = 0;
  for (const g of guide) for (const n of [g.name, ...(g.also || [])].map(bare)) if (n.length > len && new RegExp(`\\b${esc(n)}(e?s)?\\b`).test(t)) { best = g; len = n.length; }
  return best;
}

export const STEP = {
  sprout: { title: 'Look for sprouts', how: 'Keep the soil damp, not soggy.', done: 'They’ve sprouted', step: 'sprouted' },
  late: { title: 'No sprouts yet?', how: 'They’re later than usual. Check that they’re damp and warm, then give them a few more days or sow again.', done: 'They’ve sprouted', step: 'sprouted' },
  thin: { title: 'Thin them out', how: 'Keep the strongest and snip the rest, so they don’t compete.', done: 'Thinned', step: 'thinned' },
  harden: { title: 'Toughen them up', how: 'Stand them outside for a little longer each day for a week.', done: 'They’re used to it', step: 'hardened' },
  plant: { title: 'Plant them out', how: 'Choose a place, water them in, and shade them for a day or two.' },
};

export const niceDate = (d, year) => new Date(`${d}T12:00`).toLocaleDateString([], { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
/** "from 24 Dec", "now" */
export const stepWhen = (step, today) => (step.id === 'late' ? '' : step.due <= today ? (step.id === 'sprout' ? 'any day now' : 'now') : `from ${niceDate(step.due)}`);
export const depth = (d) => (d === 0 ? 'On the surface' : d < 1 ? `${Math.round(d * 10)} mm deep` : `${d} cm deep`);
export const keeps = (g) => (g.years === 0 ? 'Sow fresh only' : g.years >= 20 ? 'Many years' : `About ${g.years} year${g.years === 1 ? '' : 's'}`);
