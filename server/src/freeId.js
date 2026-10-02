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

