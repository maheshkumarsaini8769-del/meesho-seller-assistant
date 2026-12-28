const express = require('express');
const multer = require('multer');
const { getDb } = require('../db');
const { verifyToken } = require('./auth');
const {
  parseSpreadsheetBuffer,
  reconcileDatasets,
  generateReconciliationXlsx,
} = require('../services/reconciliationService');

const router = express.Router();

function getUserId(req) {
  const auth = req.header('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const payload = verifyToken(token);
  return payload && Number.isFinite(Number(payload.id)) ? Number(payload.id) : 0;
}

function loadDbOrdersForReconcile(userId) {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY order_date DESC')
    .all(userId);
  const ordersRows = rows.map((r) => ({
    sub_order_no: r.sub_order_no,
    order_date: r.order_date,
    sku: r.sku,
    product_name: r.product_name,
    quantity: r.quantity,
    status: r.status,
    courier: r.courier,
    customer_state: r.state,
    selling_price: r.selling_price,
    shipping_charge: r.shipping,
  }));
  const dbPaymentRows = rows
    .filter((r) => r.bank_credit !== null || r.settlement_amount !== null)
    .map((r) => ({
      sub_order_no: r.sub_order_no,
      payment_date: r.order_date,
      sku: r.sku,
      live_order_status: r.status,
      final_settlement_amount: r.bank_credit !== null ? r.bank_credit : r.settlement_amount,
      forward_shipping_charge: r.shipping,
      reverse_shipping_charge: r.reverse_shipping,
      commission: r.commission,
      gst: r.gst_on_fees,
      tds: r.tds,
      tcs: r.tcs,
    }));
  return { ordersRows, dbPaymentRows };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

const uploadFields = upload.fields([
  { name: 'ordersFile', maxCount: 1 },
  { name: 'skuListFile', maxCount: 1 },
  { name: 'currentPaymentFile', maxCount: 1 },
  { name: 'nextPaymentFile', maxCount: 1 },
]);

/**
 * GET /api/reconcile/from-db
 * Builds a reconciliation report directly from the logged-in user's already-uploaded DB orders/payments.
 */
router.get('/from-db', (req, res) => {
  try {
    const userId = getUserId(req);
    const { ordersRows, dbPaymentRows } = loadDbOrdersForReconcile(userId);
    if (ordersRows.length === 0) {
      return res.json({ ok: true, data: null });
    }
    const report = reconcileDatasets({
      ordersRows,
      skuListRows: [],
      currentPaymentRows: dbPaymentRows,
      nextPaymentRows: [],
      defaults: {
        defaultProductCost: req.query.defaultProductCost ?? 0,
        defaultPackagingCost: req.query.defaultPackagingCost ?? 15,
        estimatedFeeRatePct: req.query.estimatedFeeRatePct ?? 16,
      },
    });
    return res.json({
      ok: true,
      data: {
        ...report,
        source: 'database',
        filesMeta: {
          ordersFile: { name: 'Uploaded Orders (DB)', rows: ordersRows.length },
          skuListFile: null,
          currentPaymentFile: dbPaymentRows.length
            ? { name: 'Uploaded Settlements (DB)', rows: dbPaymentRows.length }
            : null,
          nextPaymentFile: null,
        },
      },
    });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Failed to load reconciliation from database.',
    });
  }
});

/**
 * POST /api/reconcile/run
 * Reconciles Orders + SKU List + Current Month Payment + Next Month Payment.
 * Falls back to user's DB orders or payment rows if Orders file is omitted.
 */
router.post('/run', uploadFields, async (req, res) => {
  try {
    const files = req.files || {};
    const userId = getUserId(req);
    const ordersFile = files.ordersFile?.[0];
    const skuListFile = files.skuListFile?.[0];
    const currentPaymentFile = files.currentPaymentFile?.[0];
    const nextPaymentFile = files.nextPaymentFile?.[0];

    let [ordersRows, skuListRows, currentPaymentRows, nextPaymentRows] = await Promise.all([
      ordersFile ? parseSpreadsheetBuffer(ordersFile.buffer, ordersFile.originalname) : Promise.resolve([]),
      skuListFile ? parseSpreadsheetBuffer(skuListFile.buffer, skuListFile.originalname) : Promise.resolve([]),
      currentPaymentFile
        ? parseSpreadsheetBuffer(currentPaymentFile.buffer, currentPaymentFile.originalname)
        : Promise.resolve([]),
      nextPaymentFile
        ? parseSpreadsheetBuffer(nextPaymentFile.buffer, nextPaymentFile.originalname)
        : Promise.resolve([]),
    ]);

    let usedDbOrders = false;
    if (ordersRows.length === 0) {
      const dbData = loadDbOrdersForReconcile(userId);
      if (dbData.ordersRows.length > 0) {
        ordersRows = dbData.ordersRows;
        usedDbOrders = true;
        if (currentPaymentRows.length === 0 && dbData.dbPaymentRows.length > 0) {
          currentPaymentRows = dbData.dbPaymentRows;
        }
      } else if (currentPaymentRows.length > 0) {
        ordersRows = currentPaymentRows;
      }
    }

    if (ordersRows.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'Orders file (ya kam se kam Payment file) upload karein. File me headers check karein.',
      });
    }

    const report = reconcileDatasets({
      ordersRows,
      skuListRows,
      currentPaymentRows,
      nextPaymentRows,
      defaults: {
        defaultProductCost: req.body?.defaultProductCost ?? 0,
        defaultPackagingCost: req.body?.defaultPackagingCost ?? 15,
        estimatedFeeRatePct: req.body?.estimatedFeeRatePct ?? 16,
      },
    });

    return res.json({
      ok: true,
      data: {
        ...report,
        filesMeta: {
          ordersFile: ordersFile
            ? { name: ordersFile.originalname, rows: ordersRows.length }
            : usedDbOrders
              ? { name: 'Uploaded Orders (DB)', rows: ordersRows.length }
              : { name: 'Derived from Payment File', rows: ordersRows.length },
          skuListFile: skuListFile ? { name: skuListFile.originalname, rows: skuListRows.length } : null,
          currentPaymentFile: currentPaymentFile
            ? { name: currentPaymentFile.originalname, rows: currentPaymentRows.length }
            : null,
          nextPaymentFile: nextPaymentFile
            ? { name: nextPaymentFile.originalname, rows: nextPaymentRows.length }
            : null,
        },
      },
    });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Failed to reconcile payment files.',
    });
  }
});

