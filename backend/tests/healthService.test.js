const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateAccountHealth } = require('../services/healthService');

test('evaluateAccountHealth computes score and prioritized checklist', () => {
  const result = evaluateAccountHealth({
    rating: 3.6,
    crrPct: 16,
    rtoPct: 22,
    cancellationPct: 3,
    dispatchHours: 36,
    priceDiffPct: 12,
    category: 'Women Kurtis',
    title: 'Kurti',
    keywords: 'kurti',
  });

  assert.ok(result.healthScore >= 0 && result.healthScore <= 100);
  assert.ok(result.checklist.length >= 3);
  assert.ok(result.titleAudit.missingKeywords.length > 0);
});
