const express = require('express');
const multer = require('multer');
const {
  generateBulkCatalogueXlsx,
  generateMeeshoTemplateXlsx,
  inspectUploadedTemplateXlsx,
  fillUploadedTemplateXlsx,
} = require('../services/excelService');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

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
 * POST /api/listing/export-template-xlsx
 * Generates an .xlsx matching the exact 50-column Meesho Night Lights bulk template (with formulas).
 */
router.post('/export-template-xlsx', async (req, res) => {
  try {
    const products = Array.isArray(req.body?.products) ? req.body.products : [req.body];
    const templateTitle = req.body?.templateTitle;
    const buffer = await generateMeeshoTemplateXlsx(products, templateTitle);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="meesho-night-lights-filled.xlsx"'
    );
    return res.send(buffer);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Failed to generate Meesho template Excel file.',
    });
  }
});

/**
 * POST /api/listing/inspect-template
 * Inspects an uploaded Meesho category .xlsx template and returns detected sheet/columns.
 */
router.post('/inspect-template', upload.single('templateFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        ok: false,
        error: 'Please upload your Meesho sample .xlsx template file (field: templateFile).',
      });
    }
    const data = await inspectUploadedTemplateXlsx(req.file.buffer);
    return res.json({ ok: true, data });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Failed to inspect uploaded Excel template.',
    });
  }
});

/**
 * POST /api/listing/fill-uploaded-template
 * Fills ANY user-uploaded Meesho category .xlsx template with their saved product rows.
 */
router.post('/fill-uploaded-template', upload.single('templateFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        ok: false,
        error: 'Please upload your Meesho sample .xlsx template file (field: templateFile).',
      });
    }
    const productsRaw = req.body?.products;
    const products = typeof productsRaw === 'string' ? JSON.parse(productsRaw) : productsRaw;
    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'At least one product row is required.',
      });
    }

    const buffer = await fillUploadedTemplateXlsx(req.file.buffer, products);
    const baseName = String(req.file.originalname || 'meesho-template.xlsx').replace(/\.xlsx$/i, '');

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${baseName}-filled.xlsx"`
    );
    return res.send(buffer);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Failed to fill uploaded Excel template.',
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

/**
 * GET /api/listing/night-lights-sample
 * Downloads a sample Night Lights 50-column Meesho template.
 */
router.get('/night-lights-sample', async (_req, res) => {
  try {
    const buffer = await generateMeeshoTemplateXlsx([
      {
        productName: 'LED Star Projector Night Light Lamp for Bedroom',
        variation: 'Free Size',
        meeshoPrice: 299,
        mrp: 799,
        gstPct: 18,
        hsnId: '94054200',
        netWeightGms: 250,
        inventory: 100,
        countryOfOrigin: 'India',
        manufacturerName: 'Sample Lights Pvt Ltd',
        manufacturerAddress: '123 Industrial Area, Jaipur, Rajasthan',
        manufacturerPincode: '302001',
        packerName: 'Sample Lights Pvt Ltd',
        packerAddress: '123 Industrial Area, Jaipur, Rajasthan',
        packerPincode: '302001',
        color: 'Multicolour',
        genericName: 'Night Lights',
        isAssemblyRequired: 'No',
        material: 'Plastic',
        netQuantity: 1,
        powerSource: 'Corded Electric',
        productBreadth: 12,
        productHeight: 14,
        productLength: 12,
        productUnit: 'cm',
        productWeight: 0.25,
        typeOfBulb: 'LED',
        voltage: '220V',
        warrantyPeriod: 'No Warranty',
        wattage: '3W',
        weightUnit: 'kg',
        skuId: 'NL-STAR-MULTI-1',
        groupId: 'Group 01',
        productDescription: 'Rotating star projector LED night lamp for bedroom and kids room.',
      },
    ]);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="meesho-night-lights-template-sample.xlsx"'
    );
    return res.send(buffer);
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Failed to generate Night Lights sample.',
    });
  }
});

module.exports = router;
