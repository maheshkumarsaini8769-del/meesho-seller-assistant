const test = require('node:test');
const assert = require('node:assert/strict');
const { getDb } = require('../db');
const {
  ingestOrdersCsv,
  getPnlReport,
  getReconciliationReport,
} = require('../services/csvParser');

test('ingestOrdersCsv processes 100 rows in <2s and computes per-SKU P&L + CRR', async () => {
  const db = getDb(':memory:');
  const lines = [
    'Sub Order No,Order Date,SKU,Product Name,Quantity,Reason for Credit Entry,Courier,Customer State,Supplier Listed Price (Incl. GST + Commission),Shipping Charge,Product Cost',
  ];

  for (let i = 1; i <= 100; i += 1) {
    const sku = i % 2 === 0 ? 'SKU-EVEN' : 'SKU-ODD';
    const status = i % 10 === 0 ? 'RTO' : i % 25 === 0 ? 'CUSTOMER_RETURN' : 'DELIVERED';
    const date = i <= 50 ? '2026-12-01' : '2026-12-10';
    lines.push(`SUB-${i},${date},${sku},Test Product ${sku},1,${status},Delhivery,Maharashtra,500,70,200`);
  }

  const result = await ingestOrdersCsv(db, Buffer.from(lines.join('\n'), 'utf8'), {
    defaultPackagingCost: 15,
    commissionPct: 0,
    gstPct: 18,
  });

  assert.equal(result.processedRows, 100);
  assert.ok(result.durationMs < 2000, `Expected <2000ms, got ${result.durationMs}ms`);

  const report = getPnlReport(db, { sortBy: 'sku', sortDir: 'asc' });
  assert.equal(report.summary.totalOrders, 100);
  assert.equal(report.summary.totalSkus, 2);
  assert.equal(report.summary.rtoPct, 10);
  assert.ok(report.summary.crrPct > 0);
});

test('getReconciliationReport detects short payouts and missing payments', async () => {
  const db = getDb(':memory:');
  const csv = [
    'Sub Order No,Order Date,SKU,Quantity,Order Status,Selling Price,Shipping Charge,Final Settlement Amount,Bank Credit',
    'ORD-1,2026-12-01,SKU-1,1,DELIVERED,500,70,417.4,350',
    'ORD-2,2026-12-01,SKU-1,1,DELIVERED,500,70,,',
  ].join('\n');

  await ingestOrdersCsv(db, Buffer.from(csv, 'utf8'), { gstPct: 18 });
  const recon = getReconciliationReport(db);
  assert.equal(recon.summary.mismatchCount, 2);
  assert.equal(recon.mismatches[0].type, 'DELAYED_SETTLEMENT');
  assert.equal(recon.mismatches[1].type, 'SHORT_PAYOUT');
});
