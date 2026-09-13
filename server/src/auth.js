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

