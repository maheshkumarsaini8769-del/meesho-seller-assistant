/**
 * Deterministic Rule-Based Profit Engine (v2)
 *
 * IMPORTANT SAFETY RULE:
 * Money math is strictly rule-based and deterministic.
 * AI is NEVER used for shipping, tax, TDS/TCS, or profit calculations.
 *
 * Formula (Section 7):
 *   volumetricWeightKg = (L * W * H) / 5000
 *   commission         = sellingPrice * (commissionPct / 100)
 *   gstOnFees          = (commission + shipping) * (gstPct / 100)
 *   tds                = sellingPrice * (tdsPct / 100)
 *   tcs                = sellingPrice * (tcsPct / 100)
 *   rtoLoss            = (rtoPct / 100) * (shipping + reverseShipping + packagingCost)
 *   expectedCrrLoss    = (crrPct / 100) * (reverseShipping + packagingCost)
 *   expectedReturnLoss = rtoLoss + expectedCrrLoss
 *   totalDeductions    = productCost + packagingCost + shipping + commission + gstOnFees + tds + tcs + adSpend + expectedReturnLoss
 *   netProfit          = sellingPrice - totalDeductions
 *   marginPct          = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0
 *
 * Compliance Note: Meesho ToS compliance is the operator's responsibility.
 */

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

function toNonNegativeNumber(value, fallback = 0) {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`Invalid numeric value: ${value}`);
  }
  return num;
}

function calculateProfit(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('Request body must be a JSON object.');
  }

  const sellingPrice = toNonNegativeNumber(input.sellingPrice, 0);
  const mrp = toNonNegativeNumber(input.mrp, sellingPrice);
  const shipping = toNonNegativeNumber(input.shipping, 0);
  const reverseShipping = toNonNegativeNumber(input.reverseShipping, shipping);
  const productCost = toNonNegativeNumber(input.productCost, 0);
  const packagingCost = toNonNegativeNumber(input.packagingCost, 0);
  const commissionPct = toNonNegativeNumber(input.commissionPct, 0);
  const gstPct = toNonNegativeNumber(input.gstPct, 18);
  const tdsPct = toNonNegativeNumber(input.tdsPct, 0);
  const tcsPct = toNonNegativeNumber(input.tcsPct, 0);
  const adSpend = toNonNegativeNumber(input.adSpend, 0);
  const rtoPct = toNonNegativeNumber(input.rtoPct, 15);
  const crrPct = toNonNegativeNumber(input.crrPct, 0);

  const lengthCm = toNonNegativeNumber(input.lengthCm, 0);
  const widthCm = toNonNegativeNumber(input.widthCm, 0);
  const heightCm = toNonNegativeNumber(input.heightCm, 0);
  const volumetricWeightKg = round2((lengthCm * widthCm * heightCm) / 5000);

  const commission = round2(sellingPrice * (commissionPct / 100));
  const gstOnFees = round2((commission + shipping) * (gstPct / 100));
  const tds = round2(sellingPrice * (tdsPct / 100));
  const tcs = round2(sellingPrice * (tcsPct / 100));

  const rtoRisk = round2((rtoPct / 100) * (shipping + reverseShipping + packagingCost));
  const crrLoss = round2((crrPct / 100) * (reverseShipping + packagingCost));
  const expectedReturnLoss = round2(rtoRisk + crrLoss);

  const totalDeductions = round2(
    productCost +
      packagingCost +
      shipping +
      commission +
      gstOnFees +
      tds +
      tcs +
      adSpend +
      expectedReturnLoss
  );

  const profit = round2(sellingPrice - totalDeductions);
  const marginPct = sellingPrice > 0 ? round2((profit / sellingPrice) * 100) : 0;
  const expectedSettlement = round2(
    Math.max(0, sellingPrice - shipping - commission - gstOnFees - tds - tcs)
  );

  const hasSellingPrice = sellingPrice > 0;
  const hasProductCost =
    input.productCost !== undefined && input.productCost !== null && input.productCost !== '';
  const isProfitCalculable = hasSellingPrice && hasProductCost;

  return {
    sellingPrice: round2(sellingPrice),
    mrp: round2(mrp),
    shipping: round2(shipping),
    reverseShipping: round2(reverseShipping),
    productCost: round2(productCost),
    packagingCost: round2(packagingCost),
    commissionPct: round2(commissionPct),
    gstPct: round2(gstPct),
    tdsPct: round2(tdsPct),
    tcsPct: round2(tcsPct),
    adSpend: round2(adSpend),
    rtoPct: round2(rtoPct),
    crrPct: round2(crrPct),
    volumetricWeightKg,
    volumetricWeightGrams: round2(volumetricWeightKg * 1000),
    commission,
    gstOnFees,
    tds,
    tcs,
    rtoRisk,
    crrLoss,
    expectedReturnLoss,
    expectedSettlement,
    totalDeductions,
    profit,
    marginPct,
    hasSellingPrice,
    hasProductCost,
    isProfitCalculable,
    source: 'rule-engine',
  };
}

module.exports = {
  calculateProfit,
};
