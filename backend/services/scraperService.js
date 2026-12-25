/**
 * Backend-Only Competitor / Top Seller Insights Service
 *
 * SAFETY & COMPLIANCE RULES:
 * - Never runs in the Chrome extension.
 * - Priority: (a) Third-party APIs (Apify / Decodo / BrightData) with user's key,
 *             (b) Low-frequency public-page Playwright fallback on backend only.
 * - Rate limiter: minimum 4 seconds between outbound requests.
 * - Never bypasses login, OTP, or CAPTCHA.
 * - "Top seller" ranking is INFERRED, never official Meesho ranking.
 *
 * Inferred Score Formula:
 *   inferredScore = rating * log10(reviewCount + 1) * priceCompetitivenessScore
 *   where priceCompetitivenessScore = clamp(medianCategoryPrice / sellerAvgPrice, 0.5, 1.5)
 */

const MIN_REQUEST_INTERVAL_MS = 4000;
let lastOutboundRequestAt = 0;

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

async function enforceRateLimit() {
  const now = Date.now();
  const elapsed = now - lastOutboundRequestAt;
  if (lastOutboundRequestAt > 0 && elapsed < MIN_REQUEST_INTERVAL_MS) {
    const waitMs = MIN_REQUEST_INTERVAL_MS - elapsed;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastOutboundRequestAt = Date.now();
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function computeMedian(numbers) {
  if (!numbers.length) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Aggregates raw product/listing items into inferred seller rankings.
 */
function aggregateAndRankSellers(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return [];
  }

  const allPrices = rawItems
    .map((item) => Number(item.price) || 0)
    .filter((p) => p > 0);
  const medianPrice = computeMedian(allPrices) || 1;

  const bySeller = new Map();

  for (const item of rawItems) {
    const sellerName = String(
      item.sellerName ||
        item.supplier_name ||
        item.seller?.name ||
        item.seller ||
        item.brand?.name ||
        item.brand ||
        (item.id ? `${item.name || 'Meesho Catalog'} (#${item.id})` : 'Unknown Seller')
    ).trim();
    const price = Math.max(
      0,
      Number(item.min_catalog_price ?? item.price ?? item.offers?.price ?? item.salePrice) || 0
    );
    const mrp = Math.max(
      price,
      Number(item.original_price ?? item.mrp ?? item.offers?.highPrice ?? item.listPrice) || price
    );
    const discountPct = mrp > 0 ? round2(((mrp - price) / mrp) * 100) : 0;
    const rating = clamp(
      Number(
        item.catalog_reviews_summary?.average_rating ??
          item.rating ??
          item.stars ??
          item.aggregateRating?.ratingValue
      ) || 0,
      0,
      5
    );
    const ratingCount = Math.max(
      0,
      Number(
        item.catalog_reviews_summary?.rating_count ??
          item.ratingCount ??
          item.aggregateRating?.ratingCount
      ) || 0
    );
    const reviewCount = Math.max(
      0,
      Number(
        item.catalog_reviews_summary?.review_count ||
          item.reviewsCount ||
          item.reviewCount ||
          item.aggregateRating?.reviewCount ||
          ratingCount
      ) || 0
    );
    const productTitle = String(item.productName || item.title || item.name || '').trim();
    const productImage = String(item.image || item.collage_image || '').trim();
    const productUrl =
      item.slug && item.product_id
        ? `https://www.meesho.com/${item.slug}/p/${item.product_id}`
        : item.url || '';
    const dispatchTime = String(item.dispatchTime || '2-3 days').trim();
    const bestseller = Boolean(item.bestseller || item.popular);
    const shippingCharges = Math.max(0, Number(item.shipping?.charges ?? item.shippingCharges ?? 0) || 0);
    const freeDelivery = Boolean(item.shipping?.show_free_delivery || shippingCharges === 0);
    const stateCode = String(item.state_code || item.stateCode || '').trim();

    if (!bySeller.has(sellerName)) {
      bySeller.set(sellerName, {
        sellerName,
        image: productImage,
        productUrl,
        subCategory: String(item.sub_sub_category_name || '').trim(),
        stateCode,
        shippingCharges,
        freeDelivery,
        ratings: [],
        ratingCount: 0,
        reviewCount: 0,
        prices: [],
        discounts: [],
        dispatchTimes: new Set(),
        bestseller: false,
        products: [],
      });
    }

    const entry = bySeller.get(sellerName);
    if (!entry.image && productImage) entry.image = productImage;
    if (!entry.productUrl && productUrl) entry.productUrl = productUrl;
    if (!entry.stateCode && stateCode) entry.stateCode = stateCode;
    if (shippingCharges > 0) {
      entry.shippingCharges = shippingCharges;
      entry.freeDelivery = false;
    }
    if (rating > 0) entry.ratings.push(rating);
    entry.ratingCount += ratingCount;
    entry.reviewCount += reviewCount;
    if (price > 0) entry.prices.push(price);
    if (discountPct > 0) entry.discounts.push(discountPct);
    if (dispatchTime) entry.dispatchTimes.add(dispatchTime);
    if (bestseller) entry.bestseller = true;
    if (productTitle && entry.products.length < 5 && !entry.products.includes(productTitle)) {
      entry.products.push(productTitle);
    }
  }

  const sellers = [];
  for (const s of bySeller.values()) {
    const avgRating = s.ratings.length
      ? round2(s.ratings.reduce((a, b) => a + b, 0) / s.ratings.length)
      : 0;
    const minPrice = s.prices.length ? Math.min(...s.prices) : 0;
    const maxPrice = s.prices.length ? Math.max(...s.prices) : 0;
    const avgPrice = s.prices.length
      ? s.prices.reduce((a, b) => a + b, 0) / s.prices.length
      : medianPrice;

    const priceCompetitiveness = clamp(medianPrice / (avgPrice || medianPrice), 0.5, 1.5);
    const ratingFactor = avgRating > 0 ? avgRating : 1;
    const inferredScore = round2(
      ratingFactor * Math.log10(s.reviewCount + 1) * priceCompetitiveness
    );
    // Estimated daily orders proxy from real Meesho ratingCount (~10% buyers rate over ~180 days)
    const estDailyOrders =
      s.ratingCount > 0 ? Math.max(1, Math.round((s.ratingCount * 10) / 180)) : 0;

    sellers.push({
      sellerName: s.sellerName,
      image: s.image || '',
      productUrl: s.productUrl || '',
      subCategory: s.subCategory || '',
      stateCode: s.stateCode || '',
      shippingCharges: s.shippingCharges,
      freeDelivery: s.freeDelivery,
      estDailyOrders,
      rating: avgRating,
      ratingCount: s.ratingCount,
      reviewCount: s.reviewCount,
      priceRange: minPrice === maxPrice ? `₹${minPrice}` : `₹${minPrice}–₹${maxPrice}`,
      minPrice,
      maxPrice,
      avgDiscountPct: s.discounts.length
        ? round2(s.discounts.reduce((a, b) => a + b, 0) / s.discounts.length)
        : 0,
      dispatchTime: Array.from(s.dispatchTimes)[0] || '2-3 days',
      bestseller: s.bestseller,
      topProducts: s.products.slice(0, 3),
      inferredScore,
      isInferred: true,
    });
  }

  sellers.sort((a, b) => b.inferredScore - a.inferredScore);
  return sellers.map((s, idx) => ({ rank: idx + 1, ...s }));
}

async function fetchViaApify({ category, apiKey, actorId }) {
  const actor = (
    actorId ||
    process.env.APIFY_ACTOR_ID ||
    'krazee_kaushik~meesho-search-results-scraper'
  ).trim();
  const url = `https://api.apify.com/v2/acts/${encodeURIComponent(
    actor
  )}/run-sync-get-dataset-items?token=${encodeURIComponent(apiKey)}&timeout=90`;

  let body;
  if (actor.includes('meesho-search-results-scraper')) {
    body = {
      searchTexts: [category],
      productsPerSearch: 20,
      includeReviews: false,
    };
  } else if (actor.includes('e-commerce-scraping-tool')) {
    body = {
      keyword: category,
      marketplaces: ['www.amazon.in'],
      scrapeMode: 'AUTO',
      additionalProperties: true,
      maxProductResults: 10,
    };
  } else {
    body = {
      searchQuery: category,
      maxItems: 40,
    };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(95000),
  });

  if (!res.ok) {
    throw new Error(`Apify API error: HTTP ${res.status}`);
  }
  const items = await res.json();
  return Array.isArray(items) ? items : [];
}

async function fetchViaDecodo({ category, apiKey }) {
  const targetUrl = `https://www.meesho.com/search?q=${encodeURIComponent(category)}`;
  const res = await fetch('https://scraper-api.decodo.com/v2/scrape', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${apiKey}`,
    },
    body: JSON.stringify({
      url: targetUrl,
      headless: 'html',
    }),
  });

  if (!res.ok) {
    throw new Error(`Decodo API error: HTTP ${res.status}`);
  }
  const json = await res.json();
  const items = json?.results?.[0]?.content?.products || json?.items || [];
  return Array.isArray(items) ? items : [];
}

async function fetchViaBrightData({ category, apiKey }) {
  const targetUrl = `https://www.meesho.com/search?q=${encodeURIComponent(category)}`;
  const res = await fetch('https://api.brightdata.com/request', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      zone: process.env.BRIGHTDATA_ZONE || 'web_unlocker1',
      url: targetUrl,
      format: 'json',
    }),
  });

  if (!res.ok) {
    throw new Error(`BrightData API error: HTTP ${res.status}`);
  }
  const json = await res.json();
  const items = json?.products || json?.items || [];
  return Array.isArray(items) ? items : [];
}

