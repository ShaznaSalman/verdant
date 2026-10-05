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

