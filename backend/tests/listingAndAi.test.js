const test = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const {
  generateBulkCatalogueXlsx,
  MEESHO_BULK_COLUMNS,
} = require('../services/excelService');
const {
  clampTitle,
  extractJsonObject,
  normalizeListingPayload,
} = require('../services/aiService');

test('generateBulkCatalogueXlsx creates valid .xlsx with Meesho headers', async () => {
  const buf = await generateBulkCatalogueXlsx([
    {
      sku: 'TEST-SKU-1',
      title: 'Cotton Printed Kurti',
      category: 'Women Kurtis',
      sellingPrice: 499,
      mrp: 899,
      gstPct: 5,
      weightGrams: 250,
      keywords: ['kurti', 'cotton'],
    },
  ]);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const sheet = wb.getWorksheet('Catalogue');
  assert.ok(sheet);

  const headerValues = sheet.getRow(1).values.slice(1);
  assert.deepEqual(
    headerValues,
    MEESHO_BULK_COLUMNS.map((c) => c.header)
  );

  assert.equal(sheet.getRow(2).getCell(1).value, 'TEST-SKU-1');
  assert.equal(sheet.getRow(2).getCell(2).value, 'Cotton Printed Kurti');
  assert.equal(sheet.getRow(2).getCell(5).value, 499);
});

test('aiService enforces <=60 char title and valid JSON normalization', () => {
  const longTitle =
    'Premium Handcrafted Pure Cotton Printed Anarkali Kurti For Women Daily Wear';
  const clamped = clampTitle(longTitle);
  assert.ok(clamped.length <= 60, `Expected <=60 chars, got ${clamped.length}`);

  const parsed = extractJsonObject(
    '```json\n{"title":"Cotton Kurti","description":"Soft cotton.","keywords":["kurti","cotton"]}\n```'
  );
  const normalized = normalizeListingPayload(parsed);
  assert.equal(normalized.title, 'Cotton Kurti');
  assert.equal(normalized.description, 'Soft cotton.');
  assert.deepEqual(normalized.keywords, ['kurti', 'cotton']);
});
