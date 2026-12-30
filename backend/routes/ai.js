const express = require('express');
const multer = require('multer');
const { getDb } = require('../db');
const {
  getPnlReport,
  getReconciliationReport,
  getLogisticsAnalytics,
} = require('../services/csvParser');
const { generateListingCopy, answerBusinessQuestion, identifyProductFromImage } = require('../services/aiService');
const { evaluateAccountHealth } = require('../services/healthService');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

/**
 * POST /api/ai/listing-copy
 * Generates { title (<=60 chars), description, keywords } via Gemini or Groq.
 */
router.post('/listing-copy', async (req, res) => {
  try {
    const { provider, apiKey, productSummary, category, attributes } = req.body || {};
    const data = await generateListingCopy({
      provider: provider === 'groq' ? 'groq' : 'gemini',
      apiKey,
      productSummary,
      category,
      attributes,
    });
    return res.json({ ok: true, data });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'AI listing generation failed.',
    });
  }
});

/**
 * POST /api/ai/photo-to-listing
 * Photo in -> identifies product & generates { title, description, keywords }.
 */
router.post('/photo-to-listing', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, error: 'Product image file is required (field: file).' });
    }
    const { provider, apiKey, hint, category, attributes } = req.body || {};
    const identified = await identifyProductFromImage({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype || 'image/jpeg',
      hint: hint || '',
      apiKey,
    });
    const summary = `${identified.productName || 'Product'}${identified.keyAttributes?.length ? ` (${identified.keyAttributes.join(', ')})` : ''}`;
    const listing = await generateListingCopy({
      provider: provider === 'groq' ? 'groq' : 'gemini',
      apiKey,
      productSummary: summary,
      category: category || identified.category || 'General',
      attributes: attributes || (identified.keyAttributes || []).join(', '),
    });
    return res.json({
      ok: true,
      data: {
        identified,
        ...listing,
      },
    });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Photo-to-listing generation failed.',
    });
  }
});

/**
 * POST /api/ai/chat
 * Answers business questions grounded strictly in uploaded SQLite DB data.
 */
router.post('/chat', async (req, res) => {
  try {
    const { verifyToken } = require('./auth');
    const auth = req.header('authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const payload = verifyToken(token);
    const userId = payload && Number.isFinite(Number(payload.id)) ? Number(payload.id) : 0;

    const { question, provider, apiKey } = req.body || {};
    const db = getDb();
    const pnl = getPnlReport(db, { userId, sortBy: 'estimatedProfit', sortDir: 'asc' });
    const recon = getReconciliationReport(db, userId);
    const logistics = getLogisticsAnalytics(db, userId);

    const latestRow = db.prepare(`SELECT MAX(order_date) AS latestDate FROM orders WHERE user_id = ?`).get(userId);
    const latestDate = latestRow?.latestDate || null;
    const latestDateTopSkus = latestDate
      ? db
          .prepare(
            `SELECT sku, MAX(product_name) AS productName, SUM(quantity) AS units, ROUND(SUM(selling_price * quantity), 2) AS revenue
             FROM orders
             WHERE user_id = ? AND order_date = ?
             GROUP BY sku
             ORDER BY units DESC
             LIMIT 5`
          )
          .all(userId, latestDate)
      : [];

    const dbContext = {
      summary: pnl.summary,
      topSellingByUnitsSkus: [...pnl.rows]
        .sort((a, b) => (b.unitsSold || 0) - (a.unitsSold || 0))
        .slice(0, 5),
      latestDateSales: {
        latestDate,
        topSkus: latestDateTopSkus,
      },
      topLossOrLowestSkus: pnl.rows.slice(0, 5),
      topProfitableSkus: [...pnl.rows].sort((a, b) => b.estimatedProfit - a.estimatedProfit).slice(0, 5),
      reconciliationSummary: recon.summary,
      couriers: logistics.couriers.slice(0, 5),
      states: logistics.states.slice(0, 5),
    };

    const data = await answerBusinessQuestion({
      question,
      dbContext,
      provider: provider === 'groq' ? 'groq' : 'gemini',
      apiKey,
    });
    return res.json({ ok: true, data });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'AI assistant failed.',
    });
  }
});

/**
 * POST /api/ai/health-audit
 * Deterministic Account Health Score (0-100) + Title/Visibility SEO Audit.
 */
router.post('/health-audit', (req, res) => {
  try {
    const data = evaluateAccountHealth(req.body || {});
    return res.json({ ok: true, data });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Account health audit failed.',
    });
  }
});

module.exports = router;
