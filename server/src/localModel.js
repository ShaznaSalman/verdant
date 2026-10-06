// Offline plant recognition: the FloraSense model (about 10,000 species, MIT licence) running on
// this server through Transformers.js. Used when there is no Pl@ntNet key, or when Pl@ntNet fails.
// The int8 model (about 316 MB) downloads once into DATA_DIR/models on first start.
import path from 'node:path';
import { DATA_DIR, UPLOAD_DIR } from './db.js';

const MODEL_ID = process.env.LOCAL_PLANT_MODEL_ID || 'onnx-community/FloraSense-ONNX';
export const localModelEnabled = () => process.env.LOCAL_PLANT_MODEL !== 'off';

const state = { status: 'idle', progress: 0, error: null };
let loading = null;

export const localModelStatus = () => ({ ...state });

/** Starts the download/load in the background. Safe to call more than once. */
export function warmLocalModel() {
  if (!localModelEnabled()) return null;
  if (loading) return loading;
  state.status = 'loading';
  const files = new Map();
  loading = (async () => {
    const { pipeline, env } = await import('@huggingface/transformers');
    env.cacheDir = path.join(DATA_DIR, 'models');
    const classifier = await pipeline('image-classification', MODEL_ID, {
      dtype: 'int8',
      progress_callback: (p) => {
        if (p.status === 'progress' && p.total) {
          files.set(p.file, [p.loaded, p.total]);
          let loaded = 0, total = 0;
          for (const [l, t] of files.values()) { loaded += l; total += t; }
          state.progress = Math.round((loaded / total) * 100);
        }
      },
    });
    state.status = 'ready';
    state.progress = 100;
    console.log('Local plant model ready.');
    return classifier;
  })().catch((err) => {
    state.status = 'error';
    state.error = err.message;
    loading = null;
    console.warn('Local plant model failed to load:', err.message);
    throw err;
  });
  loading.catch(() => {});
  return loading;
}

// Labels look like "Monstera_deliciosa_Liebm_", "Hibiscus_rosa_sinensis_L_" (hyphen lost) or "Rosa_x_damascena_Mill_".
const NOT_EPITHET = new Set(['ex', 'de', 'van', 'von', 'var', 'subsp', 'f', 'x', 'et', 'in']);
export function parseLabel(label) {
  const parts = label.split('_').filter(Boolean);
  const genus = parts[0];
  let i = 1;
  let species = parts[i] || '';
  if (species === 'x' && parts[2]) { species = `× ${parts[2]}`; i = 2; }
  // A second lowercase word right after the epithet is the rest of a hyphenated epithet (rosa-sinensis).
  const next = parts[i + 1];
  if (next && /^[a-z]{3,}$/.test(next) && !NOT_EPITHET.has(next)) species += `-${next}`;
  return { genus, scientific: species && /^[a-z×]/.test(species) ? `${genus} ${species}` : genus };
}

/**
 * Classifies up to 3 photos of the same plant. The model spreads probability over ~10,000 species,
 * so raw scores are small; what matters is how much the top genus stands out from the rest.
 * Returns plantNet()-shaped results ({ scientific, genus, family, common, score, images }), best first,
 * where score is the top genus's share of the top-40 probability. When the species within that genus
 * is unclear, the first result names only the genus and carries `species_candidates`.
 */
export async function classifyLocal(photos) {
  if (state.status !== 'ready') {
    if (!loading) warmLocalModel();
    if (state.status === 'loading' && state.progress < 100) {
      const err = new Error(`The offline plant model is still downloading (${state.progress}%). Try again in a few minutes.`);
      err.status = 503;
      throw err;
    }
  }
  const classifier = await loading;
  const totals = new Map();
  for (const p of photos) {
    const out = await classifier(path.join(UPLOAD_DIR, path.basename(p)), { top_k: 40 });
    for (const { label, score } of out) totals.set(label, (totals.get(label) || 0) + score / photos.length);
  }
  // Merge labels that differ only by author ("Aloe succotrina All." and "Aloe succotrina Lam.").
  const species = new Map();
  for (const [label, score] of totals) {
    const { genus, scientific } = parseLabel(label);
    const prev = species.get(scientific);
    species.set(scientific, { scientific, genus, score: (prev?.score || 0) + score });
  }
  const ranked = [...species.values()].sort((a, b) => b.score - a.score);
  const mass = ranked.reduce((s, r) => s + r.score, 0);
  // Near-uniform scores (top < 30x chance) mean the photo isn't a plant the model knows.
  if (!ranked.length || ranked[0].score < 0.003) return [];
  const genera = new Map();
  for (const r of ranked) genera.set(r.genus, (genera.get(r.genus) || 0) + r.score);
  const byGenus = [...genera.entries()].sort((a, b) => b[1] - a[1]);
  const result = (scientific, genus, share, extra = {}) => ({ scientific, genus, family: '', common: [], score: Math.round(share * 100) / 100, images: [], ...extra });

  const [topGenus, topMass] = byGenus[0];
  const inGenus = ranked.filter((r) => r.genus === topGenus);
  const speciesShare = inGenus[0].score / topMass;
  const first = speciesShare >= 0.5
    ? result(inGenus[0].scientific, topGenus, topMass / mass)
    : result(topGenus, topGenus, topMass / mass, { species_candidates: inGenus.slice(0, 3).map((r) => r.scientific) });
  const others = byGenus.slice(1, 4).map(([g, m]) => {
    const best = ranked.find((r) => r.genus === g);
    return result(best.score / m >= 0.5 ? best.scientific : g, g, m / mass);
  });
  return [first, ...others];
}
