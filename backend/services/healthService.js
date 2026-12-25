/**
 * Deterministic Account Health & Title/Visibility Audit Service
 *
 * Weighted Health Score (0–100):
 * - Rating (25 pts)
 * - CRR % (20 pts)
 * - RTO % (20 pts)
 * - Cancellation % (10 pts)
 * - Dispatch SLA (10 pts)
 * - Listing Title & Image Audit (15 pts)
 */

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function auditTitleAndKeywords({ title = '', keywords = '', category = '' }) {
  const cleanTitle = String(title || '').trim();
  const kwList = Array.isArray(keywords)
    ? keywords
    : String(keywords || '')
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

  const issues = [];
  if (cleanTitle.length < 25) {
    issues.push('Title is too short (<25 chars). Add fabric, color, and use-case keywords.');
  } else if (cleanTitle.length > 60) {
    issues.push('Title exceeds 60 chars and may truncate on mobile search.');
  }
  if (cleanTitle && cleanTitle === cleanTitle.toUpperCase()) {
    issues.push('Avoid ALL CAPS in product titles.');
  }
  if (kwList.length < 4) {
    issues.push('Add at least 4–6 relevant search keywords.');
  }

  // Suggest common high-intent category keywords missing from title
  const categoryHints = {
    'women kurtis': ['cotton', 'printed', 'straight', 'daily wear', 'women'],
    sarees: ['silk', 'festive', 'party wear', 'blouse piece', 'saree'],
    'men t-shirts': ['cotton', 'round neck', 'half sleeve', 'casual', 'men'],
    'analog watches': ['water resistant', 'leather', 'strap', 'casual', 'watch'],
  };
  const hints = categoryHints[String(category || '').trim().toLowerCase()] || [
    'best quality',
    'daily use',
    'trendy',
  ];
  const lowerTitle = cleanTitle.toLowerCase();
  const missingKeywords = hints.filter((h) => !lowerTitle.includes(h));

  const seoScore = clamp(
    15 - issues.length * 4 - (missingKeywords.length > 3 ? 3 : 0),
    0,
    15
  );

  return {
    titleLength: cleanTitle.length,
    keywordCount: kwList.length,
    issues,
    missingKeywords,
    seoScore,
  };
}

function evaluateAccountHealth(input = {}) {
  const rating = clamp(Number(input.rating ?? 4.1), 0, 5);
  const crrPct = clamp(Number(input.crrPct ?? 8), 0, 100);
  const rtoPct = clamp(Number(input.rtoPct ?? 12), 0, 100);
  const cancellationPct = clamp(Number(input.cancellationPct ?? 2), 0, 100);
  const dispatchHours = Math.max(0, Number(input.dispatchHours ?? 36));
  const priceDiffPct = Number(input.priceDiffPct ?? 0); // +10 means 10% pricier than market

  const titleAudit = auditTitleAndKeywords({
    title: input.title,
    keywords: input.keywords,
    category: input.category,
  });

  const ratingScore = clamp(((rating - 2.5) / 2.0) * 25, 0, 25);
  const crrScore = clamp(((25 - crrPct) / 20) * 20, 0, 20);
  const rtoScore = clamp(((30 - rtoPct) / 20) * 20, 0, 20);
  const cancelScore = clamp(((10 - cancellationPct) / 8) * 10, 0, 10);
  const slaScore = dispatchHours <= 48 ? 10 : dispatchHours <= 72 ? 6 : 2;

  const totalScore = Math.round(
    ratingScore + crrScore + rtoScore + cancelScore + slaScore + titleAudit.seoScore
  );

  const checklist = [];
  if (rating < 4.0) {
    checklist.push({
      priority: 'High',
      area: 'Product Rating',
      action: `Current rating ${rating}★ is below 4.0★. Audit negative reviews for sizing or fabric complaints.`,
      impact: '+15–25% conversion',
    });
  }
  if (crrPct > 12) {
    checklist.push({
      priority: 'High',
      area: 'Customer Returns (CRR)',
      action: `CRR is ${crrPct}%. Add exact size chart & real product photos to cut sizing/expectation returns.`,
      impact: 'Saves ₹30–₹80/order',
    });
  }
  if (rtoPct > 18) {
    checklist.push({
      priority: 'High',
      area: 'RTO Rate',
      action: `RTO is ${rtoPct}%. Check Courier & State tab for high-RTO regions/couriers.`,
      impact: 'Reduces reverse shipping loss',
    });
  }
  if (titleAudit.issues.length > 0 || titleAudit.missingKeywords.length > 0) {
    checklist.push({
      priority: 'Medium',
      area: 'Title & Visibility SEO',
      action:
        titleAudit.issues[0] ||
        `Add missing search terms: ${titleAudit.missingKeywords.slice(0, 3).join(', ')}`,
      impact: '+10–20% search impressions',
    });
  }
  if (priceDiffPct > 8) {
    checklist.push({
      priority: 'Medium',
      area: 'Pricing Competitiveness',
      action: `Your price is ~${priceDiffPct}% above category median. Test bundle/image optimization to justify or trim ₹15–₹30.`,
      impact: 'Improves Buy-Box/CTR',
    });
  }
  if (dispatchHours > 48) {
    checklist.push({
      priority: 'Low',
      area: 'Dispatch SLA',
      action: `Dispatch time (${dispatchHours}h) exceeds 48h. Faster handover improves Meesho catalog ranking.`,
      impact: 'Better SLA score',
    });
  }

  const grade =
    totalScore >= 80
      ? 'Excellent'
      : totalScore >= 65
      ? 'Good'
      : totalScore >= 45
      ? 'Needs Attention'
      : 'At Risk';

  return {
    healthScore: totalScore,
    grade,
    titleAudit,
    checklist,
  };
}

module.exports = {
  evaluateAccountHealth,
  auditTitleAndKeywords,
};
