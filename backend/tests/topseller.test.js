const test = require('node:test');
const assert = require('node:assert/strict');
const { getDb } = require('../db');
const { getCachedCategory, setCachedCategory } = require('../services/cache');
const { aggregateAndRankSellers } = require('../services/scraperService');

test('aggregateAndRankSellers computes inferredScore and ranks >=10 sellers', () => {
  const rawItems = [];
  for (let i = 1; i <= 12; i += 1) {
    rawItems.push({
      sellerName: `Seller ${i}`,
      productName: `Kurti Design ${i}`,
      rating: 3.8 + (i % 5) * 0.2,
      ratingCount: 100 * i,
      reviewsCount: 50 * i,
      price: 350 + i * 25,
      mrp: 799,
      dispatchTime: '2 days',
      bestseller: i === 12,
    });
  }

  const ranked = aggregateAndRankSellers(rawItems);
  assert.equal(ranked.length, 12);
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[0].isInferred, true);
  assert.ok(ranked[0].inferredScore >= ranked[1].inferredScore);
});

test('24h cache stores and retrieves category payload', () => {
  const db = getDb(':memory:');
  const payload = { category: 'Women Kurtis', sellers: [{ rank: 1, sellerName: 'A' }] };
  setCachedCategory(db, 'Women Kurtis', 'apify', payload);

  const hit = getCachedCategory(db, 'Women Kurtis');
  assert.ok(hit);
  assert.equal(hit.payload.sellers[0].sellerName, 'A');
});
