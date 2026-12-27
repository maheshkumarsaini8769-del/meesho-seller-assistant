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
  const types = recon.mismatches.map((m) => m.type).sort();
  assert.deepEqual(types, ['DELAYED_SETTLEMENT', 'SHORT_PAYOUT']);
});

test('orders data is strictly isolated per user account (userId)', async () => {
  const db = getDb(':memory:');
  const csvA = 'Sub Order No,Order Date,SKU,Quantity,Order Status,Selling Price,Shipping Charge,Product Cost\nA-1,2026-12-01,SKU-A,1,DELIVERED,499,60,180\n';
  const csvB = 'Sub Order No,Order Date,SKU,Quantity,Order Status,Selling Price,Shipping Charge,Product Cost\nB-1,2026-12-01,SKU-B,1,DELIVERED,799,70,300\n';

  await ingestOrdersCsv(db, Buffer.from(csvA, 'utf8'), { userId: 1 });
  await ingestOrdersCsv(db, Buffer.from(csvB, 'utf8'), { userId: 2 });

  const pnlA = getPnlReport(db, { userId: 1 });
  const pnlB = getPnlReport(db, { userId: 2 });
  const pnlC = getPnlReport(db, { userId: 3 });

  assert.equal(pnlA.summary.totalOrders, 1);
  assert.equal(pnlA.rows[0].sku, 'SKU-A');
  assert.equal(pnlB.summary.totalOrders, 1);
  assert.equal(pnlB.rows[0].sku, 'SKU-B');
  assert.equal(pnlC.summary.totalOrders, 0);
});
