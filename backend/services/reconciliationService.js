const { parse } = require('csv-parse/sync');
const ExcelJS = require('exceljs');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function normalizeKey(str) {
  return String(str || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function toNum(val, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  const cleaned = String(val)
    .replace(/[₹$,\s]/g, '')
    .replace(/[^\d.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return fallback;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : fallback;
}

function hasValue(val) {
  if (val === null || val === undefined) return false;
  return String(val).trim() !== '';
}

function extractCellValue(cell) {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'object') {
    if (cell instanceof Date) return cell.toISOString().slice(0, 10);
    if ('result' in cell) return extractCellValue(cell.result);
    if ('richText' in cell && Array.isArray(cell.richText)) {
      return cell.richText.map((r) => r.text || '').join('');
    }
    if ('text' in cell) return String(cell.text || '');
  }
  return cell;
}

function getField(row, candidates, fallback = '') {
  for (const key of candidates) {
    if (Object.prototype.hasOwnProperty.call(row, key) && hasValue(row[key])) {
      return row[key];
    }
  }
  // Substring fallback for slightly varying Meesho column headers
  const rowKeys = Object.keys(row);
  for (const cand of candidates) {
    const matched = rowKeys.find((rk) => rk.includes(cand));
    if (matched && hasValue(row[matched])) return row[matched];
  }
  return fallback;
}

function normalizeStatus(raw) {
  const s = String(raw || '').toUpperCase().trim();
  if (!s) return 'UNKNOWN';
  if (s.includes('RTO') || s.includes('RETURN_TO_ORIGIN') || s.includes('RETURN TO ORIGIN') || s.includes('UNDELIVERED')) {
    return 'RTO';
  }
  if (
    s.includes('CUSTOMER_RETURN') ||
    s.includes('CUSTOMER RETURN') ||
    s.includes('RETURNED') ||
    s.includes('RETURN') ||
    s.includes('EXCHANGE')
  ) {
    return 'CUSTOMER_RETURN';
  }
  if (s.includes('CANCEL')) return 'CANCELLED';
  if (s.includes('SHIPPED') || s.includes('IN_TRANSIT') || s.includes('READY_TO_SHIP') || s.includes('DISPATCH')) {
    return 'IN_TRANSIT';
  }
  if (s.includes('DELIVER') || s.includes('COMPLETED') || s.includes('PAID') || s.includes('SETTLED')) {
    return 'DELIVERED';
  }
  return 'DELIVERED';
}

function normalizeDate(raw) {
  if (!raw) return '';
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const dmy = str.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return str.slice(0, 16);
}

/**
 * Parses a CSV or XLSX buffer into an array of normalized-key objects.
 */
async function parseSpreadsheetBuffer(buffer, filename = '') {
  if (!buffer || buffer.length === 0) return [];
  const lower = String(filename || '').toLowerCase();
  const isZipXlsx = buffer[0] === 0x50 && buffer[1] === 0x4b;

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || isZipXlsx) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    // Pick the sheet with the most data (skip instructions/summary sheets if a better one exists)
    let bestSheet = wb.worksheets[0];
    if (!bestSheet) return [];
    let bestScore = -1;
    for (const ws of wb.worksheets) {
      const nameLower = String(ws.name || '').toLowerCase();
      let score = ws.rowCount || 0;
      if (nameLower.includes('order') || nameLower.includes('payment') || nameLower.includes('sku')) {
        score += 500;
      }
      if (nameLower.includes('summary') || nameLower.includes('disclaimer') || nameLower.includes('instruction')) {
        score -= 400;
      }
      if (score > bestScore) {
        bestScore = score;
        bestSheet = ws;
      }
    }

    // Auto-detect header row in first 15 rows
    let headerRowIdx = 1;
    let maxHeaderMatches = 0;
    const headerKeywords = ['sub_order', 'order_no', 'order_id', 'sku', 'settlement', 'payment', 'cost', 'status', 'quantity', 'qty', 'date', 'price'];
    const scanLimit = Math.min(15, bestSheet.rowCount);
    for (let r = 1; r <= scanLimit; r++) {
      const row = bestSheet.getRow(r);
      let hits = 0;
      row.eachCell({ includeEmpty: false }, (cell) => {
        const nk = normalizeKey(extractCellValue(cell.value));
        if (nk && headerKeywords.some((kw) => nk.includes(kw))) hits += 1;
      });
      if (hits > maxHeaderMatches) {
        maxHeaderMatches = hits;
        headerRowIdx = r;
      }
    }

    const headerRow = bestSheet.getRow(headerRowIdx);
    const headers = {};
    headerRow.eachCell({ includeEmpty: true }, (cell, colIdx) => {
      const raw = extractCellValue(cell.value);
      const nk = normalizeKey(raw);
      if (nk) headers[colIdx] = nk;
    });

    const rows = [];
    for (let r = headerRowIdx + 1; r <= bestSheet.rowCount; r++) {
      const row = bestSheet.getRow(r);
      const obj = {};
      let hasAny = false;
      for (const [colIdx, key] of Object.entries(headers)) {
        const val = extractCellValue(row.getCell(Number(colIdx)).value);
        if (hasValue(val)) hasAny = true;
        obj[key] = val;
      }
      if (hasAny) rows.push(obj);
    }
    return rows;
  }

  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  if (!text.trim()) return [];
  const rawRecords = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
    relax_quotes: true,
  });

  return rawRecords.map((rec) => {
    const out = {};
    for (const [k, v] of Object.entries(rec)) {
      const nk = normalizeKey(k);
      if (nk) out[nk] = v;
    }
    return out;
  });
}