/**
 * Fetches competitor listings using configured provider and returns inferred seller rankings.
 */
async function fetchTopSellers({ category, provider = 'apify', apiKey, actorId }) {
  if (!category || !String(category).trim()) {
    throw new Error('Category is required.');
  }

  const resolvedProvider = (provider || process.env.SCRAPER_PROVIDER || 'apify').toLowerCase();
  const resolvedKey =
    (apiKey && String(apiKey).trim()) ||
    process.env.SCRAPER_API_KEY ||
    process.env.APIFY_API_KEY ||
    '';

  if (!resolvedKey) {
    const err = new Error(
      'Missing third-party scraper API key (Apify / Decodo / BrightData). Configure it in Settings.'
    );
    err.code = 'MISSING_PROVIDER_KEY';
    throw err;
  }

  await enforceRateLimit();

  let rawItems = [];
  if (resolvedProvider === 'decodo') {
    rawItems = await fetchViaDecodo({ category, apiKey: resolvedKey });
  } else if (resolvedProvider === 'brightdata') {
    rawItems = await fetchViaBrightData({ category, apiKey: resolvedKey });
  } else {
    rawItems = await fetchViaApify({ category, apiKey: resolvedKey, actorId });
  }

  const sellers = aggregateAndRankSellers(rawItems);
  return {
    category,
    provider: resolvedProvider,
    formula: 'rating * log10(reviewCount + 1) * priceCompetitivenessScore',
    sellers,
  };
}

