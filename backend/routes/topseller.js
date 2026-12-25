const express = require('express');
const { getDb } = require('../db');
const {
  getCachedCategory,
  setCachedCategory,
  getCacheStats,
} = require('../services/cache');
const { fetchTopSellers, analyzeProductUrl } = require('../services/scraperService');
const { recordAndComputeVelocity } = require('../services/velocityService');
const { calculateProfit } = require('../services/profitEngine');

const router = express.Router();

// Minimum 10s throttle on manual refresh button per category
const REFRESH_THROTTLE_MS = 10 * 1000;
const lastRefreshByCategory = new Map();

const OVERALL_KEYS = new Set(['all categories (overall top)', 'all', 'overall']);

function buildOverallTopSellers(db, extraSellers = []) {
  const now = Date.now();
  const rows = db
    .prepare(
      `SELECT category, payload_json, fetched_at FROM top_seller_cache
       WHERE expires_at > ? AND category NOT IN ('all categories (overall top)', 'all', 'overall')`
    )
    .all(now);

  const byKey = new Map();
  let latestFetched = 0;

  for (const row of rows) {
    if (Number(row.fetched_at) > latestFetched) latestFetched = Number(row.fetched_at);
    let parsed = null;
    try {
      parsed = JSON.parse(row.payload_json);
    } catch {
      parsed = null;
    }
    const list = Array.isArray(parsed?.sellers) ? parsed.sellers : [];
    for (const s of list) {
      const k = String(s.productUrl || s.sellerName || '').trim().toLowerCase();
      if (!k || byKey.has(k)) continue;
      if (!s.image) continue;
      const count = Number(s.ratingCount || s.reviewCount || 0);
      const estDailyOrders =
        s.estDailyOrders != null
          ? s.estDailyOrders
          : count > 0
            ? Math.max(1, Math.round((count * 10) / 180))
            : 0;
      byKey.set(k, {
        ...s,
        estDailyOrders,
        subCategory: s.subCategory || row.category,
      });
    }
  }

  for (const s of extraSellers) {
    const k = String(s.productUrl || s.sellerName || '').trim().toLowerCase();
    if (!k || byKey.has(k)) continue;
    byKey.set(k, s);
  }

  const merged = Array.from(byKey.values())
    .sort((a, b) => (Number(b.inferredScore) || 0) - (Number(a.inferredScore) || 0))
    .slice(0, 40)
    .map((s, idx) => ({ ...s, rank: idx + 1 }));

  return {
    sellers: merged,
    lastUpdated: latestFetched ? new Date(latestFetched).toISOString() : new Date().toISOString(),
  };
}

/**
 * GET /api/top-sellers?category=Women+Kurtis&refresh=false
 * Returns 24h-cached inferred top sellers for a category.
 */
router.get('/', async (req, res) => {
  try {
    const category = String(req.query.category || '').trim();
    if (!category) {
      return res.status(400).json({
        ok: false,
        error: 'Query parameter "category" is required.',
      });
    }

    const forceRefresh = req.query.refresh === 'true';
    const cacheOnly = req.query.cacheOnly === 'true';
    const provider = req.query.provider || req.header('x-scraper-provider') || 'apify';
    const apiKey = req.header('x-scraper-key') || '';
    const actorId = req.header('x-apify-actor') || '';

    const db = getDb();
    const isOverall = OVERALL_KEYS.has(category.toLowerCase());

    if (isOverall && !forceRefresh) {
      const overall = buildOverallTopSellers(db);
      if (overall.sellers.length > 0) {
        return res.json({
          ok: true,
          data: {
            category,
            provider: 'apify',
            formula: 'rating * log10(reviewCount + 1) * priceCompetitivenessScore',
            sellers: overall.sellers,
            cached: true,
            lastUpdated: overall.lastUpdated,
            cacheStats: getCacheStats(),
          },
        });
      }
    }

    if (!forceRefresh) {
      const cached = getCachedCategory(db, category);
      if (cached && Array.isArray(cached.payload?.sellers) && cached.payload.sellers.length > 0) {
        return res.json({
          ok: true,
          data: {
            ...cached.payload,
            cached: true,
            lastUpdated: new Date(cached.fetchedAt).toISOString(),
            cacheStats: getCacheStats(),
          },
        });
      }
      if (cacheOnly) {
        return res.json({
          ok: true,
          data: {
            category,
            provider,
            cached: false,
            needsFetch: true,
            sellers: [],
            cacheStats: getCacheStats(),
          },
        });
      }
    } else {
      const last = lastRefreshByCategory.get(category.toLowerCase()) || 0;
      if (Date.now() - last < REFRESH_THROTTLE_MS) {
        const cached = getCachedCategory(db, category);
        if (cached) {
          return res.json({
            ok: true,
            data: {
              ...cached.payload,
              cached: true,
              throttled: true,
              lastUpdated: new Date(cached.fetchedAt).toISOString(),
              cacheStats: getCacheStats(),
            },
          });
        }
      }
      lastRefreshByCategory.set(category.toLowerCase(), Date.now());
    }

    const searchCategory = isOverall ? 'best seller' : category;
    const result = await fetchTopSellers({ category: searchCategory, provider, apiKey, actorId });
    if (Array.isArray(result.sellers) && result.sellers.length > 0) {
      result.sellers = recordAndComputeVelocity(db, searchCategory, result.sellers);
    }
    if (isOverall) {
      const overall = buildOverallTopSellers(db, result.sellers);
      result.category = category;
      result.sellers = overall.sellers;
    }
    const fetchedAt =
      result.sellers.length > 0
        ? setCachedCategory(db, category, result.provider, result).fetchedAt
        : Date.now();

    return res.json({
      ok: true,
      data: {
        ...result,
        cached: false,
        lastUpdated: new Date(fetchedAt).toISOString(),
        cacheStats: getCacheStats(),
      },
    });
  } catch (err) {
    const status = err.code === 'MISSING_PROVIDER_KEY' ? 400 : 500;
    return res.status(status).json({
      ok: false,
      code: err.code || 'TOP_SELLER_ERROR',
      error: err.message || 'Failed to fetch top sellers.',
    });
  }
});

