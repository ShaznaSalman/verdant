// Free identification: Pl@ntNet names the plant, the built-in library supplies care,
// Wikipedia supplies a description, and the forecast tunes watering. No Claude needed.
import fs from 'node:fs';
import path from 'node:path';
import { UPLOAD_DIR } from './db.js';
import { lookup, lookupByName, LIBRARY, displayName } from './careLibrary.js';
import { classifyLocal, localModelEnabled } from './localModel.js';

const UA = { 'User-Agent': 'Verdant-garden-app/1.0' };
export const plantNetEnabled = () => !!process.env.PLANTNET_API_KEY;

export class FreeIdError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

/** Calls Pl@ntNet. Returns [] when it finds no plant. */
export async function plantNet(photos) {
  const key = process.env.PLANTNET_API_KEY;
  if (!key) return null;
  const form = new FormData();
  for (const p of photos) {
    const buf = fs.readFileSync(path.join(UPLOAD_DIR, path.basename(p)));
    form.append('images', new Blob([buf], { type: 'image/jpeg' }), path.basename(p));
    form.append('organs', 'auto');
  }
  const url = `https://my-api.plantnet.org/v2/identify/all?api-key=${encodeURIComponent(key)}&lang=en&nb-results=5&include-related-images=true`;
  let res;
  try { res = await fetch(url, { method: 'POST', body: form, headers: UA, signal: AbortSignal.timeout(30000) }); }
  catch { throw new FreeIdError('Couldn’t reach Pl@ntNet. Check the server’s internet connection and try again.', 503); }
  if (res.status === 404) return [];
  if (res.status === 401 || res.status === 403) throw new FreeIdError('The Pl@ntNet key was rejected. Check PLANTNET_API_KEY in .env.', 503);
  if (res.status === 429) throw new FreeIdError('Today’s free Pl@ntNet identifications are used up. Try again tomorrow.', 429);
  if (!res.ok) throw new FreeIdError(`Pl@ntNet returned an error (${res.status}). Try again shortly.`, 502);
  const data = await res.json();
  return (data.results || []).map((r) => ({
    scientific: r.species?.scientificNameWithoutAuthor,
    genus: r.species?.genus?.scientificNameWithoutAuthor,
    family: r.species?.family?.scientificNameWithoutAuthor,
    common: r.species?.commonNames || [],
    score: r.score,
    images: (r.images || []).slice(0, 3).map((i) => i.url?.m || i.url?.s).filter(Boolean),
  }));
}

/** Wikipedia summary: { text, title, image } or null. */
export async function wikiSummary(name) {
  if (!name) return null;
  try {
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name.replace(/ /g, '_'))}`, { headers: UA, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const d = await res.json();
    if (d.type === 'disambiguation' || !d.extract) return null;
    return { text: d.extract.split(/(?<=\.)\s+/).slice(0, 3).join(' '), title: d.title, image: d.thumbnail?.source || null };
  } catch { return null; }
}

const title = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const list = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs.at(-1)}`);

