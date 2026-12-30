const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const { fetchTopSellers } = require('./scraperService');

const CROP_PRESETS = {
  meesho: { leftPct: 0.02, rightPct: 0.98, bottomPct: 0.50, topPct: 0.99 },
  flipkart: { leftPct: 0.12, rightPct: 0.88, bottomPct: 0.52, topPct: 0.98 },
  amazon: { leftPct: 0.03, rightPct: 0.97, bottomPct: 0.48, topPct: 0.98 },
};

/**
 * Generates a realistic 2-page A4 Meesho-style Shipping Label + Tax Invoice PDF for testing.
 */
async function generateSampleLabelPdf() {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  const samples = [
    { subOrder: 'MSH-9041201', sku: 'NL-STAR-01', qty: '1', buyer: 'Riya Sharma, Pune MH - 411001', courier: 'Delhivery Surface', cod: 'COD Rs. 399' },
    { subOrder: 'MSH-9041202', sku: 'KURTI-RED-M', qty: '2', buyer: 'Ankit Verma, Jaipur RJ - 302001', courier: 'Shadowfax', cod: 'PREPAID' },
  ];

  for (const item of samples) {
    const page = doc.addPage([595, 842]); // A4
    // Top half: Shipping Label
    page.drawRectangle({ x: 24, y: 440, width: 547, height: 378, borderWidth: 1.5, borderColor: rgb(0.1, 0.1, 0.1) });
    page.drawText('MEESHO SHIPPING LABEL', { x: 40, y: 788, size: 15, font: fontBold, color: rgb(0.05, 0.05, 0.05) });
    page.drawText(`Courier: ${item.courier}   |   ${item.cod}`, { x: 40, y: 760, size: 11, font: fontBold });
    page.drawText(`Customer: ${item.buyer}`, { x: 40, y: 730, size: 11, font: fontReg });
    page.drawText(`Sub Order: ${item.subOrder}`, { x: 40, y: 695, size: 12, font: fontBold });
    page.drawText(`SKU: ${item.sku}   |   Qty: ${item.qty}`, { x: 40, y: 670, size: 11, font: fontReg });
    page.drawRectangle({ x: 40, y: 540, width: 220, height: 48, color: rgb(0.15, 0.15, 0.15) });
    page.drawText('AWB BARCODE', { x: 85, y: 558, size: 12, font: fontBold, color: rgb(1, 1, 1) });

    // Bottom half: Tax Invoice (gets cropped out!)
    page.drawRectangle({ x: 24, y: 36, width: 547, height: 380, borderWidth: 1, borderColor: rgb(0.7, 0.7, 0.7) });
    page.drawText('TAX INVOICE (CUT BELOW LINE)', { x: 40, y: 390, size: 12, font: fontBold, color: rgb(0.4, 0.4, 0.4) });
    page.drawText(`Order ID: ${item.subOrder} | HSN: 9405 | GST 18%`, { x: 40, y: 360, size: 10, font: fontReg });
  }

  return Buffer.from(await doc.save());
}

/**
 * Crops shipping labels from A4 Meesho/Flipkart/Amazon PDFs into Thermal (4x6) or A4 4-up print layout.
 */
