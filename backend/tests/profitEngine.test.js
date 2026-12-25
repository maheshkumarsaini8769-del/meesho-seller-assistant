const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateProfit } = require('../services/profitEngine');

test('calculateProfit computes v2 deterministic breakdown with TDS/TCS/AdSpend/CRR', () => {
  const result = calculateProfit({
    sellingPrice: 500,
    mrp: 799,
    shipping: 70,
    reverseShipping: 70,
    productCost: 200,
    packagingCost: 15,
    commissionPct: 0,
    gstPct: 18,
    tdsPct: 1,
    tcsPct: 1,
    adSpend: 20,
    rtoPct: 10,
    crrPct: 5,
    lengthCm: 25,
    widthCm: 20,
    heightCm: 10,
  });

  // commission = 0
  // gstOnFees = 70 * 0.18 = 12.6
  // tds = 500 * 0.01 = 5
  // tcs = 500 * 0.01 = 5
  // rtoRisk = 0.10 * (70 + 70 + 15) = 15.5
  // crrLoss = 0.05 * (70 + 15) = 4.25
  // expectedReturnLoss = 19.75
  // totalDeductions = 200 + 15 + 70 + 0 + 12.6 + 5 + 5 + 20 + 19.75 = 347.35
  // profit = 500 - 347.35 = 152.65
  assert.equal(result.volumetricWeightKg, 1);
  assert.equal(result.gstOnFees, 12.6);
  assert.equal(result.tds, 5);
  assert.equal(result.tcs, 5);
  assert.equal(result.rtoRisk, 15.5);
  assert.equal(result.crrLoss, 4.25);
  assert.equal(result.expectedReturnLoss, 19.75);
  assert.equal(result.totalDeductions, 347.35);
  assert.equal(result.profit, 152.65);
  assert.equal(result.marginPct, 30.53);
  assert.equal(result.source, 'rule-engine');
});

test('calculateProfit handles zero sellingPrice safely', () => {
  const result = calculateProfit({
    sellingPrice: 0,
    shipping: 50,
    productCost: 100,
  });
  assert.equal(result.marginPct, 0);
  assert.ok(result.profit < 0);
});

test('calculateProfit rejects negative numbers', () => {
  assert.throws(() => {
    calculateProfit({ sellingPrice: -100 });
  }, /Invalid numeric value/);
});

test('calculateProfit sets isProfitCalculable=false when sellingPrice or productCost missing', () => {
  const noCost = calculateProfit({ sellingPrice: 499, shipping: 70 });
  assert.equal(noCost.hasSellingPrice, true);
  assert.equal(noCost.hasProductCost, false);
  assert.equal(noCost.isProfitCalculable, false);

  const zeroPrice = calculateProfit({ sellingPrice: 0, productCost: 150 });
  assert.equal(zeroPrice.hasSellingPrice, false);
  assert.equal(zeroPrice.hasProductCost, true);
  assert.equal(zeroPrice.isProfitCalculable, false);
});
