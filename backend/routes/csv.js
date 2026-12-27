const express = require('express');
const multer = require('multer');
const { getDb } = require('../db');
const {
  ingestOrdersCsv,
  getPnlReport,
  getReconciliationReport,
  getLogisticsAnalytics,
} = require('../services/csvParser');
const { verifyToken } = require('./auth');

const router = express.Router();

function getUserId(req) {
  const auth = req.header('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const payload = verifyToken(token);
  return payload && Number.isFinite(Number(payload.id)) ? Number(payload.id) : 0;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max CSV/Excel
});

/**
 * POST /api/csv/upload
 * Uploads a Meesho Orders/Payments/Returns/Settlement CSV or Excel file.
 */
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        ok: false,
        error: 'No CSV/Excel file uploaded. Use multipart field "file".',
      });
    }

    const db = getDb();
    const userId = getUserId(req);
    if (String(req.body?.replaceExisting || '').toLowerCase() === 'true') {
      db.prepare('DELETE FROM orders WHERE user_id = ?').run(userId);
    }
    const result = await ingestOrdersCsv(db, req.file.buffer, {
      userId,
      filename: req.file.originalname,
      defaultProductCost: req.body.defaultProductCost,
      defaultPackagingCost: req.body.defaultPackagingCost,
      commissionPct: req.body.commissionPct,
      gstPct: req.body.gstPct,
      tdsPct: req.body.tdsPct,
      tcsPct: req.body.tcsPct,
    });

    const { syncUserOrdersToMongo } = require('../services/mongoStore');
    syncUserOrdersToMongo(db, userId).catch(() => {});

    return res.json({
      ok: true,
      data: result,
    });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Failed to process report file.',
    });
  }
});

/**
 * GET /api/csv/pnl
 * Returns per-SKU P&L table and summary cards, filtered by date range & SKU search.
 */
router.get('/pnl', (req, res) => {
  try {
    const db = getDb();
    const userId = getUserId(req);
    const report = getPnlReport(db, {
      userId,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      sku: req.query.sku,
      sortBy: req.query.sortBy,
      sortDir: req.query.sortDir,
    });

    return res.json({
      ok: true,
      data: report,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Failed to generate P&L report.',
    });
  }
});

/**
 * GET /api/csv/reconciliation
 * Returns expected vs actual bank settlement summary and highlighted mismatches.
 */
router.get('/reconciliation', (req, res) => {
  try {
    const db = getDb();
    const userId = getUserId(req);
    const data = getReconciliationReport(db, userId);
    return res.json({ ok: true, data });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Failed to generate reconciliation report.',
    });
  }
});

/**
 * GET /api/csv/analytics
 * Returns courier-wise and state-wise order/RTO/CRR analytics.
 */
router.get('/analytics', (req, res) => {
  try {
    const db = getDb();
    const userId = getUserId(req);
    const data = getLogisticsAnalytics(db, userId);
    return res.json({ ok: true, data });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Failed to generate logistics analytics.',
    });
  }
});

/**
 * GET /api/csv/sample
 * Returns a downloadable sample Meesho Orders CSV for testing.
 */
router.get('/sample', (_req, res) => {
  const sampleRows = [
    'Sub Order No,Order Date,SKU,Product Name,Quantity,Reason for Credit Entry,Courier,Customer State,Supplier Listed Price (Incl. GST + Commission),Shipping Charge,Product Cost,Final Settlement Amount,Bank Credit',
    'MSH-1001,2026-12-01,KURTI-BLK-M,Cotton Printed Kurti Black M,1,DELIVERED,Delhivery,Maharashtra,499,68,210,418.76,418.76',
    'MSH-1002,2026-12-02,KURTI-BLK-M,Cotton Printed Kurti Black M,1,CUSTOMER_RETURN,Shadowfax,Delhi,499,68,210,-136,-136',
    'MSH-1003,2026-12-03,KURTI-BLK-M,Cotton Printed Kurti Black M,1,RTO,Xpressbees,Uttar Pradesh,499,68,210,-68,-68',
    'MSH-1004,2026-12-04,SAREE-RED-01,Banarasi Silk Saree Red,1,DELIVERED,Delhivery,Gujarat,899,85,420,798.7,798.7',
    'MSH-1005,2026-12-05,SAREE-RED-01,Banarasi Silk Saree Red,2,DELIVERED,Delhivery,Karnataka,899,110,420,1668.2,1600',
    'MSH-1006,2026-12-06,WATCH-SLV-02,Minimalist Analog Watch Silver,1,DELIVERED,Ecom Express,Tamil Nadu,349,60,140,278.2,278.2',
    'MSH-1007,2026-12-07,WATCH-SLV-02,Minimalist Analog Watch Silver,1,RTO,Shadowfax,Bihar,349,60,140,-60,-60',
    'MSH-1008,2026-12-08,WATCH-SLV-02,Minimalist Analog Watch Silver,1,CANCELLED,Xpressbees,Rajasthan,349,0,140,0,0',
    'MSH-1009,2026-12-09,EARBUD-PRO-09,TWS Wireless Earbuds White,1,DELIVERED,Delhivery,Maharashtra,649,70,290,566.4,566.4',
    'MSH-1010,2026-12-10,EARBUD-PRO-09,TWS Wireless Earbuds White,1,DELIVERED,Ecom Express,West Bengal,649,70,290,,',
  ].join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="sample-meesho-orders.csv"');
  res.send(sampleRows);
});

/**
 * DELETE /api/csv/reset
 * Clears uploaded orders and settlements for the current account from SQLite.
 */
router.delete('/reset', (req, res) => {
  try {
    const db = getDb();
    const userId = getUserId(req);
    db.prepare('DELETE FROM orders WHERE user_id = ?').run(userId);
    const { clearUserOrdersInMongo } = require('../services/mongoStore');
    clearUserOrdersInMongo(userId).catch(() => {});
    return res.json({ ok: true, data: { cleared: true } });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Failed to reset reports.' });
  }
});

module.exports = router;
