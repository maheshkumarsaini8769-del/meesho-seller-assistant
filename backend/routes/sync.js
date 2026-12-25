const express = require('express');
const crypto = require('node:crypto');
const { getDb } = require('../db');

const router = express.Router();

function generate6DigitCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function getTokenFromReq(req) {
  return String(req.header('x-sync-token') || req.query.token || req.body?.sessionToken || '').trim();
}

/**
 * POST /api/sync/session
 * Creates a new sync session with a 6-digit pairing code (valid 30 min).
 */
router.post('/session', (req, res) => {
  try {
    const db = getDb();
    const sessionToken = crypto.randomUUID();
    const pairingCode = generate6DigitCode();
    const now = Date.now();
    const pairingExpiresAt = now + 30 * 60 * 1000;
    const settingsJson = JSON.stringify(req.body?.settings || {});
    const savedProductsJson = JSON.stringify(req.body?.savedProducts || []);

    db.prepare(
      `
      INSERT INTO sync_sessions (session_token, pairing_code, pairing_expires_at, settings_json, saved_products_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `
    ).run(sessionToken, pairingCode, pairingExpiresAt, settingsJson, savedProductsJson, now);

    return res.json({
      ok: true,
      data: {
        sessionToken,
        pairingCode,
        pairingExpiresAt,
        settings: JSON.parse(settingsJson),
        savedProducts: JSON.parse(savedProductsJson),
      },
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Failed to create sync session.' });
  }
});

/**
 * POST /api/sync/pairing-code
 * Generates a fresh 6-digit pairing code for an existing session token.
 */
router.post('/pairing-code', (req, res) => {
  try {
    const token = getTokenFromReq(req);
    if (!token) {
      return res.status(400).json({ ok: false, error: 'Missing session token.' });
    }
    const db = getDb();
    const existing = db.prepare('SELECT session_token FROM sync_sessions WHERE session_token = ?').get(token);
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Sync session not found.' });
    }

    const pairingCode = generate6DigitCode();
    const pairingExpiresAt = Date.now() + 30 * 60 * 1000;
    db.prepare('UPDATE sync_sessions SET pairing_code = ?, pairing_expires_at = ? WHERE session_token = ?').run(
      pairingCode,
      pairingExpiresAt,
      token
    );

    return res.json({ ok: true, data: { pairingCode, pairingExpiresAt } });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * POST /api/sync/pair
 * Links a device (mobile PWA or desktop extension) using a 6-digit pairing code.
 */
router.post('/pair', (req, res) => {
  try {
    const code = String(req.body?.pairingCode || '').trim();
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ ok: false, error: 'Enter a valid 6-digit pairing code.' });
    }

    const db = getDb();
    const row = db
      .prepare('SELECT * FROM sync_sessions WHERE pairing_code = ?')
      .get(code);

    if (!row || (row.pairing_expires_at && row.pairing_expires_at < Date.now())) {
      return res.status(404).json({ ok: false, error: 'Pairing code invalid or expired.' });
    }

    return res.json({
      ok: true,
      data: {
        sessionToken: row.session_token,
        settings: JSON.parse(row.settings_json || '{}'),
        savedProducts: JSON.parse(row.saved_products_json || '[]'),
        updatedAt: row.updated_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * GET /api/sync/state
 * Fetches synced settings and saved products for the session token.
 */
router.get('/state', (req, res) => {
  try {
    const token = getTokenFromReq(req);
    if (!token) {
      return res.status(400).json({ ok: false, error: 'Missing x-sync-token header.' });
    }
    const db = getDb();
    const row = db.prepare('SELECT * FROM sync_sessions WHERE session_token = ?').get(token);
    if (!row) {
      return res.status(404).json({ ok: false, error: 'Sync session not found.' });
    }

    return res.json({
      ok: true,
      data: {
        sessionToken: row.session_token,
        pairingCode: row.pairing_code,
        settings: JSON.parse(row.settings_json || '{}'),
        savedProducts: JSON.parse(row.saved_products_json || '[]'),
        updatedAt: row.updated_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * PUT /api/sync/state
 * Updates synced settings and/or saved products for the session token.
 */
router.put('/state', (req, res) => {
  try {
    const token = getTokenFromReq(req);
    if (!token) {
      return res.status(400).json({ ok: false, error: 'Missing x-sync-token header.' });
    }
    const db = getDb();
    const row = db.prepare('SELECT * FROM sync_sessions WHERE session_token = ?').get(token);
    if (!row) {
      return res.status(404).json({ ok: false, error: 'Sync session not found.' });
    }

    const nextSettings = req.body?.settings
      ? JSON.stringify(req.body.settings)
      : row.settings_json;
    const nextSaved = Array.isArray(req.body?.savedProducts)
      ? JSON.stringify(req.body.savedProducts)
      : row.saved_products_json;
    const now = Date.now();

    db.prepare(
      'UPDATE sync_sessions SET settings_json = ?, saved_products_json = ?, updated_at = ? WHERE session_token = ?'
    ).run(nextSettings, nextSaved, now, token);

    return res.json({
      ok: true,
      data: {
        settings: JSON.parse(nextSettings),
        savedProducts: JSON.parse(nextSaved),
        updatedAt: now,
      },
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
