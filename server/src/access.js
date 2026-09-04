import { one } from './db.js';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function gardenFor(gardenId, userId) {
  const g = one(`SELECT g.*, m.role FROM gardens g JOIN garden_members m ON m.garden_id = g.id
                 WHERE g.id = ? AND m.user_id = ?`, gardenId, userId);
  if (!g) throw new HttpError(404, 'Garden not found.');
  return g;
}

export function plantFor(plantId, userId) {
  const p = one(`SELECT p.* FROM plants p JOIN garden_members m ON m.garden_id = p.garden_id
                 WHERE p.id = ? AND m.user_id = ?`, plantId, userId);
  if (!p) throw new HttpError(404, 'Plant not found.');
  return p;
}

export function taskFor(taskId, userId) {
  const t = one(`SELECT t.*, p.garden_id, p.nickname FROM care_tasks t JOIN plants p ON p.id = t.plant_id
                 JOIN garden_members m ON m.garden_id = p.garden_id WHERE t.id = ? AND m.user_id = ?`, taskId, userId);
  if (!t) throw new HttpError(404, 'Task not found.');
  return t;
}

// Wraps async route handlers so thrown errors reach the error middleware.
export const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Uploaded photos are always "<uuid>.<ext>"; anything else is rejected.
const PHOTO_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif)$/;
export const safePhoto = (v) => (typeof v === 'string' && PHOTO_RE.test(v) ? v : null);
