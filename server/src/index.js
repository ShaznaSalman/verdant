import './env.js';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { UPLOAD_DIR, all, run } from './db.js';
import { authRouter, requireAuth } from './auth.js';
import { gardensRouter } from './gardens.js';
import { plantsRouter } from './plants.js';
import { aiRouter } from './aiRoutes.js';
import { chatRouter } from './chat.js';
import { vapidKeys, notify, emailEnabled } from './notify.js';
import { startScheduler } from './scheduler.js';
import { progressRouter } from './progress.js';
import { sowingRouter } from './sowing.js';
import { spotsRouter } from './spots.js';
import { seedsRouter } from './seeds.js';
import { warmLocalModel, localModelEnabled, localModelStatus } from './localModel.js';
import { CATEGORIES } from './care.js';
import { claudeEnabled } from './ai.js';
import { plantNetEnabled } from './freeId.js';
import { h } from './access.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' });
  next();
});
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/config', (req, res) => res.json({
  vapidPublicKey: vapidKeys().publicKey, categories: CATEGORIES, email: emailEnabled(),
  ai: claudeEnabled(), plantnet: plantNetEnabled(), localModel: localModelEnabled() ? localModelStatus() : null,
}));
app.use('/api/auth', authRouter);
app.use('/api', requireAuth, gardensRouter, plantsRouter, aiRouter, chatRouter, progressRouter, sowingRouter, spotsRouter, seedsRouter);

// --- notifications & push ---
app.get('/api/notifications', requireAuth, (req, res) => {
  const items = all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60', req.user.id);
  res.json({ items, unread: items.filter((n) => !n.read_at).length });
});
app.post('/api/notifications/read', requireAuth, (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : null;
  if (ids?.length) for (const nid of ids) run("UPDATE notifications SET read_at = datetime('now'), delivered = 1 WHERE id = ? AND user_id = ?", nid, req.user.id);
  else run("UPDATE notifications SET read_at = datetime('now'), delivered = 1 WHERE user_id = ? AND read_at IS NULL", req.user.id);
  res.json({ ok: true });
});
app.post('/api/push/subscribe', requireAuth, (req, res) => {
  const { endpoint, keys } = req.body.subscription || {};
  if (!endpoint || !keys?.p256dh || !keys?.auth) return res.status(400).json({ error: 'Invalid subscription.' });
  run('INSERT INTO push_subscriptions (endpoint, user_id, keys) VALUES (?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, keys = excluded.keys',
    endpoint, req.user.id, JSON.stringify(keys));
  res.json({ ok: true });
});
app.post('/api/push/unsubscribe', requireAuth, (req, res) => {
  run('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?', String(req.body.endpoint || ''), req.user.id);
  res.json({ ok: true });
});
app.post('/api/push/test', requireAuth, h(async (req, res) => {
  await notify(req.user.id, { kind: 'test', title: 'Notifications are on 🌱', body: 'Verdant will remind you when your plants need care and warn you about the weather.', url: '/settings', dedupeKey: `test:${Date.now()}`, urgent: true });
  res.json({ ok: true });
}));

// --- photos & web app ---
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true }));
const web = path.resolve(here, '../../web/dist');
if (fs.existsSync(web)) {
  app.use(express.static(web, { index: false, setHeaders: (res, file) => { if (file.endsWith('sw.js')) res.set('Cache-Control', 'no-cache'); } }));
  app.get(/^(?!\/api\/|\/uploads\/).*/, (req, res) => res.sendFile(path.join(web, 'index.html')));
}
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'That photo is too big (10 MB max).' : status >= 500 && !err.status ? 'Something went wrong on our side.' : err.message });
});

const port = Number(process.env.PORT || 8080);
app.listen(port, () => {
  console.log(`Verdant is running on http://localhost:${port}`);
  if (process.env.SCHEDULER !== 'off') startScheduler();
  // Download and load the offline plant model in the background (once; about 316 MB).
  if (localModelEnabled() && !claudeEnabled()) warmLocalModel();
});