/**
 * POST /api/top-sellers/recommend-price
 * Profit-Optimal Price Recommender: tests candidate prices around competitor median
 * using deterministic rule engine + estimated CRR/RTO.
 */
router.post('/recommend-price', (req, res) => {
  try {
    const {
      competitorMedianPrice = 499,
      productCost = 180,
      packagingCost = 15,
      shipping = 70,
      gstPct = 18,
      rtoPct = 12,
      crrPct = 8,
    } = req.body || {};

    const base = Math.max(100, Number(competitorMedianPrice) || 499);
    const candidates = [
      Math.round(base * 0.9),
      Math.round(base * 0.95),
      Math.round(base),
      Math.round(base * 1.05),
    ];

    const options = candidates.map((price) => {
      const calc = calculateProfit({
        sellingPrice: price,
        shipping,
        reverseShipping: shipping,
        productCost,
        packagingCost,
        gstPct,
        rtoPct,
        crrPct,
      });
      return {
        sellingPrice: price,
        expectedProfit: calc.profit,
        marginPct: calc.marginPct,
        message: `If you sell at ₹${price}, your expected profit after returns will be ₹${calc.profit} (${calc.marginPct}%).`,
      };
    });

    const best = options.reduce((a, b) => (b.expectedProfit > a.expectedProfit ? b : a), options[0]);
    return res.json({ ok: true, data: { best, options } });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err.message });
  }
});

/**
 * POST /api/top-sellers/analyze-url
 * Analyzes a pasted Meesho product URL via backend provider (cached 24h, rate-limited).
 */
router.post('/analyze-url', async (req, res) => {
  try {
    const url = String(req.body?.url || '').trim();
    if (!url) {
      return res.status(400).json({ ok: false, error: 'Product URL is required.' });
    }

    const cacheKey = `url:${url.toLowerCase()}`;
    const db = getDb();
    const cached = getCachedCategory(db, cacheKey);
    if (cached) {
      return res.json({
        ok: true,
        data: {
          ...cached.payload,
          cached: true,
          lastUpdated: new Date(cached.fetchedAt).toISOString(),
        },
      });
    }

    const provider = req.body?.provider || req.header('x-scraper-provider') || 'apify';
    const apiKey = req.header('x-scraper-key') || '';
    const actorId = req.header('x-apify-actor') || '';

    const result = await analyzeProductUrl({ url, provider, apiKey, actorId });
    const { fetchedAt } = setCachedCategory(db, cacheKey, provider, result);

    return res.json({
      ok: true,
      data: {
        ...result,
        cached: false,
        lastUpdated: new Date(fetchedAt).toISOString(),
      },
    });
  } catch (err) {
    const status = err.code === 'MISSING_PROVIDER_KEY' ? 400 : 400;
    return res.status(status).json({
      ok: false,
      code: err.code || 'URL_ANALYSIS_ERROR',
      error: err.message || 'Failed to analyze product URL.',
    });
  }
});

module.exports = router;