function buildSkuMap(skuRows) {
  const map = new Map();
  for (const row of skuRows || []) {
    const sku = String(
      getField(row, ['sku', 'seller_sku', 'sku_id', 'product_sku', 'item_sku'])
    )
      .trim()
      .toUpperCase();
    if (!sku) continue;
    const costRaw = getField(row, [
      'product_cost',
      'cost_price',
      'purchase_price',
      'sku_cost',
      'landing_cost',
      'buying_price',
      'cost',
      'cp',
    ]);
    const pkgRaw = getField(row, ['packaging_cost', 'packing_cost', 'pkg_cost', 'packaging']);
    const nameRaw = getField(row, ['product_name', 'title', 'item_name', 'description', 'name']);
    const gstRaw = getField(row, ['gst_pct', 'gst', 'tax_rate']);
    map.set(sku, {
      sku,
      productCost: costRaw !== '' ? toNum(costRaw, null) : null,
      packagingCost: pkgRaw !== '' ? toNum(pkgRaw, null) : null,
      productName: String(nameRaw || '').trim(),
      gstPct: gstRaw !== '' ? toNum(gstRaw, null) : null,
    });
  }
  return map;
}

function aggregatePayments(paymentRows, bucketLabel) {
  const map = new Map();
  for (const row of paymentRows || []) {
    const subOrderNo = String(
      getField(row, ['sub_order_no', 'sub_order_id', 'suborder_no', 'suborder_id', 'order_no', 'order_id'])
    )
      .trim()
      .toUpperCase();
    if (!subOrderNo) continue;

    const settledRaw = getField(row, [
      'final_settlement_amount',
      'bank_settlement_value',
      'settlement_amount',
      'bank_credit',
      'net_settlement',
      'total_settlement',
      'payout_amount',
      'amount_credited',
      'neft_amount',
      'paid_amount',
    ]);
    const settled = toNum(settledRaw, 0);

    const shipping = Math.abs(
      toNum(getField(row, ['forward_shipping_charge', 'shipping_charge', 'total_shipping_charge', 'shipping_fee', 'shipping']), 0)
    );
    const reverseShipping = Math.abs(
      toNum(getField(row, ['reverse_shipping_charge', 'return_shipping_charge', 'return_charge', 'reverse_shipping']), 0)
    );
    const commission = Math.abs(
      toNum(getField(row, ['commission', 'meesho_commission', 'marketplace_commission', 'commission_fee']), 0)
    );
    const gst = Math.abs(toNum(getField(row, ['gst_on_commission', 'gst_on_shipping', 'gst_deducted', 'total_gst', 'gst']), 0));
    const tcs = Math.abs(toNum(getField(row, ['tcs', 'tcs_amount']), 0));
    const tds = Math.abs(toNum(getField(row, ['tds', 'tds_amount']), 0));
    const claim = toNum(getField(row, ['claim_amount', 'compensation', 'claim', 'recovery']), 0);
    const penalty = Math.abs(toNum(getField(row, ['penalty', 'wrong_defective_penalty', 'late_dispatch_penalty']), 0));
    const ads = Math.abs(toNum(getField(row, ['ad_cost', 'ads_cost', 'ads_deduction', 'ad_spend', 'ads']), 0));
    const paymentDate = normalizeDate(
      getField(row, ['payment_date', 'settlement_date', 'neft_date', 'credit_date', 'date'])
    );
    const liveStatus = normalizeStatus(
      getField(row, ['live_order_status', 'order_status', 'reason_for_credit_entry', 'status'])
    );
    const sku = String(getField(row, ['sku', 'seller_sku', 'sku_id'])).trim().toUpperCase();
    const saleAmount = toNum(
      getField(row, ['total_sale_amount_incl_shipping_gst', 'total_sale_amount', 'sale_amount', 'supplier_listed_price']),
      0
    );

    if (!map.has(subOrderNo)) {
      map.set(subOrderNo, {
        subOrderNo,
        sku,
        totalPaid: 0,
        currentMonthPaid: 0,
        nextMonthPaid: 0,
        shippingDeduction: 0,
        reverseShippingDeduction: 0,
        commissionDeduction: 0,
        taxDeduction: 0,
        claimCredit: 0,
        penaltyDeduction: 0,
        adDeduction: 0,
        saleAmount: 0,
        entryCount: 0,
        paymentDates: [],
        statuses: [],
        sources: new Set(),
      });
    }

    const acc = map.get(subOrderNo);
    acc.totalPaid = round2(acc.totalPaid + settled);
    if (bucketLabel === 'current') {
      acc.currentMonthPaid = round2(acc.currentMonthPaid + settled);
      acc.sources.add('Current Month');
    } else {
      acc.nextMonthPaid = round2(acc.nextMonthPaid + settled);
      acc.sources.add('Next Month');
    }
    acc.shippingDeduction = round2(acc.shippingDeduction + shipping);
    acc.reverseShippingDeduction = round2(acc.reverseShippingDeduction + reverseShipping);
    acc.commissionDeduction = round2(acc.commissionDeduction + commission);
    acc.taxDeduction = round2(acc.taxDeduction + gst + tcs + tds);
    acc.claimCredit = round2(acc.claimCredit + claim);
    acc.penaltyDeduction = round2(acc.penaltyDeduction + penalty);
    acc.adDeduction = round2(acc.adDeduction + ads);
    if (saleAmount > 0 && acc.saleAmount === 0) acc.saleAmount = saleAmount;
    acc.entryCount += 1;
    if (paymentDate && !acc.paymentDates.includes(paymentDate)) acc.paymentDates.push(paymentDate);
    if (liveStatus && liveStatus !== 'UNKNOWN') acc.statuses.push(liveStatus);
    if (!acc.sku && sku) acc.sku = sku;
  }
  return map;
}