async function cropShippingLabelPdf(pdfBuffer, { marketplace = 'meesho', layout = 'thermal' } = {}) {
  if (!pdfBuffer || pdfBuffer.length === 0) {
    throw new Error('Uploaded PDF file is empty.');
  }

  const preset = CROP_PRESETS[String(marketplace || 'meesho').toLowerCase()] || CROP_PRESETS.meesho;
  const normalizedLayout = String(layout || 'thermal').toLowerCase() === 'a4_4up' ? 'a4_4up' : 'thermal';

  const srcDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
  const srcPages = srcDoc.getPages();
  if (srcPages.length === 0) {
    throw new Error('Uploaded PDF contains 0 pages.');
  }

  const outDoc = await PDFDocument.create();

  if (normalizedLayout === 'thermal') {
    const targetW = 288; // 4 inches
    const targetH = 432; // 6 inches
    const margin = 10;

    for (const srcPage of srcPages) {
      const { width, height } = srcPage.getSize();
      const cropBox = {
        left: width * preset.leftPct,
        right: width * preset.rightPct,
        bottom: height * preset.bottomPct,
        top: height * preset.topPct,
      };
      const embedded = await outDoc.embedPage(srcPage, cropBox);
      const cropW = cropBox.right - cropBox.left;
      const cropH = cropBox.top - cropBox.bottom;
      const scale = Math.min((targetW - margin * 2) / cropW, (targetH - margin * 2) / cropH);
      const drawW = cropW * scale;
      const drawH = cropH * scale;

      const page = outDoc.addPage([targetW, targetH]);
      page.drawPage(embedded, {
        x: (targetW - drawW) / 2,
        y: (targetH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  } else {
    // A4 4-up (2x2 grid)
    const a4W = 595;
    const a4H = 842;
    const cellW = a4W / 2;
    const cellH = a4H / 2;
    const pad = 12;

    let currentPage = null;
    for (let i = 0; i < srcPages.length; i += 1) {
      const slot = i % 4;
      if (slot === 0) {
        currentPage = outDoc.addPage([a4W, a4H]);
      }
      const srcPage = srcPages[i];
      const { width, height } = srcPage.getSize();
      const cropBox = {
        left: width * preset.leftPct,
        right: width * preset.rightPct,
        bottom: height * preset.bottomPct,
        top: height * preset.topPct,
      };
      const embedded = await outDoc.embedPage(srcPage, cropBox);
      const cropW = cropBox.right - cropBox.left;
      const cropH = cropBox.top - cropBox.bottom;
      const scale = Math.min((cellW - pad * 2) / cropW, (cellH - pad * 2) / cropH);
      const drawW = cropW * scale;
      const drawH = cropH * scale;

      const col = slot % 2;
      const rowFromTop = Math.floor(slot / 2); // 0 = top half, 1 = bottom half
      const originX = col * cellW + (cellW - drawW) / 2;
      const originY = (rowFromTop === 0 ? cellH : 0) + (cellH - drawH) / 2;

      currentPage.drawPage(embedded, {
        x: originX,
        y: originY,
        width: drawW,
        height: drawH,
      });
    }
  }

  const outBytes = await outDoc.save();
  return {
    buffer: Buffer.from(outBytes),
    pageCount: srcPages.length,
    outputPages: outDoc.getPageCount(),
    marketplace: String(marketplace || 'meesho').toLowerCase(),
    layout: normalizedLayout,
  };
}

/**
 * Deterministic rule-based Fake / High-RTO / Suspicious Order Scanner.
 */
function scanSuspiciousOrders(orders) {
  if (!Array.isArray(orders) || orders.length === 0) {
    return {
      summary: {
        totalScanned: 0,
        highRiskCount: 0,
        mediumRiskCount: 0,
        lowRiskCount: 0,
        estimatedRtoExposure: 0,
      },
      flaggedOrders: [],
    };
  }

  const stateStats = new Map();
  const burstMap = new Map();

  for (const o of orders) {
    const st = String(o.state || 'Unknown').trim();
    const cur = stateStats.get(st) || { total: 0, rto: 0 };
    cur.total += 1;
    if (String(o.status || '').toUpperCase() === 'RTO') cur.rto += 1;
    stateStats.set(st, cur);

    const burstKey = `${o.order_date || o.orderDate || ''}::${st.toLowerCase()}::${String(o.sku || '').toLowerCase()}`;
    burstMap.set(burstKey, (burstMap.get(burstKey) || 0) + 1);
  }

  const flaggedOrders = [];
  let highRiskCount = 0;
  let mediumRiskCount = 0;
  let lowRiskCount = 0;
  let estimatedRtoExposure = 0;

  for (const o of orders) {
    const reasons = [];
    let score = 0;

    const status = String(o.status || '').toUpperCase();
    const qty = Number(o.quantity) || 1;
    const price = Number(o.selling_price ?? o.sellingPrice) || 0;
    const state = String(o.state || 'Unknown').trim();
    const courier = String(o.courier || 'Unknown').trim();
    const burstKey = `${o.order_date || o.orderDate || ''}::${state.toLowerCase()}::${String(o.sku || '').toLowerCase()}`;
    const burstCount = burstMap.get(burstKey) || 1;
    const stStat = stateStats.get(state) || { total: 1, rto: 0 };
    const stateRtoPct = stStat.total > 0 ? (stStat.rto / stStat.total) * 100 : 0;

    if (status === 'RTO') {
      score += 45;
      reasons.push('Marked RTO in report');
    } else if (status === 'CANCELLED') {
      score += 25;
      reasons.push('Cancelled order');
    }
    if (qty >= 3) {
      score += 30;
      reasons.push(`Bulk qty (${qty} units) — verify before dispatch`);
    }
    if (burstCount >= 2) {
      score += 25;
      reasons.push(`Same-day state+SKU burst (${burstCount} orders)`);
    }
    if (stateRtoPct >= 25 && stStat.total >= 2) {
      score += 20;
      reasons.push(`High RTO state (${state}: ${Math.round(stateRtoPct)}%)`);
    }
    if (state === 'Unknown' || courier === 'Unknown') {
      score += 10;
      reasons.push('Missing state or courier info');
    }
    if (price * qty >= 1500) {
      score += 15;
      reasons.push(`High order value (₹${Math.round(price * qty)})`);
    }

    const riskLevel = score >= 50 ? 'HIGH' : score >= 25 ? 'MEDIUM' : 'LOW';
    if (riskLevel === 'HIGH') highRiskCount += 1;
    else if (riskLevel === 'MEDIUM') mediumRiskCount += 1;
    else lowRiskCount += 1;

    if (riskLevel !== 'LOW') {
      const exposure = Number(o.shipping || 65) + Number(o.reverse_shipping || 65);
      estimatedRtoExposure += exposure;
      flaggedOrders.push({
        subOrderNo: o.sub_order_no || o.subOrderNo || 'N/A',
        orderDate: o.order_date || o.orderDate || 'N/A',
        sku: o.sku || 'N/A',
        productName: o.product_name || o.productName || '',
        quantity: qty,
        orderValue: Math.round(price * qty),
        state,
        courier,
        status,
        riskScore: Math.min(100, score),
        riskLevel,
        reasons,
      });
    }
  }

  flaggedOrders.sort((a, b) => b.riskScore - a.riskScore);

  return {
    summary: {
      totalScanned: orders.length,
      highRiskCount,
      mediumRiskCount,
      lowRiskCount,
      estimatedRtoExposure: Math.round(estimatedRtoExposure),
    },
    flaggedOrders,
  };
}

/**
 * Finds a seller's product rank/position in Meesho catalog search results.
 */
async function findProductRankInCatalog({ keyword, productId = '', sellerName = '', category = '' } = {}) {
  const query = String(keyword || category || '').trim();
  if (!query) {
    throw new Error('Search keyword or category is required.');
  }

  const res = await fetchTopSellers({ category: query });
  const items = Array.isArray(res?.sellers) ? res.sellers : Array.isArray(res?.items) ? res.items : [];

  const targetId = String(productId || '').trim().toLowerCase();
  const targetSeller = String(sellerName || '').trim().toLowerCase();
  const keywords = query.toLowerCase().split(/\s+/).filter(Boolean);

  let matchedIndex = -1;
  if (targetId || targetSeller) {
    matchedIndex = items.findIndex((item) => {
      const idMatch =
        targetId &&
        (String(item.productId || '').toLowerCase().includes(targetId) ||
          String(item.productUrl || '').toLowerCase().includes(targetId));
      const sellerMatch =
        targetSeller && String(item.sellerName || '').toLowerCase().includes(targetSeller);
      return idMatch || sellerMatch;
    });
  }

  const matchedProduct = matchedIndex >= 0 ? items[matchedIndex] : null;
  const prices = items.map((i) => Number(i.price) || 0).filter((p) => p > 0);
  const avgPrice = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;
  const minPrice = prices.length ? Math.min(...prices) : 0;

  return {
    keyword: query,
    provider: res?.provider || 'catalog',
    totalScanned: items.length,
    found: matchedIndex >= 0,
    rank: matchedIndex >= 0 ? matchedIndex + 1 : null,
    pageEstimate: matchedIndex >= 0 ? Math.floor(matchedIndex / 20) + 1 : null,
    matchedProduct,
    marketBenchmark: {
      avgPrice,
      minPrice,
      sampleSize: prices.length,
    },
    topListings: items.slice(0, 12).map((item, idx) => ({
      rank: idx + 1,
      productId: item.productId || null,
      title: item.title || '',
      sellerName: item.sellerName || 'N/A',
      price: item.price ?? null,
      rating: item.rating ?? null,
      ratingCount: item.ratingCount ?? null,
      productUrl: item.productUrl || null,
    })),
    seoTips: [
      `Include "${keywords.slice(0, 3).join(' ')}" in the first 40 characters of your Meesho Product Name.`,
      avgPrice > 0 ? `Category average price in top ${prices.length} results is ₹${avgPrice} (lowest ₹${minPrice}).` : null,
      matchedIndex === -1 && (targetId || targetSeller)
        ? `Not found in top ${items.length} results for "${query}". Try adding fabric/material, color, and pack count keywords.`
        : null,
    ].filter(Boolean),
  };
}

module.exports = {
  generateSampleLabelPdf,
  cropShippingLabelPdf,
  scanSuspiciousOrders,
  findProductRankInCatalog,
};
