import crypto from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import { one, run, id, getSetting, setSetting, parse } from './db.js';
import { seedGuestGarden } from './guest.js';

function secret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  let s = getSetting('auth_secret');
  if (!s) { s = crypto.randomBytes(48).toString('base64'); setSetting('auth_secret', s); }
  return s;
}

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}
function verifyPassword(pw, stored) {
  const [saltHex, hashHex] = stored.split(':');
  const hash = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}

const COOKIE = 'verdant_session';
const cookieOpts = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 1000 * 60 * 60 * 24 * 60,
  path: '/',
});

function startSession(res, user) {
  const token = jwt.sign({ sub: user.id }, secret(), { expiresIn: '60d' });
  res.cookie(COOKIE, token, cookieOpts());
}

export const DEFAULT_PREFS = { push: true, email: false, weatherAlerts: true, quietStart: 22, quietEnd: 7, tz: null };

export function publicUser(u) {
  return { id: u.id, email: u.is_guest ? null : u.email, name: u.name, guest: !!u.is_guest, prefs: { ...DEFAULT_PREFS, ...parse(u.prefs, {}) } };
}

export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return res.status(401).json({ error: 'Please sign in.' });
  try {
    const { sub } = jwt.verify(token, secret());
    const user = one('SELECT * FROM users WHERE id = ?', sub);
    if (!user) return res.status(401).json({ error: 'Please sign in.' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
  }
}

export const authRouter = express.Router();

authRouter.post('/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter your name and a valid email.' });
  if (password.length < 8) return res.status(400).json({ error: 'Use at least 8 characters for your password.' });
  if (one('SELECT id FROM users WHERE email = ?', email)) return res.status(409).json({ error: 'That email already has an account. Try signing in.' });
  const user = { id: id(), email, name, password_hash: hashPassword(password) };
  run('INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)', user.id, email, name, user.password_hash);
  startSession(res, user);
  res.json({ user: publicUser(one('SELECT * FROM users WHERE id = ?', user.id)) });
});

// Guest access: a throwaway account with a sample garden. Limited per IP so it can't be farmed.
const guestHits = new Map();
authRouter.post('/guest', (req, res) => {
  const now = Date.now();
  const hits = (guestHits.get(req.ip) || []).filter((t) => now - t < 3600000);
  if (hits.length >= 10) return res.status(429).json({ error: 'Too many guest sessions from here. Try again later or create an account.' });
  guestHits.set(req.ip, [...hits, now]);
  const uid = id();
  run('INSERT INTO users (id, email, name, password_hash, is_guest) VALUES (?, ?, ?, ?, 1)',
    uid, `guest-${uid}@guest.verdant`, 'Guest', hashPassword(crypto.randomBytes(24).toString('hex')));
  seedGuestGarden(uid);
  const user = one('SELECT * FROM users WHERE id = ?', uid);
  startSession(res, user);
  res.json({ user: publicUser(user) });
});

// Turns a guest into a real account, keeping everything they added.
authRouter.post('/upgrade', requireAuth, (req, res) => {
  if (!req.user.is_guest) return res.status(400).json({ error: 'You already have an account.' });
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter your name and a valid email.' });
  if (password.length < 8) return res.status(400).json({ error: 'Use at least 8 characters for your password.' });
  if (one('SELECT id FROM users WHERE email = ?', email)) return res.status(409).json({ error: 'That email already has an account.' });
  run('UPDATE users SET name = ?, email = ?, password_hash = ?, is_guest = 0 WHERE id = ?', name, email, hashPassword(password), req.user.id);
  res.json({ user: publicUser(one('SELECT * FROM users WHERE id = ?', req.user.id)) });
});

authRouter.post('/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = one('SELECT * FROM users WHERE email = ?', email);
  if (!user || !verifyPassword(String(req.body.password || ''), user.password_hash)) {
    return res.status(401).json({ error: 'That email and password don’t match.' });
  }
  startSession(res, user);
  res.json({ user: publicUser(user) });
});

authRouter.post('/logout', (req, res) => {
  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

authRouter.patch('/me', requireAuth, (req, res) => {
  const current = publicUser(req.user);
  const name = req.body.name ? String(req.body.name).trim() : current.name;
  const prefs = { ...current.prefs };
  for (const k of Object.keys(DEFAULT_PREFS)) if (k in (req.body.prefs || {})) prefs[k] = req.body.prefs[k];
  run('UPDATE users SET name = ?, prefs = ? WHERE id = ?', name, JSON.stringify(prefs), req.user.id);
  res.json({ user: publicUser(one('SELECT * FROM users WHERE id = ?', req.user.id)) });
});