function mergePaymentMaps(currentMap, nextMap) {
  const merged = new Map();
  for (const [key, val] of currentMap.entries()) {
    merged.set(key, {
      ...val,
      paymentDates: [...val.paymentDates],
      statuses: [...val.statuses],
      sources: new Set(val.sources),
    });
  }
  for (const [key, val] of nextMap.entries()) {
    if (!merged.has(key)) {
      merged.set(key, {
        ...val,
        paymentDates: [...val.paymentDates],
        statuses: [...val.statuses],
        sources: new Set(val.sources),
      });
    } else {
      const acc = merged.get(key);
      acc.totalPaid = round2(acc.totalPaid + val.totalPaid);
      acc.nextMonthPaid = round2(acc.nextMonthPaid + val.nextMonthPaid);
      acc.shippingDeduction = round2(acc.shippingDeduction + val.shippingDeduction);
      acc.reverseShippingDeduction = round2(acc.reverseShippingDeduction + val.reverseShippingDeduction);
      acc.commissionDeduction = round2(acc.commissionDeduction + val.commissionDeduction);
      acc.taxDeduction = round2(acc.taxDeduction + val.taxDeduction);
      acc.claimCredit = round2(acc.claimCredit + val.claimCredit);
      acc.penaltyDeduction = round2(acc.penaltyDeduction + val.penaltyDeduction);
      acc.adDeduction = round2(acc.adDeduction + val.adDeduction);
      if (acc.saleAmount === 0 && val.saleAmount > 0) acc.saleAmount = val.saleAmount;
      acc.entryCount += val.entryCount;
      for (const d of val.paymentDates) {
        if (!acc.paymentDates.includes(d)) acc.paymentDates.push(d);
      }
      acc.statuses.push(...val.statuses);
      for (const s of val.sources) acc.sources.add(s);
      if (!acc.sku && val.sku) acc.sku = val.sku;
    }
  }
  return merged;
}

/**
 * Core 4-file Payment Reconciliation engine.
 */