/**
 * POST /api/reconcile/export-xlsx
 * Exports the reconciliation report JSON as a multi-sheet .xlsx workbook.
 */
router.post('/export-xlsx', async (req, res) => {
  try {
    const report = req.body?.report || req.body;
    if (!report || !report.summary) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid report payload for Excel export.',
      });
    }
    const buffer = await generateReconciliationXlsx(report);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="meesho-payment-reconciliation.xlsx"'
    );
    return res.send(buffer);
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Failed to generate Excel reconciliation report.',
    });
  }
});

/**
 * GET /api/reconcile/sample/:type
 * Downloads sample CSV files for testing reconciliation.
 */
router.get('/sample/:type', (req, res) => {
  const type = String(req.params.type || '').toLowerCase();
  const samples = {
    orders: {
      filename: 'sample-orders-month.csv',
      content: [
        'Sub Order No,Order Date,SKU,Product Name,Quantity,Reason for Credit Entry,Courier,Customer State,Supplier Listed Price (Incl. GST + Commission),Shipping Charge',
        'MSH-2001,2026-11-02,NL-STAR-01,Star Projector Night Light,1,DELIVERED,Delhivery,Maharashtra,399,65',
        'MSH-2002,2026-11-05,NL-STAR-01,Star Projector Night Light,2,DELIVERED,Delhivery,Gujarat,399,85',
        'MSH-2003,2026-11-08,NL-MOON-02,3D Moon Lamp Night Light,1,DELIVERED,Shadowfax,Karnataka,499,70',
        'MSH-2004,2026-11-12,NL-MOON-02,3D Moon Lamp Night Light,1,CUSTOMER_RETURN,Xpressbees,Delhi,499,70',
        'MSH-2005,2026-11-15,NL-PLUG-03,Sensor Plug-in Night Lamp,1,RTO,Ecom Express,Bihar,249,58',
        'MSH-2006,2026-11-22,NL-PLUG-03,Sensor Plug-in Night Lamp,1,DELIVERED,Delhivery,Uttar Pradesh,249,58',
        'MSH-2007,2026-11-26,NL-STAR-01,Star Projector Night Light,1,DELIVERED,Shadowfax,Rajasthan,399,65',
        'MSH-2008,2026-11-28,NL-MOON-02,3D Moon Lamp Night Light,1,CANCELLED,Delhivery,Tamil Nadu,499,0',
      ].join('\n'),
    },
    skulist: {
      filename: 'sample-sku-cost-list.csv',
      content: [
        'SKU,Product Name,Cost Price,Packaging Cost,GST %',
        'NL-STAR-01,Star Projector Night Light,155,15,18',
        'NL-MOON-02,3D Moon Lamp Night Light,195,20,18',
        'NL-PLUG-03,Sensor Plug-in Night Lamp,85,12,18',
      ].join('\n'),
    },
    current_payment: {
      filename: 'sample-payment-current-month.csv',
      content: [
        'Sub Order No,Payment Date,SKU,Live Order Status,Final Settlement Amount,Forward Shipping Charge,Reverse Shipping Charge,Commission,GST,TCS,TDS,Claim Amount,Penalty,Ad Cost',
        'MSH-2001,2026-11-12,NL-STAR-01,Delivered,326.50,65,0,0,11.70,1.80,0,0,0,10',
        'MSH-2002,2026-11-16,NL-STAR-01,Delivered,695.00,85,0,0,15.30,3.70,0,0,0,0',
        'MSH-2004,2026-11-24,NL-MOON-02,Customer Return,-140.00,70,70,0,0,0,0,0,0,0',
        'MSH-1999,2026-11-04,NL-STAR-01,Delivered,321.00,65,0,0,11.70,1.80,0,0,0,0',
      ].join('\n'),
    },
    next_payment: {
      filename: 'sample-payment-next-month.csv',
      content: [
        'Sub Order No,Payment Date,SKU,Live Order Status,Final Settlement Amount,Forward Shipping Charge,Reverse Shipping Charge,Commission,GST,TCS,TDS,Claim Amount,Penalty,Ad Cost',
        'MSH-2003,2026-12-03,NL-MOON-02,Delivered,418.20,70,0,0,12.60,2.20,0,0,0,0',
        'MSH-2005,2026-12-05,NL-PLUG-03,RTO,-58.00,58,0,0,0,0,0,0,0,0',
      ].join('\n'),
    },
  };

  const s = samples[type];
  if (!s) {
    return res.status(404).json({ ok: false, error: 'Unknown sample type.' });
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${s.filename}"`);
  return res.send(s.content);
});

module.exports = router;