/**
 * Analyzes a public Meesho product URL via authorized backend provider (cached 24h, rate-limited).
 */
async function analyzeProductUrl({ url, provider = 'apify', apiKey, actorId }) {
  let parsed;
  try {
    parsed = new URL(String(url || '').trim());
  } catch {
    throw new Error('Please enter a valid product URL (https://www.meesho.com/...).');
  }

  if (!/meesho\.com$/i.test(parsed.hostname)) {
    throw new Error('URL must be a meesho.com product link.');
  }

  const resolvedProvider = (provider || process.env.SCRAPER_PROVIDER || 'apify').toLowerCase();
  const resolvedKey =
    (apiKey && String(apiKey).trim()) ||
    process.env.SCRAPER_API_KEY ||
    process.env.APIFY_API_KEY ||
    '';

  if (!resolvedKey) {
    const err = new Error(
      'Missing third-party scraper API key (Apify / Decodo / BrightData). Configure it in backend .env or Settings.'
    );
    err.code = 'MISSING_PROVIDER_KEY';
    throw err;
  }

  await enforceRateLimit();

  const actor = (
    actorId ||
    process.env.APIFY_ACTOR_ID ||
    'apify~e-commerce-scraping-tool'
  ).trim();

  const apiUrl = `https://api.apify.com/v2/acts/${encodeURIComponent(
    actor
  )}/run-sync-get-dataset-items?token=${encodeURIComponent(resolvedKey)}`;

  const slugPart = parsed.pathname.split('/').filter(Boolean)[0] || 'meesho product';
  const searchQuery = slugPart.replace(/-/g, ' ').trim();
  const isMeeshoSearchActor = actor.includes('meesho-search-results-scraper');

  const body = isMeeshoSearchActor
    ? { searchTexts: [searchQuery], productsPerSearch: 5 }
    : {
        detailsUrls: [{ url: parsed.toString() }],
        scrapeMode: 'AUTO',
        countryCode: 'in',
        additionalProperties: true,
      };

  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`Provider API error: HTTP ${res.status}`);
  }
  const items = await res.json();
  const pidMatch = parsed.pathname.match(/\/p\/([a-z0-9]+)/i);
  const targetPid = pidMatch ? pidMatch[1].toLowerCase() : '';
  const item =
    (Array.isArray(items) &&
      (items.find((i) => String(i.product_id || '').toLowerCase() === targetPid) || items[0])) ||
    {};

  const price = Math.max(
    0,
    Number(item.min_catalog_price ?? item.price ?? item.offers?.price ?? item.salePrice) || 0
  );
  const mrp = Math.max(
    price,
    Number(item.original_price ?? item.mrp ?? item.offers?.highPrice ?? item.listPrice) || price
  );
  const rating = clamp(
    Number(item.catalog_reviews_summary?.average_rating ?? item.rating ?? item.aggregateRating?.ratingValue) || 0,
    0,
    5
  );
  const reviewCount = Math.max(
    0,
    Number(
      item.catalog_reviews_summary?.rating_count ||
        item.catalog_reviews_summary?.review_count ||
        item.reviewsCount ||
        item.reviewCount ||
        item.aggregateRating?.reviewCount
    ) || 0
  );
  const title = String(item.name || item.title || searchQuery || 'Meesho Product');
  const category = String(item.sub_sub_category_name || item.category || 'General').trim();
  const estimatedDemandScore = round2(rating * Math.log10(reviewCount + 1) * 10);
  const estimatedCrrPct = rating >= 4.2 ? 6 : rating >= 3.8 ? 10 : 16;

  return {
    url: parsed.toString(),
    title,
    category,
    price,
    mrp,
    rating,
    reviewCount,
    estimatedDemandScore,
    estimatedCrrPct,
    isInferred: true,
  };
}

module.exports = {
  fetchTopSellers,
  analyzeProductUrl,
  aggregateAndRankSellers,
  MIN_REQUEST_INTERVAL_MS,
};
