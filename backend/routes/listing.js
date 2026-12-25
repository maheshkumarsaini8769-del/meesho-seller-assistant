const express = require('express');
const { generateBulkCatalogueXlsx } = require('../services/excelService');

const router = express.Router();

/**
 * POST /api/listing/export-xlsx
 * Generates a Meesho bulk catalogue .xlsx file from submitted product rows.
 */
router.post('/export-xlsx', async (req, res) => {
  try {
    const products = Array.isArray(req.body?.products) ? req.body.products : [req.body];
    const buffer = await generateBulkCatalogueXlsx(products);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="meesho-bulk-catalogue.xlsx"'
    );
    return res.send(buffer);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Failed to generate bulk Excel file.',
    });
  }
});

/**
 * GET /api/listing/sample-xlsx
 * Downloads a sample bulk catalogue .xlsx template.
 */
router.get('/sample-xlsx', async (_req, res) => {
  try {
    const buffer = await generateBulkCatalogueXlsx([
      {
        sku: 'KURTI-BLK-M',
        title: 'Women Cotton Printed Straight Kurti Black',
        category: 'Women Kurtis',
        brand: 'Generic',
        sellingPrice: 499,
        mrp: 999,
        gstPct: 5,
        hsnCode: '6204',
        weightGrams: 250,
        lengthCm: 28,
        widthCm: 22,
        heightCm: 4,
        size: 'M',
        color: 'Black',
        material: '100% Cotton',
        countryOfOrigin: 'India',
        description:
          'Breathable 100% cotton straight-fit printed kurti ideal for daily and office wear. Gentle machine wash.',
        keywords: ['cotton kurti', 'black kurti', 'daily wear kurti', 'straight kurti'],
      },
    ]);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="meesho-bulk-catalogue-sample.xlsx"'
    );
    return res.send(buffer);
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Failed to generate sample Excel file.',
    });
  }
});

module.exports = router;