/** Turns a library entry into the same profile shape the Claude path produces. */
export function buildProfile(entry, { forecast, indoor } = {}) {
  let water = entry.water;
  let weatherNote = '';
  if (forecast && !indoor && entry.category !== 'houseplant') {
    const days = forecast.daily.slice(0, 7);
    const avgMax = days.reduce((s, d) => s + d.max, 0) / days.length;
    const rain = days.reduce((s, d) => s + (d.rain || 0), 0);
    if (avgMax >= 30) { water = Math.max(1, Math.round(water * 0.7)); weatherNote = `It’s hot where you are (highs around ${Math.round(avgMax)}°C), so ${entry.aquatic ? 'the water will drop faster' : 'water a little more often'}.`; }
    else if (avgMax < 15) { water = Math.round(water * 1.5); weatherNote = `It’s cool where you are (highs around ${Math.round(avgMax)}°C), so ${entry.aquatic ? 'it will need topping up less' : 'water less often'}.`; }
    if (rain >= 25 && !entry.aquatic) weatherNote += ` About ${Math.round(rain)} mm of rain is forecast this week: check the soil before watering outdoors.`;
  }
  const [min, idealMin, idealMax, max] = entry.t;
  const coldNote = forecast && !indoor && Math.min(...forecast.daily.map((d) => d.min)) < min
    ? ` Nights this week drop below ${min}°C, which can harm it: move it somewhere sheltered or cover it.` : '';
  const profile = {
    category: entry.category,
    difficulty: entry.difficulty,
    toxicity: entry.toxicity,
    growth: { lifecycle: entry.lifecycle, mature_height_cm: entry.height, growth_rate: entry.rate, days_to_maturity: entry.days, harvest_info: entry.harvest },
    care: {
      water: { interval_days: water, amount: entry.category === 'succulent' ? 'Soak, then let it dry out completely' : 'Water slowly until it drains from the bottom', notes: 'Check the top few centimetres of soil first: water only when it feels dry.' },
      light: { level: entry.light, hours_min: entry.hours, notes: '' },
      temperature: { min_c: min, max_c: max, ideal_min_c: idealMin, ideal_max_c: idealMax },
      humidity: { level: entry.humidity, notes: entry.humidity === 'high' ? 'Group plants together or stand the pot on a tray of wet pebbles.' : '' },
      soil: { types: entry.soil, ph_min: entry.ph[0], ph_max: entry.ph[1], notes: 'Good drainage matters more than anything.' },
      fertilizer: { interval_days: entry.feed || 60, type: entry.category === 'succulent' ? 'Cactus feed at half strength' : 'Balanced liquid feed', notes: entry.feed ? 'Feed in the growing season; pause in cold or dormant months.' : 'Rarely needs feeding.' },
      pruning: entry.pruning || 'Remove dead, damaged or yellow leaves at the base.',
      repotting: entry.category === 'houseplant' || entry.category === 'succulent' ? 'Repot into a pot one size larger when roots fill the pot, ideally in spring.' : '',
      propagation: '',
      common_problems: (entry.problems || []).map(([problem, signs, fix]) => ({ problem, signs, fix })),
      seasonal_tips: (weatherNote + coldNote).trim(),
    },
  };
  if (entry.aquatic) pondCare(profile, entry);
  return profile;
}

/** A pond plant is never left to dry out, so the usual advice about soil and drainage is swapped for its own. */
function pondCare(profile, entry) {
  const floats = entry.aquatic.startsWith('floating'), c = profile.care;
  profile.aquatic = true;
  Object.assign(c.water, { amount: 'Top the water up to its usual level', notes: `It lives in water, ${entry.aquatic}. Never let it dry out. Let tap water stand for a day first if you keep fish.` });
  Object.assign(c.soil, { types: floats ? ['none: it floats'] : entry.soil, notes: floats ? 'It feeds straight from the water.' : 'Use heavy garden loam or aquatic soil in a basket, with gravel on top. Potting mix floats away.' });
  Object.assign(c.fertilizer, { type: floats ? 'Nothing' : 'Pond plant tablet', notes: floats ? 'It needs no feeding.' : 'Push the tablet deep into the soil, not into the water, or you will feed the algae.' });
  c.humidity.notes = '';
  c.repotting = floats ? '' : 'Lift and divide it every 2–3 years, when the basket is full.';
}

/** Pl@ntNet first (most accurate); the offline model when there is no key or Pl@ntNet fails. */
async function recognise(photos) {
  let netError = null;
  if (plantNetEnabled()) {
    try { return { results: await plantNet(photos), source: 'Pl@ntNet' }; }
    catch (err) { netError = err; console.warn('Pl@ntNet failed, trying the offline model:', err.message); }
  }
  if (localModelEnabled()) {
    try { return { results: await classifyLocal(photos), source: 'Verdant offline model', fallback: !!netError }; }
    catch (err) { throw new FreeIdError(netError ? `${netError.message} ${err.message}` : err.message, err.status || 503); }
  }
  throw netError || new FreeIdError('Plant ID isn’t set up: add a free PLANTNET_API_KEY to .env, or turn on the offline model.', 503);
}

