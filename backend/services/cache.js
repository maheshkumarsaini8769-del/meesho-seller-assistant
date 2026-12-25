/**
 * 24-Hour SQLite Cache for Competitor / Top-Seller Insights
 * Minimum TTL: 24 hours (86,400,000 ms).
 */

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

let cacheHits = 0;
let cacheMisses = 0;

function getCacheStats() {
  const total = cacheHits + cacheMisses;
  const hitRate = total > 0 ? Math.round((cacheHits / total) * 1000) / 10 : 0;
  return { cacheHits, cacheMisses, hitRatePct: hitRate };
}

function getCachedCategory(db, category) {
  const key = String(category || '').trim().toLowerCase();
  const row = db
    .prepare('SELECT category, provider, payload_json, fetched_at, expires_at FROM top_seller_cache WHERE category = ?')
    .get(key);

  if (!row || row.expires_at <= Date.now()) {
    cacheMisses += 1;
    const stats = getCacheStats();
    console.log(`[top-seller-cache] MISS category="${key}" hitRate=${stats.hitRatePct}%`);
    return null;
  }

  cacheHits += 1;
  const stats = getCacheStats();
  console.log(`[top-seller-cache] HIT category="${key}" hitRate=${stats.hitRatePct}%`);

  return {
    category: row.category,
    provider: row.provider,
    fetchedAt: row.fetched_at,
    expiresAt: row.expires_at,
    payload: JSON.parse(row.payload_json),
  };
}

function setCachedCategory(db, category, provider, payload, ttlMs = DEFAULT_TTL_MS) {
  const key = String(category || '').trim().toLowerCase();
  const safeTtl = Math.max(DEFAULT_TTL_MS, Number(ttlMs) || DEFAULT_TTL_MS);
  const now = Date.now();
  const expiresAt = now + safeTtl;

  db.prepare(
    `
    INSERT INTO top_seller_cache (category, provider, payload_json, fetched_at, expires_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(category) DO UPDATE SET
      provider = excluded.provider,
      payload_json = excluded.payload_json,
      fetched_at = excluded.fetched_at,
      expires_at = excluded.expires_at
  `
  ).run(key, provider, JSON.stringify(payload), now, expiresAt);

  return { fetchedAt: now, expiresAt };
}

module.exports = {
  DEFAULT_TTL_MS,
  getCachedCategory,
  setCachedCategory,
  getCacheStats,
};
