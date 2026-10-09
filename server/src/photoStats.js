// Rough colour measurements of a photo, used as hints by the no-key spot and health checks.
import path from 'node:path';
import { UPLOAD_DIR } from './db.js';

/**
 * Returns { brightness 0-1, sky, green, yellow, brown, dark } where each colour is the share of pixels,
 * and "leafy" shares (yellow/brown of plant-coloured pixels). Null if the image can't be read.
 */
export async function photoStats(file) {
  try {
    const { RawImage } = await import('@huggingface/transformers');
    const img = await (await RawImage.read(path.join(UPLOAD_DIR, path.basename(file)))).rgb().resize(96, 96);
    const { data, width, height } = img;
    let bright = 0, sky = 0, green = 0, yellow = 0, brown = 0, dark = 0, topPx = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 3;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const v = max / 255, s = max ? (max - min) / max : 0;
        let h = 0;
        if (max !== min) {
          if (max === r) h = (60 * ((g - b) / (max - min)) + 360) % 360;
          else if (max === g) h = 60 * ((b - r) / (max - min)) + 120;
          else h = 60 * ((r - g) / (max - min)) + 240;
        }
        bright += (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (v < 0.18) dark++;
        if (y < height / 3) {
          topPx++;
          if ((h >= 190 && h <= 250 && s > 0.15 && v > 0.5) || (s < 0.12 && v > 0.85)) sky++;
        }
        if (v > 0.18 && s > 0.2) {
          if (h >= 70 && h < 170) green++;
          else if (h >= 42 && h < 70) yellow++;
          else if (h >= 10 && h < 42 && v < 0.75) brown++;
        }
      }
    }
    const n = width * height;
    const plant = green + yellow + brown;
    return {
      brightness: bright / n,
      sky: sky / topPx,
      green: green / n,
      dark: dark / n,
      plantShare: plant / n,
      yellowOfPlant: plant ? yellow / plant : 0,
      brownOfPlant: plant ? brown / plant : 0,
    };
  } catch (err) {
    console.warn('photo stats failed:', err.message);
    return null;
  }
}