function reconcileDatasets({
  ordersRows = [],
  skuListRows = [],
  currentPaymentRows = [],
  nextPaymentRows = [],
  defaults = {},
}) {
  const defaultProductCost = Math.max(0, toNum(defaults.defaultProductCost, 0));
  const defaultPackagingCost = Math.max(0, toNum(defaults.defaultPackagingCost, 15));
  const estimatedFeeRatePct = Math.max(0, Math.min(80, toNum(defaults.estimatedFeeRatePct, 16)));

  const skuMap = buildSkuMap(skuListRows);
  const currentPayMap = aggregatePayments(currentPaymentRows, 'current');
  const nextPayMap = aggregatePayments(nextPaymentRows, 'next');
  const allPayMap = mergePaymentMaps(currentPayMap, nextPayMap);

  const matchedOrderIds = new Set();
  const orderLedger = [];
  const skuAgg = new Map();
  const courierAgg = new Map();
  const stateAgg = new Map();
  const missingSkus = new Set();

  // Deduplicate order rows by Sub Order No (keep latest/most informative row)
  const uniqueOrdersMap = new Map();
  for (const row of ordersRows) {
    const subOrderNo = String(
      getField(row, ['sub_order_no', 'sub_order_id', 'suborder_no', 'suborder_id', 'order_no', 'order_id'])
    )
      .trim()
      .toUpperCase();
    if (!subOrderNo) continue;
    uniqueOrdersMap.set(subOrderNo, row);
  }

  let totalGrossSales = 0;
  let totalUnits = 0;
  let totalReceivedOrders = 0;
  let currentMonthReceived = 0;
  let nextMonthReceived = 0;
  let pendingAmountEst = 0;
  let totalProductCost = 0;
  let totalPackagingCost = 0;
  let totalShippingDeducted = 0;
  let totalReverseShippingDeducted = 0;
  let totalCommissionDeducted = 0;
  let totalTaxDeducted = 0;
  let totalClaimsReceived = 0;
  let totalPenaltiesDeducted = 0;
  let totalAdsDeducted = 0;
  let totalNetProfit = 0;

  let settledCount = 0;
  let settledCurrentCount = 0;
  let settledNextCount = 0;
  let settledBothCount = 0;
  let pendingCount = 0;
  let rtoCount = 0;
  let customerReturnCount = 0;
  let cancelledCount = 0;
  let deliveredCount = 0;
  let inTransitCount = 0;
  let lossMakingCount = 0;

  for (const [subOrderNo, row] of uniqueOrdersMap.entries()) {
    matchedOrderIds.add(subOrderNo);
    const sku = String(getField(row, ['sku', 'seller_sku', 'sku_id', 'product_sku'], 'UNKNOWN'))
      .trim()
      .toUpperCase();
    const skuInfo = skuMap.get(sku);
    const orderDate = normalizeDate(getField(row, ['order_date', 'created_at', 'date']));
    const qty = Math.max(1, Math.round(toNum(getField(row, ['quantity', 'qty', 'units']), 1)));
    const sellingPrice = Math.max(
      0,
      toNum(
        getField(row, [
          'supplier_listed_price_incl_gst_commission',
          'supplier_listed_price',
          'supplier_discounted_price',
          'meesho_price',
          'selling_price',
          'price',
          'total_sale_amount',
        ]),
        0
      )
    );
    const orderRevenue = round2(sellingPrice * qty);
    const rawStatus = getField(row, ['reason_for_credit_entry', 'order_status', 'live_order_status', 'status']);
    const payment = allPayMap.get(subOrderNo) || null;
    const status = payment && payment.statuses.length > 0 && (!rawStatus || normalizeStatus(rawStatus) === 'UNKNOWN')
      ? payment.statuses[payment.statuses.length - 1]
      : normalizeStatus(rawStatus);

    const courier = String(getField(row, ['courier', 'courier_partner', 'shipping_partner'], 'Unknown')).trim() || 'Unknown';
    const state = String(getField(row, ['customer_state', 'state', 'delivery_state'], 'Unknown')).trim() || 'Unknown';

    const orderCostInline = getField(row, ['product_cost', 'cost_price', 'purchase_price']);
    let unitCost = defaultProductCost;
    let costSource = 'Default';
    if (skuInfo && skuInfo.productCost !== null) {
      unitCost = skuInfo.productCost;
      costSource = 'SKU List';
    } else if (orderCostInline !== '') {
      unitCost = toNum(orderCostInline, defaultProductCost);
      costSource = 'Order File';
    } else {
      missingSkus.add(sku);
    }

    const pkgCost =
      skuInfo && skuInfo.packagingCost !== null ? skuInfo.packagingCost : defaultPackagingCost;
    const productName =
      String(getField(row, ['product_name', 'title', 'item_name'], '')).trim() ||
      (skuInfo && skuInfo.productName) ||
      sku;

    const orderShippingInline = Math.abs(toNum(getField(row, ['shipping_charge', 'forward_shipping', 'shipping']), 0));
    const currentPaid = payment ? payment.currentMonthPaid : 0;
    const nextPaid = payment ? payment.nextMonthPaid : 0;
    const totalPaid = payment ? payment.totalPaid : 0;

    const hasPayment = Boolean(payment && payment.entryCount > 0);
    let paymentSource = 'None';
    if (hasPayment) {
      const hasCur = payment.sources.has('Current Month');
      const hasNext = payment.sources.has('Next Month');
      if (hasCur && hasNext) {
        paymentSource = 'Both Months';
        settledBothCount += 1;
      } else if (hasCur) {
        paymentSource = 'Current Month';
        settledCurrentCount += 1;
      } else {
        paymentSource = 'Next Month';
        settledNextCount += 1;
      }
    }

    let reconStatus = 'PENDING_PAYMENT';
    let orderProductCost = 0;
    let orderPkgCost = 0;
    let expectedPending = 0;
    let netProfit = 0;

    const shippingDed = payment ? payment.shippingDeduction : orderShippingInline;
    const reverseDed = payment ? payment.reverseShippingDeduction : 0;
    const commissionDed = payment ? payment.commissionDeduction : 0;
    const taxDed = payment ? payment.taxDeduction : 0;
    const claimCredit = payment ? payment.claimCredit : 0;
    const penaltyDed = payment ? payment.penaltyDeduction : 0;
    const adDed = payment ? payment.adDeduction : 0;

    if (status === 'CANCELLED') {
      reconStatus = 'CANCELLED';
      cancelledCount += 1;
      netProfit = hasPayment ? round2(totalPaid) : 0;
    } else if (status === 'RTO') {
      reconStatus = hasPayment ? 'RETURNED_RTO' : 'RTO_PENDING';
      rtoCount += 1;
      orderPkgCost = round2(pkgCost);
      netProfit = round2(totalPaid - orderPkgCost);
    } else if (status === 'CUSTOMER_RETURN') {
      reconStatus = hasPayment ? 'CUSTOMER_RETURN' : 'RETURN_PENDING';
      customerReturnCount += 1;
      orderPkgCost = round2(pkgCost);
      // Assume reverse shipping / return fee hits profit; product recovered unless damaged
      netProfit = round2(totalPaid - orderPkgCost);
    } else {
      if (status === 'IN_TRANSIT') inTransitCount += 1;
      else deliveredCount += 1;

      orderProductCost = round2(unitCost * qty);
      orderPkgCost = round2(pkgCost);

      if (hasPayment) {
        reconStatus = 'SETTLED';
        settledCount += 1;
        netProfit = round2(totalPaid - orderProductCost - orderPkgCost);
      } else {
        reconStatus = 'PENDING_PAYMENT';
        pendingCount += 1;
        const estFee = orderShippingInline > 0 ? orderShippingInline : round2((orderRevenue * estimatedFeeRatePct) / 100);
        expectedPending = round2(Math.max(0, orderRevenue - estFee));
        pendingAmountEst = round2(pendingAmountEst + expectedPending);
        netProfit = round2(expectedPending - orderProductCost - orderPkgCost);
      }
    }

    if (netProfit < 0) lossMakingCount += 1;

    totalGrossSales = round2(totalGrossSales + orderRevenue);
    totalUnits += qty;
    totalReceivedOrders = round2(totalReceivedOrders + totalPaid);
    currentMonthReceived = round2(currentMonthReceived + currentPaid);
    nextMonthReceived = round2(nextMonthReceived + nextPaid);
    totalProductCost = round2(totalProductCost + orderProductCost);
    totalPackagingCost = round2(totalPackagingCost + orderPkgCost);
    totalShippingDeducted = round2(totalShippingDeducted + shippingDed);
    totalReverseShippingDeducted = round2(totalReverseShippingDeducted + reverseDed);
    totalCommissionDeducted = round2(totalCommissionDeducted + commissionDed);
    totalTaxDeducted = round2(totalTaxDeducted + taxDed);
    totalClaimsReceived = round2(totalClaimsReceived + claimCredit);
    totalPenaltiesDeducted = round2(totalPenaltiesDeducted + penaltyDed);
    totalAdsDeducted = round2(totalAdsDeducted + adDed);
    totalNetProfit = round2(totalNetProfit + netProfit);

    const record = {
      subOrderNo,
      orderDate,
      sku,
      productName,
      quantity: qty,
      orderStatus: status,
      reconStatus,
      courier,
      state,
      grossSale: orderRevenue,
      expectedPending,
      currentMonthPaid: currentPaid,
      nextMonthPaid: nextPaid,
      totalPaid,
      productCost: orderProductCost,
      packagingCost: orderPkgCost,
      costSource,
      shippingDeduction: shippingDed,
      reverseShippingDeduction: reverseDed,
      commissionDeduction: commissionDed,
      taxDeduction: taxDed,
      claimCredit,
      penaltyDeduction: penaltyDed,
      adDeduction: adDed,
      netProfit,
      paymentSource,
      paymentDates: payment ? payment.paymentDates.join(', ') : '',
      paymentEntries: payment ? payment.entryCount : 0,
    };
    orderLedger.push(record);

    // SKU Aggregation
    if (!skuAgg.has(sku)) {
      skuAgg.set(sku, {
        sku,
        productName,
        orders: 0,
        units: 0,
        settled: 0,
        pending: 0,
        returns: 0,
        rto: 0,
        cancelled: 0,
        grossSale: 0,
        received: 0,
        pendingAmount: 0,
        productCost: 0,
        packagingCost: 0,
        deductions: 0,
        netProfit: 0,
        costSource,
      });
    }
    const sa = skuAgg.get(sku);
    sa.orders += 1;
    sa.units += qty;
    if (reconStatus === 'SETTLED') sa.settled += 1;
    if (reconStatus === 'PENDING_PAYMENT') sa.pending += 1;
    if (status === 'CUSTOMER_RETURN') sa.returns += 1;
    if (status === 'RTO') sa.rto += 1;
    if (status === 'CANCELLED') sa.cancelled += 1;
    sa.grossSale = round2(sa.grossSale + orderRevenue);
    sa.received = round2(sa.received + totalPaid);
    sa.pendingAmount = round2(sa.pendingAmount + expectedPending);
    sa.productCost = round2(sa.productCost + orderProductCost);
    sa.packagingCost = round2(sa.packagingCost + orderPkgCost);
    sa.deductions = round2(sa.deductions + shippingDed + reverseDed + commissionDed + taxDed + penaltyDed + adDed);
    sa.netProfit = round2(sa.netProfit + netProfit);

    // Courier Aggregation
    if (!courierAgg.has(courier)) {
      courierAgg.set(courier, { name: courier, orders: 0, delivered: 0, rto: 0, returns: 0, netProfit: 0 });
    }
    const ca = courierAgg.get(courier);
    ca.orders += 1;
    if (status === 'DELIVERED') ca.delivered += 1;
    if (status === 'RTO') ca.rto += 1;
    if (status === 'CUSTOMER_RETURN') ca.returns += 1;
    ca.netProfit = round2(ca.netProfit + netProfit);

    // State Aggregation
    if (!stateAgg.has(state)) {
      stateAgg.set(state, { name: state, orders: 0, delivered: 0, rto: 0, returns: 0, netProfit: 0 });
    }
    const st = stateAgg.get(state);
    st.orders += 1;
    if (status === 'DELIVERED') st.delivered += 1;
    if (status === 'RTO') st.rto += 1;
    if (status === 'CUSTOMER_RETURN') st.returns += 1;
    st.netProfit = round2(st.netProfit + netProfit);
  }

  // Extra payments in payment files that are NOT in orders file (prior-month spillover, ad charges, claims, etc.)
  const extraPayments = [];
  let extraPaymentsTotal = 0;
  for (const [subOrderNo, p] of allPayMap.entries()) {
    if (matchedOrderIds.has(subOrderNo)) continue;
    extraPaymentsTotal = round2(extraPaymentsTotal + p.totalPaid);
    extraPayments.push({
      subOrderNo,
      sku: p.sku || '—',
      currentMonthPaid: p.currentMonthPaid,
      nextMonthPaid: p.nextMonthPaid,
      totalPaid: p.totalPaid,
      shippingDeduction: p.shippingDeduction,
      commissionDeduction: p.commissionDeduction,
      taxDeduction: p.taxDeduction,
      claimCredit: p.claimCredit,
      penaltyDeduction: p.penaltyDeduction,
      adDeduction: p.adDeduction,
      paymentDates: p.paymentDates.join(', '),
      paymentSource: Array.from(p.sources).join(' + '),
      entryCount: p.entryCount,
    });
  }

  const totalOrders = uniqueOrdersMap.size;
  const totalBankReceived = round2(totalReceivedOrders + extraPaymentsTotal);
  const totalCost = round2(totalProductCost + totalPackagingCost);
  const totalDeductions = round2(
    totalShippingDeducted +
      totalReverseShippingDeducted +
      totalCommissionDeducted +
      totalTaxDeducted +
      totalPenaltiesDeducted +
      totalAdsDeducted
  );
  const profitMarginPct = totalGrossSales > 0 ? round2((totalNetProfit / totalGrossSales) * 100) : 0;
  const roiPct = totalCost > 0 ? round2((totalNetProfit / totalCost) * 100) : 0;
  const rtoPct = totalOrders > 0 ? round2((rtoCount / totalOrders) * 100) : 0;
  const crrPct = totalOrders > 0 ? round2((customerReturnCount / totalOrders) * 100) : 0;
  const avgProfitPerOrder = settledCount > 0 ? round2(totalNetProfit / settledCount) : 0;

  const skuBreakdown = Array.from(skuAgg.values())
    .map((s) => ({
      ...s,
      marginPct: s.grossSale > 0 ? round2((s.netProfit / s.grossSale) * 100) : 0,
      rtoPct: s.orders > 0 ? round2((s.rto / s.orders) * 100) : 0,
      crrPct: s.orders > 0 ? round2((s.returns / s.orders) * 100) : 0,
    }))
    .sort((a, b) => b.netProfit - a.netProfit);

  const courierBreakdown = Array.from(courierAgg.values())
    .map((c) => ({
      ...c,
      rtoPct: c.orders > 0 ? round2((c.rto / c.orders) * 100) : 0,
      crrPct: c.orders > 0 ? round2((c.returns / c.orders) * 100) : 0,
    }))
    .sort((a, b) => b.orders - a.orders);

  const stateBreakdown = Array.from(stateAgg.values())
    .map((s) => ({
      ...s,
      rtoPct: s.orders > 0 ? round2((s.rto / s.orders) * 100) : 0,
      crrPct: s.orders > 0 ? round2((s.returns / s.orders) * 100) : 0,
    }))
    .sort((a, b) => b.orders - a.orders);

  // Actionable Alerts
  const alerts = [];
  if (pendingCount > 0) {
    alerts.push({
      level: 'warning',
      title: `${pendingCount} order(s) have NO payment yet (~₹${pendingAmountEst.toLocaleString('en-IN')})`,
      detail: 'Check Meesho Supplier Panel → Payments or raise a payment claim ticket for orders past the settlement cycle.',
    });
  }
  const lossSkus = skuBreakdown.filter((s) => s.netProfit < 0);
  if (lossSkus.length > 0) {
    alerts.push({
      level: 'danger',
      title: `${lossSkus.length} SKU(s) are loss-making overall`,
      detail: `Top loss SKU: ${lossSkus[lossSkus.length - 1].sku} (₹${lossSkus[lossSkus.length - 1].netProfit.toLocaleString('en-IN')}). Consider revising selling price or reducing returns.`,
    });
  }
  if (missingSkus.size > 0) {
    alerts.push({
      level: 'info',
      title: `${missingSkus.size} SKU(s) missing in SKU List file`,
      detail: `Used default product cost (₹${defaultProductCost}). Missing: ${Array.from(missingSkus).slice(0, 8).join(', ')}${missingSkus.size > 8 ? '…' : ''}`,
    });
  }
  if (rtoPct > 18) {
    alerts.push({
      level: 'warning',
      title: `High RTO Rate: ${rtoPct}%`,
      detail: 'Review courier & state breakdown below to identify high-RTO lanes.',
    });
  }
  if (extraPayments.length > 0) {
    alerts.push({
      level: 'info',
      title: `${extraPayments.length} extra/prior-month payment rows (₹${extraPaymentsTotal.toLocaleString('en-IN')})`,
      detail: 'These appeared in your payment file(s) but were not in this month’s Orders file (e.g., previous month orders, claims, or ad deductions).',
    });
  }

  return {
    summary: {
      totalOrders,
      uniqueSkus: skuAgg.size,
      totalUnits,
      totalGrossSales,
      totalReceivedOrders,
      currentMonthReceived,
      nextMonthReceived,
      extraPaymentsTotal,
      totalBankReceived,
      pendingCount,
      pendingAmountEst,
      settledCount,
      settledCurrentCount,
      settledNextCount,
      settledBothCount,
      deliveredCount,
      inTransitCount,
      rtoCount,
      rtoPct,
      customerReturnCount,
      crrPct,
      cancelledCount,
      lossMakingCount,
      totalProductCost,
      totalPackagingCost,
      totalCost,
      totalShippingDeducted,
      totalReverseShippingDeducted,
      totalCommissionDeducted,
      totalTaxDeducted,
      totalClaimsReceived,
      totalPenaltiesDeducted,
      totalAdsDeducted,
      totalDeductions,
      totalNetProfit,
      profitMarginPct,
      roiPct,
      avgProfitPerOrder,
      defaultProductCost,
      defaultPackagingCost,
      unmappedSkuCount: missingSkus.size,
    },
    missingSkus: Array.from(missingSkus),
    alerts,
    skuBreakdown,
    courierBreakdown,
    stateBreakdown,
    extraPayments,
    orders: orderLedger,
    pendingOrders: orderLedger.filter((o) => o.reconStatus === 'PENDING_PAYMENT'),
  };
}

