const express = require('express');
const crypto = require('node:crypto');
const { getDb } = require('../db');

const router = express.Router();

const AUTH_SECRET = process.env.AUTH_SECRET || 'meesho-assistant-local-secret-change-in-prod';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, hex] = String(storedHash || '').split(':');
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

router.post('/register', (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const name = String(req.body?.name || '').trim() || email.split('@')[0];

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ ok: false, error: 'Password must be at least 6 characters.' });
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ ok: false, error: 'An account with this email already exists.' });
    }

    const passwordHash = hashPassword(password);
    const now = Date.now();
    const info = db
      .prepare('INSERT INTO users (email, name, password_hash, created_at) VALUES (?, ?, ?, ?)')
      .run(email, name, passwordHash, now);

    const user = { id: Number(info.lastInsertRowid), email, name };
    const { syncUserToMongo } = require('../services/mongoStore');
    syncUserToMongo({ ...user, password_hash: passwordHash, created_at: now }).catch(() => {});
    const token = signToken({ ...user, exp: now + TOKEN_TTL_MS });

    return res.json({ ok: true, data: { token, user } });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Registration failed.' });
  }
});

router.post('/login', (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ ok: false, error: 'Email and password are required.' });
    }

    const db = getDb();
    const row = db
      .prepare('SELECT id, email, name, password_hash FROM users WHERE email = ?')
      .get(email);

    if (!row || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ ok: false, error: 'Invalid email or password.' });
    }

    const user = { id: row.id, email: row.email, name: row.name };
    const token = signToken({ ...user, exp: Date.now() + TOKEN_TTL_MS });

    return res.json({ ok: true, data: { token, user } });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Login failed.' });
  }
});

router.get('/me', (req, res) => {
  const auth = req.header('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ ok: false, error: 'Invalid or expired session.' });
  }
  return res.json({
    ok: true,
    data: { user: { id: payload.id, email: payload.email, name: payload.name } },
  });
});

module.exports = router;
module.exports.hashPassword = hashPassword;
module.exports.verifyPassword = verifyPassword;
module.exports.signToken = signToken;
module.exports.verifyToken = verifyToken;
