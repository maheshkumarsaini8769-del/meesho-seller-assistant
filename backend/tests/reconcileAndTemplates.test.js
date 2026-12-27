const test = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const {
  reconcileDatasets,
  generateReconciliationXlsx,
} = require('../services/reconciliationService');
const {
  MEESHO_NIGHT_LIGHTS_COLUMNS,
  generateMeeshoTemplateXlsx,
  fillUploadedTemplateXlsx,
} = require('../services/excelService');

test('reconcileDatasets matches orders across current & next month payment files and calculates pending + profit', () => {
  const ordersRows = [
    {
      sub_order_no: 'ORD-1',
      order_date: '2026-11-02',
      sku: 'NL-1',
      quantity: 1,
      reason_for_credit_entry: 'DELIVERED',
      courier: 'Delhivery',
      customer_state: 'Maharashtra',
      supplier_listed_price: 400,
      shipping_charge: 60,
    },
    {
      sub_order_no: 'ORD-2',
      order_date: '2026-11-08',
      sku: 'NL-1',
      quantity: 1,
      reason_for_credit_entry: 'DELIVERED',
      courier: 'Shadowfax',
      customer_state: 'Gujarat',
      supplier_listed_price: 400,
      shipping_charge: 60,
    },
    {
      sub_order_no: 'ORD-3',
      order_date: '2026-11-25',
      sku: 'NL-2',
      quantity: 1,
      reason_for_credit_entry: 'DELIVERED',
      courier: 'Delhivery',
      customer_state: 'Delhi',
      supplier_listed_price: 500,
      shipping_charge: 70,
    },
    {
      sub_order_no: 'ORD-4',
      order_date: '2026-11-12',
      sku: 'NL-1',
      quantity: 1,
      reason_for_credit_entry: 'RTO',
      courier: 'Xpressbees',
      customer_state: 'Bihar',
      supplier_listed_price: 400,
      shipping_charge: 60,
    },
  ];

  const skuListRows = [
    { sku: 'NL-1', cost_price: 150, packaging_cost: 15, product_name: 'Star Lamp' },
    { sku: 'NL-2', cost_price: 200, packaging_cost: 20, product_name: 'Moon Lamp' },
  ];

  const currentPaymentRows = [
    { sub_order_no: 'ORD-1', final_settlement_amount: 330, forward_shipping_charge: 60, payment_date: '2026-11-15' },
    { sub_order_no: 'ORD-OLD', final_settlement_amount: 250, payment_date: '2026-11-03' },
  ];

  const nextPaymentRows = [
    { sub_order_no: 'ORD-2', final_settlement_amount: 325, forward_shipping_charge: 60, payment_date: '2026-12-03' },
    { sub_order_no: 'ORD-4', final_settlement_amount: -60, forward_shipping_charge: 60, payment_date: '2026-12-04' },
  ];

  const report = reconcileDatasets({
    ordersRows,
    skuListRows,
    currentPaymentRows,
    nextPaymentRows,
  });

  assert.equal(report.summary.totalOrders, 4);
  assert.equal(report.summary.settledCount, 2);
  assert.equal(report.summary.settledCurrentCount, 1);
  assert.equal(report.summary.settledNextCount, 2); // ORD-2 and ORD-4
  assert.equal(report.summary.pendingCount, 1); // ORD-3
  assert.equal(report.summary.pendingAmountEst, 430); // 500 - 70
  assert.equal(report.summary.currentMonthReceived, 330);
  assert.equal(report.summary.nextMonthReceived, 265); // 325 - 60
  assert.equal(report.summary.extraPaymentsTotal, 250);
  assert.equal(report.summary.totalBankReceived, 845); // 330 + 265 + 250
  assert.equal(report.extraPayments.length, 1);
  assert.equal(report.pendingOrders.length, 1);
  assert.equal(report.pendingOrders[0].subOrderNo, 'ORD-3');
  assert.ok(report.skuBreakdown.length === 2);
});

test('generateReconciliationXlsx produces valid multi-sheet Excel workbook', async () => {
  const report = reconcileDatasets({
    ordersRows: [
      { sub_order_no: 'ORD-1', sku: 'NL-1', supplier_listed_price: 400, shipping_charge: 60, status: 'DELIVERED' },
    ],
    skuListRows: [{ sku: 'NL-1', cost_price: 150 }],
    currentPaymentRows: [{ sub_order_no: 'ORD-1', final_settlement_amount: 330 }],
    nextPaymentRows: [],
  });
  const buf = await generateReconciliationXlsx(report);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const names = wb.worksheets.map((w) => w.name);
  assert.ok(names.includes('Summary'));
  assert.ok(names.includes('Order Reconciliation'));
  assert.ok(names.includes('SKU P&L'));
  assert.ok(names.includes('Pending Payments'));
  assert.ok(names.includes('Extra Payments'));
});

test('generateMeeshoTemplateXlsx creates exact Night Lights columns with formulas and fillUploadedTemplateXlsx fills it back', async () => {
  const buf = await generateMeeshoTemplateXlsx([
    {
      productName: 'Star Projector Lamp',
      variation: 'Free Size',
      meeshoPrice: 299,
      mrp: 799,
      gstPct: 18,
      hsnId: '94054200',
      netWeightGms: 250,
      inventory: 50,
      countryOfOrigin: 'India',
      color: 'Multicolour',
      skuId: 'NL-001',
    },
  ]);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  assert.ok(wb.getWorksheet('Instructions'));
  assert.ok(wb.getWorksheet('Validation Sheet'));
  assert.ok(wb.getWorksheet('Return Reasons'));
  const ws = wb.getWorksheet('Night-Lights-Fill this');
  assert.ok(ws);
  assert.equal(ws.getCell(5, 4).value, 'Star Projector Lamp');
  assert.equal(ws.getCell(5, 6).value, 299);
  assert.ok(ws.getCell(5, 7).value && ws.getCell(5, 7).value.formula);
  assert.equal(ws.getCell(5, 20).value && ws.getCell(5, 20).value.result, 'Not Required');

  // Test filling back an uploaded official template with 2 variant rows
  const filledBuf = await fillUploadedTemplateXlsx(buf, [
    { productName: 'Moon Lamp Warm White', meeshoPrice: 349, mrp: 899, skuId: 'NL-MOON-WW', color: 'White' },
    { productName: 'Moon Lamp Multicolour', meeshoPrice: 369, mrp: 899, skuId: 'NL-MOON-MC', color: 'Multicolour' },
  ]);
  const wb2 = new ExcelJS.Workbook();
  await wb2.xlsx.load(filledBuf);
  const ws2 = wb2.getWorksheet('Night-Lights-Fill this');
  assert.equal(ws2.getCell(5, 4).value, 'Moon Lamp Warm White');
  assert.equal(ws2.getCell(6, 4).value, 'Moon Lamp Multicolour');
  assert.equal(ws2.getCell(6, 6).value, 369);
});
