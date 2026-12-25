const test = require('node:test');
const assert = require('node:assert/strict');
const { getDb } = require('../db');
const { recordAndComputeVelocity } = require('../services/velocityService');

test('recordAndComputeVelocity tracks daily rating snapshots and computes history_delta', () => {
  const db = getDb(':memory:');
  const day1 = Date.UTC(2026, 11, 20, 10, 0, 0);
  const day3 = Date.UTC(2026, 11, 22, 10, 0, 0);

  const sellersDay1 = [
    {
      sellerName: 'Vinyl Wallpaper (#538309434)',
      productUrl: 'https://www.meesho.com/vinyl-wallpaper/p/abc123',
      ratingCount: 100,
      reviewCount: 20,
      minPrice: 128,
      estDailyOrders: 6,
    },
  ];

  const resDay1 = recordAndComputeVelocity(db, 'Home & Kitchen', sellersDay1, day1);
  assert.equal(resDay1[0].velocitySource, 'baseline');
  assert.equal(resDay1[0].ratingDelta, 0);
  assert.equal(resDay1[0].estDailyOrders, 6);

  const sellersDay3 = [
    {
      ...sellersDay1[0],
      ratingCount: 112,
    },
  ];

  const resDay3 = recordAndComputeVelocity(db, 'Home & Kitchen', sellersDay3, day3);
  assert.equal(resDay3[0].velocitySource, 'history_delta');
  assert.equal(resDay3[0].ratingDelta, 12);
  assert.equal(resDay3[0].daysTracked, 2);
  assert.equal(resDay3[0].estDailyOrders, 60);
});
