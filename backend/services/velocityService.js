/**
 * Product Review Velocity Tracking Service
 *
 * Stores daily snapshots of Meesho product rating/review counts in SQLite
 * and calculates real rating-growth velocity (Tingily-style) when a prior
 * day's snapshot exists in the database.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const LOOKBACK_MS = 30 * DAY_MS;

/**
 * Records today's rating/review snapshot for each seller/product and
 * enriches each item with review-velocity-based estimated daily orders.
 *
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} category
 * @param {Array<object>} sellers
 * @param {number} [nowMs] Optional timestamp override for deterministic tests
 * @returns {Array<object>}
 */
function recordAndComputeVelocity(db, category, sellers, nowMs = Date.now()) {
  if (!db || !Array.isArray(sellers) || sellers.length === 0) {
    return Array.isArray(sellers) ? sellers : [];
  }

  const today = new Date(nowMs).toISOString().slice(0, 10);
  const lookbackCutoff = nowMs - LOOKBACK_MS;
  const normalizedCategory = String(category || '').trim().toLowerCase();

  const findBaselineStmt = db.prepare(`
    SELECT rating_count, review_count, min_price, captured_date, captured_at
    FROM product_velocity_snapshots
    WHERE product_key = ?
      AND captured_date < ?
      AND captured_at >= ?
    ORDER BY captured_at ASC
    LIMIT 1
  `);

  const upsertSnapshotStmt = db.prepare(`
    INSERT INTO product_velocity_snapshots (
      product_key, category, rating_count, review_count, min_price, captured_date, captured_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(product_key, captured_date) DO UPDATE SET
      category = excluded.category,
      rating_count = excluded.rating_count,
      review_count = excluded.review_count,
      min_price = excluded.min_price,
      captured_at = excluded.captured_at
  `);

  return sellers.map((item) => {
    const productKey = String(item.productUrl || item.sellerName || '')
      .trim()
      .toLowerCase();
    if (!productKey) return item;

    const ratingCount = Math.max(0, Number(item.ratingCount) || 0);
    const reviewCount = Math.max(0, Number(item.reviewCount) || 0);
    const minPrice = Math.max(0, Number(item.minPrice) || 0);

    const prev = findBaselineStmt.get(productKey, today, lookbackCutoff);

    upsertSnapshotStmt.run(
      productKey,
      normalizedCategory,
      ratingCount,
      reviewCount,
      minPrice,
      today,
      nowMs
    );

    if (prev) {
      const daysTracked = Math.max(1, (nowMs - Number(prev.captured_at)) / DAY_MS);
      const ratingDelta = Math.max(0, ratingCount - (Number(prev.rating_count) || 0));
      if (ratingDelta > 0) {
        const dailyRatingsGain = ratingDelta / daysTracked;
        // ~10% of Meesho buyers leave a rating => estDailyOrders ≈ dailyRatingsGain * 10
        const estDailyOrders = Math.max(1, Math.round(dailyRatingsGain * 10));
        return {
          ...item,
          estDailyOrders,
          velocitySource: 'history_delta',
          ratingDelta,
          daysTracked: Math.round(daysTracked * 10) / 10,
        };
      }
    }

    return {
      ...item,
      estDailyOrders: item.estDailyOrders ?? (ratingCount > 0 ? Math.max(1, Math.round((ratingCount * 10) / 180)) : 0),
      velocitySource: 'baseline',
      ratingDelta: 0,
      daysTracked: 0,
    };
  });
}

module.exports = {
  recordAndComputeVelocity,
};
