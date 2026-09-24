// Notifications: in-app inbox + Web Push (works on any HTTPS deployment) + optional email.
import webpush from 'web-push';
import nodemailer from 'nodemailer';
import { one, all, run, id, getSetting, setSetting, parse } from './db.js';
import { DEFAULT_PREFS } from './auth.js';

let vapid;
export function vapidKeys() {
  if (vapid) return vapid;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    vapid = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  } else {
    vapid = getSetting('vapid');
    if (!vapid) { vapid = webpush.generateVAPIDKeys(); setSetting('vapid', vapid); }
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', vapid.publicKey, vapid.privateKey);
  return vapid;
}

let mailer;
function getMailer() {
  if (!process.env.SMTP_HOST) return null;
  mailer ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return mailer;
}
export const emailEnabled = () => !!process.env.SMTP_HOST;

function hourIn(tz) {
  try { return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: tz || undefined }).format(new Date())); }
  catch { return new Date().getHours(); }
}
export function isQuiet(prefs) {
  const h = hourIn(prefs.tz);
  const { quietStart: s, quietEnd: e } = prefs;
  if (s == null || e == null || s === e) return false;
  return s < e ? h >= s && h < e : h >= s || h < e;
}

export async function pushToUser(userId, payload) {
  vapidKeys();
  const subs = all('SELECT * FROM push_subscriptions WHERE user_id = ?', userId);
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: parse(s.keys, {}) }, JSON.stringify(payload), { TTL: 60 * 60 * 12 });
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) run('DELETE FROM push_subscriptions WHERE endpoint = ?', s.endpoint);
      else console.warn('push failed:', err.statusCode || err.message);
    }
  }));
  return subs.length;
}

/**
 * Records a notification and delivers it. Returns false if it was a duplicate.
 * `urgent` skips quiet hours (frost and storm warnings).
 */
export async function notify(userId, { kind, title, body, url = '/', gardenId = null, dedupeKey = null, urgent = false }) {
  const user = one('SELECT * FROM users WHERE id = ?', userId);
  if (!user) return false;
  const prefs = { ...DEFAULT_PREFS, ...parse(user.prefs, {}) };
  if (kind === 'weather' && !prefs.weatherAlerts) return false;
  const nid = id();
  const res = run(
    'INSERT OR IGNORE INTO notifications (id, user_id, garden_id, kind, title, body, url, dedupe_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    nid, userId, gardenId, kind, title, body, url, dedupeKey,
  );
  if (res.changes === 0) return false;
  if (!urgent && isQuiet(prefs)) return true; // stays in the inbox; sendDigests() delivers it after quiet hours
  run('UPDATE notifications SET delivered = 1 WHERE id = ?', nid);
  if (prefs.push) await pushToUser(userId, { title, body, url, tag: dedupeKey || kind });
  const m = prefs.email && getMailer();
  if (m) {
    const base = process.env.PUBLIC_URL || '';
    m.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: user.email,
      subject: `ðŸŒ¿ ${title}`,
      text: `${body}\n\nOpen Verdant: ${base}${url}`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:480px"><h2 style="color:#2f5d3a">${title}</h2><p>${body}</p><p><a href="${base}${url}" style="background:#2f5d3a;color:#fff;padding:10px 16px;border-radius:999px;text-decoration:none">Open Verdant</a></p></div>`,
    }).catch((e) => console.warn('email failed:', e.message));
  }
  return true;
}

export async function notifyGarden(gardenId, message, { exceptUser } = {}) {
  const members = all('SELECT user_id FROM garden_members WHERE garden_id = ?', gardenId);
  for (const m of members) if (m.user_id !== exceptUser) await notify(m.user_id, { ...message, gardenId });
}

// After quiet hours end, sends one summary of what was held back overnight.
export async function sendDigests() {
  const users = all(`SELECT DISTINCT u.* FROM users u JOIN notifications n ON n.user_id = u.id
                     WHERE n.delivered = 0 AND n.read_at IS NULL AND n.created_at > datetime('now', '-18 hours')`);
  for (const user of users) {
    const prefs = { ...DEFAULT_PREFS, ...parse(user.prefs, {}) };
    if (isQuiet(prefs)) continue;
    const held = all(`SELECT * FROM notifications WHERE user_id = ? AND delivered = 0 AND read_at IS NULL
                      AND created_at > datetime('now', '-18 hours') ORDER BY created_at`, user.id);
    run('UPDATE notifications SET delivered = 1 WHERE user_id = ? AND delivered = 0', user.id);
    if (!prefs.push || !held.length) continue;
    const title = held.length === 1 ? held[0].title : `Good morning! ${held.length} garden updates`;
    const body = held.length === 1 ? held[0].body : held.slice(0, 4).map((n) => `• ${n.title}`).join('\n');
    await pushToUser(user.id, { title, body, url: held.length === 1 ? held[0].url : '/inbox', tag: 'digest' });
  }
}