/**
 * Generates a formatted multi-sheet Excel reconciliation report buffer.
 */
async function generateReconciliationXlsx(report) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Meesho Seller Assistant';
  wb.created = new Date();

  const headerStyle = {
    font: { bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } },
    alignment: { vertical: 'middle', horizontal: 'left' },
  };

  // Sheet 1: Summary
  const sWs = wb.addWorksheet('Summary');
  sWs.columns = [
    { header: 'Metric', key: 'metric', width: 38 },
    { header: 'Value', key: 'value', width: 22 },
  ];
  sWs.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  sWs.getRow(1).height = 24;

  const s = report.summary || {};
  const summaryRows = [
    ['Total Orders', s.totalOrders],
    ['Unique SKUs', s.uniqueSkus],
    ['Total Units', s.totalUnits],
    ['Gross Sales (₹)', s.totalGrossSales],
    ['Total Received from Orders (₹)', s.totalReceivedOrders],
    ['Received — Current Month File (₹)', s.currentMonthReceived],
    ['Received — Next Month File (₹)', s.nextMonthReceived],
    ['Extra / Prior-Month Payments (₹)', s.extraPaymentsTotal],
    ['Total Bank Credited (₹)', s.totalBankReceived],
    ['Pending Payment Orders (Count)', s.pendingCount],
    ['Estimated Pending Payment (₹)', s.pendingAmountEst],
    ['Settled Orders (Count)', s.settledCount],
    ['RTO Orders (Count / %)', `${s.rtoCount} (${s.rtoPct}%)`],
    ['Customer Returns (Count / %)', `${s.customerReturnCount} (${s.crrPct}%)`],
    ['Cancelled Orders (Count)', s.cancelledCount],
    ['Total Product Cost COGS (₹)', s.totalProductCost],
    ['Total Packaging Cost (₹)', s.totalPackagingCost],
    ['Forward Shipping Deducted (₹)', s.totalShippingDeducted],
    ['Reverse Shipping Deducted (₹)', s.totalReverseShippingDeducted],
    ['Commission Deducted (₹)', s.totalCommissionDeducted],
    ['Taxes GST+TCS+TDS (₹)', s.totalTaxDeducted],
    ['Claims / Compensations (₹)', s.totalClaimsReceived],
    ['Penalties Deducted (₹)', s.totalPenaltiesDeducted],
    ['Ad Spend Deducted (₹)', s.totalAdsDeducted],
    ['NET PROFIT (₹)', s.totalNetProfit],
    ['Profit Margin (%)', `${s.profitMarginPct}%`],
    ['ROI (%)', `${s.roiPct}%`],
    ['Avg Profit / Settled Order (₹)', s.avgProfitPerOrder],
  ];
  for (const [metric, value] of summaryRows) {
    sWs.addRow({ metric, value });
  }

  // Sheet 2: Order Ledger
  const oWs = wb.addWorksheet('Order Reconciliation');
  oWs.columns = [
    { header: 'Sub Order No', key: 'subOrderNo', width: 22 },
    { header: 'Order Date', key: 'orderDate', width: 13 },
    { header: 'SKU', key: 'sku', width: 18 },
    { header: 'Product Name', key: 'productName', width: 28 },
    { header: 'Qty', key: 'quantity', width: 7 },
    { header: 'Order Status', key: 'orderStatus', width: 16 },
    { header: 'Reconciliation', key: 'reconStatus', width: 18 },
    { header: 'Payment Source', key: 'paymentSource', width: 16 },
    { header: 'Gross Sale (₹)', key: 'grossSale', width: 14 },
    { header: 'Current Mo Paid (₹)', key: 'currentMonthPaid', width: 16 },
    { header: 'Next Mo Paid (₹)', key: 'nextMonthPaid', width: 15 },
    { header: 'Total Paid (₹)', key: 'totalPaid', width: 14 },
    { header: 'Est. Pending (₹)', key: 'expectedPending', width: 15 },
    { header: 'Product Cost (₹)', key: 'productCost', width: 14 },
    { header: 'Packaging (₹)', key: 'packagingCost', width: 13 },
    { header: 'Net Profit (₹)', key: 'netProfit', width: 14 },
    { header: 'Courier', key: 'courier', width: 16 },
    { header: 'State', key: 'state', width: 16 },
    { header: 'Payment Dates', key: 'paymentDates', width: 18 },
  ];
  oWs.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  oWs.getRow(1).height = 24;
  for (const row of report.orders || []) oWs.addRow(row);

  // Sheet 3: SKU P&L
  const skuWs = wb.addWorksheet('SKU P&L');
  skuWs.columns = [
    { header: 'SKU', key: 'sku', width: 20 },
    { header: 'Product Name', key: 'productName', width: 28 },
    { header: 'Orders', key: 'orders', width: 9 },
    { header: 'Settled', key: 'settled', width: 9 },
    { header: 'Pending', key: 'pending', width: 9 },
    { header: 'RTO', key: 'rto', width: 8 },
    { header: 'Returns', key: 'returns', width: 9 },
    { header: 'Gross Sale (₹)', key: 'grossSale', width: 14 },
    { header: 'Received (₹)', key: 'received', width: 14 },
    { header: 'Pending Est (₹)', key: 'pendingAmount', width: 14 },
    { header: 'COGS (₹)', key: 'productCost', width: 12 },
    { header: 'Packaging (₹)', key: 'packagingCost', width: 12 },
    { header: 'Net Profit (₹)', key: 'netProfit', width: 14 },
    { header: 'Margin (%)', key: 'marginPct', width: 11 },
  ];
  skuWs.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  skuWs.getRow(1).height = 24;
  for (const row of report.skuBreakdown || []) skuWs.addRow(row);

  // Sheet 4: Pending Orders
  const pWs = wb.addWorksheet('Pending Payments');
  pWs.columns = [
    { header: 'Sub Order No', key: 'subOrderNo', width: 22 },
    { header: 'Order Date', key: 'orderDate', width: 13 },
    { header: 'SKU', key: 'sku', width: 18 },
    { header: 'Order Status', key: 'orderStatus', width: 16 },
    { header: 'Gross Sale (₹)', key: 'grossSale', width: 14 },
    { header: 'Est. Pending (₹)', key: 'expectedPending', width: 15 },
    { header: 'Courier', key: 'courier', width: 16 },
    { header: 'State', key: 'state', width: 16 },
  ];
  pWs.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  pWs.getRow(1).height = 24;
  for (const row of report.pendingOrders || []) pWs.addRow(row);

  // Sheet 5: Extra Payments
  const eWs = wb.addWorksheet('Extra Payments');
  eWs.columns = [
    { header: 'Sub Order No', key: 'subOrderNo', width: 22 },
    { header: 'SKU', key: 'sku', width: 18 },
    { header: 'Payment Source', key: 'paymentSource', width: 18 },
    { header: 'Current Mo (₹)', key: 'currentMonthPaid', width: 15 },
    { header: 'Next Mo (₹)', key: 'nextMonthPaid', width: 14 },
    { header: 'Total Paid (₹)', key: 'totalPaid', width: 14 },
    { header: 'Payment Dates', key: 'paymentDates', width: 18 },
  ];
  eWs.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  eWs.getRow(1).height = 24;
  for (const row of report.extraPayments || []) eWs.addRow(row);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

module.exports = {
  parseSpreadsheetBuffer,
  reconcileDatasets,
  generateReconciliationXlsx,
};
