const test = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument } = require('pdf-lib');
const {
  generateSampleLabelPdf,
  cropShippingLabelPdf,
  scanSuspiciousOrders,
} = require('../services/toolsService');

test('cropShippingLabelPdf crops A4 sample PDF into Thermal 4x6 and A4 4-up layouts', async () => {
  const samplePdf = await generateSampleLabelPdf();
  assert.equal(samplePdf.slice(0, 5).toString(), '%PDF-');

  const thermal = await cropShippingLabelPdf(samplePdf, { marketplace: 'meesho', layout: 'thermal' });
  assert.equal(thermal.pageCount, 2);
  assert.equal(thermal.outputPages, 2);
  const thermalDoc = await PDFDocument.load(thermal.buffer);
  assert.equal(thermalDoc.getPageCount(), 2);
  const { width, height } = thermalDoc.getPage(0).getSize();
  assert.equal(Math.round(width), 288);
  assert.equal(Math.round(height), 432);

  const a4FourUp = await cropShippingLabelPdf(samplePdf, { marketplace: 'flipkart', layout: 'a4_4up' });
  assert.equal(a4FourUp.pageCount, 2);
  assert.equal(a4FourUp.outputPages, 1);
});

test('scanSuspiciousOrders flags RTO, bulk quantity, and same-day state bursts deterministically', () => {
  const orders = [
    { sub_order_no: 'ORD-1', order_date: '2026-12-20', sku: 'SKU-A', quantity: 1, selling_price: 399, status: 'DELIVERED', state: 'Maharashtra', courier: 'Delhivery' },
    { sub_order_no: 'ORD-2', order_date: '2026-12-21', sku: 'SKU-B', quantity: 3, selling_price: 600, status: 'RTO', state: 'Bihar', courier: 'Shadowfax' },
    { sub_order_no: 'ORD-3', order_date: '2026-12-21', sku: 'SKU-B', quantity: 1, selling_price: 600, status: 'RTO', state: 'Bihar', courier: 'Shadowfax' },
  ];

  const report = scanSuspiciousOrders(orders);
  assert.equal(report.summary.totalScanned, 3);
  assert.equal(report.summary.highRiskCount, 2);
  assert.equal(report.summary.lowRiskCount, 1);
  assert.equal(report.flaggedOrders[0].subOrderNo, 'ORD-2');
  assert.ok(report.flaggedOrders[0].riskScore >= 50);
});
