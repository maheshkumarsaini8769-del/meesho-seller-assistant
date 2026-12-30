const express = require('express');
const multer = require('multer');
const { getDb } = require('../db');
const { verifyToken } = require('./auth');
const { parseSpreadsheetBuffer } = require('../services/reconciliationService');
const {
  generateSampleLabelPdf,
  cropShippingLabelPdf,
  scanSuspiciousOrders,
  findProductRankInCatalog,
} = require('../services/toolsService');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

function getUserId(req) {
  const auth = req.header('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const payload = verifyToken(token);
  return payload && Number.isFinite(Number(payload.id)) ? Number(payload.id) : 0;
}

/**
 * GET /api/tools/sample-label-pdf
 * Downloads a 2-page sample A4 Meesho-style shipping label + invoice PDF for testing Label Crop.
 */
router.get('/sample-label-pdf', async (_req, res) => {
  try {
    const buffer = await generateSampleLabelPdf();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="sample-meesho-labels.pdf"');
    return res.send(buffer);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Failed to generate sample PDF.' });
  }
});

/**
 * POST /api/tools/label-crop
 * Crops Meesho / Flipkart / Amazon A4 shipping labels into Thermal 4x6 or A4 4-up PDF.
 */
router.post('/label-crop', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        ok: false,
        error: 'Please upload a shipping label PDF file (field: file).',
      });
    }
    const marketplace = req.body?.marketplace || 'meesho';
    const layout = req.body?.layout || 'thermal';
    const result = await cropShippingLabelPdf(req.file.buffer, { marketplace, layout });

    const baseName = String(req.file.originalname || 'labels.pdf').replace(/\.pdf$/i, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${baseName}-${result.marketplace}-${result.layout}.pdf"`
    );
    res.setHeader('X-Cropped-Pages', String(result.pageCount));
    res.setHeader('X-Output-Pages', String(result.outputPages));
    return res.send(result.buffer);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Label cropping failed. Ensure the file is a valid PDF.',
    });
  }
});

/**
 * POST /api/tools/fake-order-scan
 * Scans uploaded Orders CSV/XLSX or logged-in user's DB orders for high-RTO / suspicious patterns.
 */
router.post('/fake-order-scan', upload.single('file'), async (req, res) => {
  try {
    let orders = [];
    let source = 'database';

    if (req.file) {
      source = req.file.originalname || 'uploaded-file';
      const rows = await parseSpreadsheetBuffer(req.file.buffer, req.file.originalname);
      orders = rows.map((r) => ({
        sub_order_no: r.sub_order_no || r.sub_order_id || r.order_id || 'N/A',
        order_date: r.order_date || r.order_created_date || '',
        sku: r.sku || r.seller_sku || 'N/A',
        product_name: r.product_name || r.title || '',
        quantity: Number(r.quantity || r.qty) || 1,
        selling_price: Number(String(r.supplier_listed_price_incl_gst_commission || r.selling_price || r.meesho_price || 0).replace(/[^\d.]/g, '')) || 0,
        status: r.reason_for_credit_entry || r.status || r.order_status || 'DELIVERED',
        courier: r.courier || r.logistics_partner || 'Unknown',
        state: r.customer_state || r.state || 'Unknown',
        shipping: Number(String(r.shipping_charge || r.shipping || 65).replace(/[^\d.]/g, '')) || 65,
      }));
    } else {
      const userId = getUserId(req);
      const db = getDb();
      orders = db
        .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY order_date DESC LIMIT 2000')
        .all(userId);
    }

    const report = scanSuspiciousOrders(orders);
    return res.json({
      ok: true,
      data: {
        source,
        ...report,
      },
    });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Fake order scan failed.',
    });
  }
});

/**
 * POST /api/tools/find-my-product
 * Searches Meesho catalog for a keyword and checks product rank by Product ID or Seller Name.
 */
router.post('/find-my-product', async (req, res) => {
  try {
    const { keyword, productId, sellerName, category } = req.body || {};
    const data = await findProductRankInCatalog({ keyword, productId, sellerName, category });
    return res.json({ ok: true, data });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Product rank lookup failed.',
    });
  }
});

module.exports = router;