export const freeIdAvailable = () => plantNetEnabled() || localModelEnabled();

export async function freeIdentify({ photos, garden, forecast }) {
  const { results, source, fallback } = await recognise(photos);
  // The offline model always picks something, so it needs a higher bar than Pl@ntNet.
  const minScore = source === 'Pl@ntNet' ? 0.05 : 0.2;
  if (!results?.length || results[0].score < minScore) {
    return {
      is_plant: false, confidence: 0, common_name: '', scientific_name: '', family: '', category: 'other', about: '', alternatives: [],
      photo_tip: `${source === 'Pl@ntNet' ? 'Pl@ntNet' : 'Verdant'} couldn’t recognise a plant. Try a sharp close-up of a single leaf or flower in daylight, filling most of the frame.`,
      sources: [source],
    };
  }
  const top = results[0];
  const { entry, match } = lookup(top);
  const libName = displayName(top.scientific, top.genus);
  const wiki = (await wikiSummary(top.scientific)) || (top.scientific !== top.genus ? await wikiSummary(top.genus) : null) || (libName ? await wikiSummary(libName) : null);
  // Wikipedia titles plant pages by their common name when there is one ("Basil" for Ocimum basilicum).
  const wikiName = wiki?.title && wiki.title.toLowerCase() !== top.scientific.toLowerCase() && !wiki.title.includes(top.genus) ? wiki.title : null;
  const common = title(top.common[0]) || wikiName || libName || top.scientific;
  const profile = buildProfile(entry, { forecast, indoor: garden?.setting === 'indoor' });
  const careNote = match === 'family' ? 'Verdant doesn’t have a specific care guide for this plant yet, so these are general tips for its type. Adjust as you learn how it grows.' : null;
  const lowTip = source === 'Pl@ntNet'
    ? 'Not a confident match. Add a close-up of a leaf and a flower or fruit (up to 3 photos) for a better result.'
    : 'Not a confident match. Compare with the reference photo, and add a leaf close-up and a flower photo for a better result.';
  return {
    is_plant: true,
    confidence: Math.round(top.score * 100) / 100,
    common_name: common,
    scientific_name: top.scientific,
    family: top.family || '',
    about: wiki?.text || `${top.scientific} is a ${profile.category === 'other' ? 'plant' : profile.category}.`,
    fun_fact: null,
    origin: null,
    ...profile,
    alternatives: results.slice(1, 4).filter((r) => r.score >= 0.03).map((r) => ({
      common_name: title(r.common[0]) || displayName(r.scientific, r.genus) || r.scientific, scientific_name: r.scientific, confidence: Math.round(r.score * 100) / 100,
      how_to_tell_apart: 'Compare the leaf shape, edges and flowers with the reference photos.', images: r.images,
    })),
    reference_images: top.images?.length ? top.images : wiki?.image ? [wiki.image] : [],
    health_observation: null,
    photo_tip: top.species_candidates
      ? `This is ${/^[aeiou]/i.test(common) ? 'an' : 'a'} ${common.toLowerCase().includes(top.genus.toLowerCase()) ? common : `${common} (${top.genus})`}, but the exact species is hard to tell from this photo${top.species_candidates.length > 1 ? `: most likely ${list(top.species_candidates.map((n) => `*${n}*`))}` : ''}. The care guide below fits the whole group. A flower or leaf close-up can narrow it down.`
      : top.score < 0.5 ? lowTip : careNote,
    care_match: match,
    sources: [source, 'Verdant care library', ...(wiki ? ['Wikipedia'] : [])],
    ...(fallback ? { notice: 'Pl@ntNet wasn’t available, so Verdant’s offline model identified this one.' } : {}),
  };
}

export function freeProfileFromName(name, { forecast, indoor } = {}) {
  const hit = lookupByName(name);
  if (!hit) return null;
  const [genus, species] = hit.key.split(' ');
  return { scientific_name: species ? `${title(genus)} ${species}` : title(genus), ...buildProfile(hit.entry, { forecast, indoor }) };
}

export const libraryCount = () => Object.keys(LIBRARY).length;
