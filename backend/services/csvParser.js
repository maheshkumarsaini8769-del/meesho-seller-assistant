const { parse } = require('csv-parse/sync');
const ExcelJS = require('exceljs');
const crypto = require('node:crypto');
const { calculateProfit } = require('./profitEngine');

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/**
 * Column alias mapping for Meesho Orders / Payments / Settlement / Returns CSV & Excel exports.
 */
const HEADER_ALIASES = {
  subOrderNo: ['sub order no', 'suborder no', 'sub_order_no', 'order id', 'order_id', 'sub order id'],
  orderDate: ['order date', 'order_date', 'date', 'order created date', 'payment date', 'created at'],
  sku: ['sku', 'supplier sku', 'product sku', 'seller sku'],
  productName: ['product name', 'catalog name', 'title', 'product_name', 'item name'],
  quantity: ['quantity', 'qty', 'units'],
  status: ['live order status', 'reason for credit entry', 'order status', 'status', 'packet status', 'state', 'return type'],
  courier: ['courier', 'courier partner', 'shipping partner', 'awb partner', 'logistics partner'],
  state: ['customer state', 'buyer state', 'delivery state', 'destination state', 'ship to state'],
  sellingPrice: [
    'total sale amount (incl. shipping & gst)',
    'total sale amount (incl. commission & gst)',
    'listing price (incl. taxes)',
    'supplier listed price (incl. gst + commission)',
    'supplier discounted price (incl gst and commision)',
    'selling price',
    'selling_price',
    'sale amount',
    'price',
    'order value',
  ],
  shipping: [
    'shipping charge (incl. gst)',
    'shipping charge',
    'total shipping charge',
    'forward shipping',
    'shipping',
    'shipping_fee',
    'shipping fee',
  ],
  reverseShipping: [
    'return shipping charge (incl. gst)',
    'reverse shipping',
    'return shipping charge',
    'reverse shipping charge',
  ],
  settlementAmount: ['final settlement amount', 'settlement amount', 'net settlement', 'settlement_amount'],
  bankCredit: ['bank credit', 'bank settlement', 'actual bank credit', 'credited amount', 'neft amount'],
  tds: ['tds', 'tds amount'],
  tcs: ['tcs', 'tcs amount'],
  productCost: ['product cost', 'cost', 'cogs', 'product_cost'],
};

function normalizeHeader(h) {
  return String(h || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function findColumnKey(headers, aliases) {
  for (const h of headers) {
    if (aliases.includes(normalizeHeader(h))) {
      return h;
    }
  }
  return null;
}

function parseNum(val, fallback = 0) {
  if (val === undefined || val === null || val === '') return fallback;
  const cleaned = String(val).replace(/[₹,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return new Date().toISOString().slice(0, 10);
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  const dmyMatch = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
  if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function normalizeStatus(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (s.includes('RTO')) return 'RTO';
  if (s.includes('CUSTOMER') || s.includes('RETURN') || s.includes('CRR')) return 'CUSTOMER_RETURN';
  if (s.includes('CANCEL')) return 'CANCELLED';
  if (s.includes('DELIVER')) return 'DELIVERED';
  if (s.includes('SHIP')) return 'SHIPPED';
  return s || 'DELIVERED';
}

function detectReportType(cols) {
  if (cols.bankCredit || cols.settlementAmount) return 'settlement';
  if (cols.reverseShipping) return 'returns';
  return 'orders';
}

/**
 * Parses either a .csv or .xlsx buffer into an array of row objects.
 */
async function parseReportBuffer(fileBuffer, filename = 'report.csv') {
  const lower = String(filename || '').toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(fileBuffer);

    let chosenSheet = wb.worksheets[0];
    let headerRowIndex = 1;

    for (const ws of wb.worksheets) {
      if (!ws || ws.rowCount < 2) continue;
      for (let r = 1; r <= Math.min(8, ws.rowCount); r += 1) {
        const vals = ws.getRow(r).values || [];
        const normalizedCells = vals.map((v) => normalizeHeader(v));
        if (
          normalizedCells.some((c) =>
            ['sub order no', 'suborder no', 'order id', 'supplier sku', 'sku'].includes(c)
          )
        ) {
          chosenSheet = ws;
          headerRowIndex = r;
          break;
        }
      }
      if (chosenSheet === ws && headerRowIndex >= 1) {
        const checkVals = chosenSheet.getRow(headerRowIndex).values || [];
        if (
          checkVals.some((v) =>
            ['sub order no', 'suborder no', 'order id', 'supplier sku', 'sku'].includes(normalizeHeader(v))
          )
        ) {
          break;
        }
      }
    }

    if (!chosenSheet || chosenSheet.rowCount <= headerRowIndex) {
      throw new Error('Excel file has no data rows.');
    }

    const headerRow = chosenSheet.getRow(headerRowIndex).values;
    const headers = [];
    for (let c = 1; c < headerRow.length; c += 1) {
      headers.push(String(headerRow[c] || '').trim());
    }
    const records = [];
    for (let r = headerRowIndex + 1; r <= chosenSheet.rowCount; r += 1) {
      const rowValues = chosenSheet.getRow(r).values;
      const obj = {};
      let hasData = false;
      for (let c = 0; c < headers.length; c += 1) {
        const key = headers[c];
        if (!key) continue;
        const cellVal = rowValues[c + 1];
        const val =
          cellVal && typeof cellVal === 'object' && 'result' in cellVal
            ? cellVal.result
            : cellVal;
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          hasData = true;
        }
        obj[key] = val ?? '';
      }
      if (hasData) records.push(obj);
    }
    return records;
  }

  return parse(fileBuffer.toString('utf8'), {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
  });
}

/**
 * Parses a Meesho Orders/Payments/Settlement/Returns CSV or Excel file and stores rows in SQLite.
 */
async function ingestOrdersCsv(db, fileBuffer, options = {}) {
  const startedAt = Date.now();
  const records = await parseReportBuffer(fileBuffer, options.filename || 'report.csv');

  if (!records || records.length === 0) {
    throw new Error('Report file is empty or has no data rows.');
  }

  const headers = Object.keys(records[0]);
  const cols = {
    subOrderNo: findColumnKey(headers, HEADER_ALIASES.subOrderNo),
    orderDate: findColumnKey(headers, HEADER_ALIASES.orderDate),
    sku: findColumnKey(headers, HEADER_ALIASES.sku),
    productName: findColumnKey(headers, HEADER_ALIASES.productName),
    quantity: findColumnKey(headers, HEADER_ALIASES.quantity),
    status: findColumnKey(headers, HEADER_ALIASES.status),
    courier: findColumnKey(headers, HEADER_ALIASES.courier),
    state: findColumnKey(headers, HEADER_ALIASES.state),
    sellingPrice: findColumnKey(headers, HEADER_ALIASES.sellingPrice),
    shipping: findColumnKey(headers, HEADER_ALIASES.shipping),
    reverseShipping: findColumnKey(headers, HEADER_ALIASES.reverseShipping),
    settlementAmount: findColumnKey(headers, HEADER_ALIASES.settlementAmount),
    bankCredit: findColumnKey(headers, HEADER_ALIASES.bankCredit),
    tds: findColumnKey(headers, HEADER_ALIASES.tds),
    tcs: findColumnKey(headers, HEADER_ALIASES.tcs),
    productCost: findColumnKey(headers, HEADER_ALIASES.productCost),
  };

  if (!cols.sku) {
    throw new Error(
      'Could not find a SKU column in file. Expected header like "SKU" or "Supplier SKU".'
    );
  }

  const reportType = detectReportType(cols);
  const defaultProductCost = Math.max(0, parseNum(options.defaultProductCost, 0));
  const defaultPackagingCost = Math.max(0, parseNum(options.defaultPackagingCost, 15));
  const commissionPct = Math.max(0, parseNum(options.commissionPct, 0));
  const gstPct = Math.max(0, parseNum(options.gstPct, 18));
  const tdsPct = Math.max(0, parseNum(options.tdsPct, 0));
  const tcsPct = Math.max(0, parseNum(options.tcsPct, 0));
  const userId = Number(options.userId) || 0;
  const batchId = crypto.randomUUID();

  const upsertStmt = db.prepare(`
    INSERT INTO orders (
      sub_order_no, order_date, sku, product_name, quantity, status,
      courier, state, selling_price, shipping, reverse_shipping,
      product_cost, packaging_cost, commission, gst_on_fees, tds, tcs,
      expected_settlement, settlement_amount, bank_credit,
      revenue, estimated_profit, report_type, upload_batch_id, user_id
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?
    )
    ON CONFLICT(sub_order_no) DO UPDATE SET
      user_id = excluded.user_id,
      order_date = excluded.order_date,
      sku = excluded.sku,
      product_name = excluded.product_name,
      quantity = excluded.quantity,
      status = excluded.status,
      courier = excluded.courier,
      state = excluded.state,
      selling_price = excluded.selling_price,
      shipping = excluded.shipping,
      reverse_shipping = excluded.reverse_shipping,
      product_cost = excluded.product_cost,
      packaging_cost = excluded.packaging_cost,
      commission = excluded.commission,
      gst_on_fees = excluded.gst_on_fees,
      tds = excluded.tds,
      tcs = excluded.tcs,
      expected_settlement = excluded.expected_settlement,
      settlement_amount = COALESCE(excluded.settlement_amount, orders.settlement_amount),
      bank_credit = COALESCE(excluded.bank_credit, orders.bank_credit),
      revenue = excluded.revenue,
      estimated_profit = excluded.estimated_profit,
      report_type = excluded.report_type,
      upload_batch_id = excluded.upload_batch_id
  `);

  let processedRows = 0;

  db.exec('BEGIN');
  try {
    for (let i = 0; i < records.length; i += 1) {
      const row = records[i];
      const sku = String(row[cols.sku] || '').trim();
      if (!sku) continue;

      const subOrderNo = cols.subOrderNo
        ? String(row[cols.subOrderNo] || '').trim() || `${batchId}-${i + 1}`
        : `${batchId}-${i + 1}`;
      const orderDate = cols.orderDate ? normalizeDate(row[cols.orderDate]) : normalizeDate('');
      const productName = cols.productName ? String(row[cols.productName] || '').trim() : '';
      const quantity = Math.max(1, Math.round(parseNum(cols.quantity ? row[cols.quantity] : 1, 1)));
      const status = cols.status ? normalizeStatus(row[cols.status]) : 'DELIVERED';
      const courier = cols.courier ? String(row[cols.courier] || 'Unknown').trim() || 'Unknown' : 'Unknown';
      const state = cols.state ? String(row[cols.state] || 'Unknown').trim() || 'Unknown' : 'Unknown';

      const sellingPrice = Math.max(0, parseNum(cols.sellingPrice ? row[cols.sellingPrice] : 0, 0));
      const shipping = Math.max(0, parseNum(cols.shipping ? row[cols.shipping] : 0, 0));
      const reverseShipping = Math.max(
        0,
        parseNum(cols.reverseShipping ? row[cols.reverseShipping] : 0, 0)
      );

      const settlementAmount =
        cols.settlementAmount && row[cols.settlementAmount] !== ''
          ? parseNum(row[cols.settlementAmount], null)
          : null;
      const bankCredit =
        cols.bankCredit && row[cols.bankCredit] !== ''
          ? parseNum(row[cols.bankCredit], null)
          : settlementAmount;

      const unitProductCost =
        cols.productCost && row[cols.productCost] !== ''
          ? Math.max(0, parseNum(row[cols.productCost], defaultProductCost))
          : defaultProductCost;

      let revenue = 0;
      let commission = 0;
      let gstOnFees = 0;
      let tds = cols.tds && row[cols.tds] !== '' ? Math.max(0, parseNum(row[cols.tds], 0)) : 0;
      let tcs = cols.tcs && row[cols.tcs] !== '' ? Math.max(0, parseNum(row[cols.tcs], 0)) : 0;
      let expectedSettlement = 0;
      let estimatedProfit = 0;

      if (status === 'RTO') {
        revenue = 0;
        const rtoDeduction = shipping + reverseShipping + defaultPackagingCost;
        expectedSettlement = round2(-shipping - reverseShipping);
        estimatedProfit = round2(-rtoDeduction);
      } else if (status === 'CUSTOMER_RETURN') {
        revenue = 0;
        const revShip = reverseShipping || shipping;
        expectedSettlement = round2(-shipping - revShip);
        estimatedProfit = round2(-(shipping + revShip + defaultPackagingCost));
      } else if (status === 'CANCELLED') {
        revenue = 0;
        expectedSettlement = 0;
        estimatedProfit = 0;
      } else {
        const orderRevenue = round2(sellingPrice * quantity);
        const calc = calculateProfit({
          sellingPrice: orderRevenue,
          shipping,
          reverseShipping,
          productCost: round2(unitProductCost * quantity),
          packagingCost: defaultPackagingCost,
          commissionPct,
          gstPct,
          tdsPct,
          tcsPct,
          rtoPct: 0,
          crrPct: 0,
        });
        revenue = orderRevenue;
        commission = calc.commission;
        gstOnFees = calc.gstOnFees;
        if (!cols.tds) tds = calc.tds;
        if (!cols.tcs) tcs = calc.tcs;
        expectedSettlement = round2(
          Math.max(0, orderRevenue - shipping - commission - gstOnFees - tds - tcs)
        );
        estimatedProfit = calc.profit;
      }

      upsertStmt.run(
        subOrderNo,
        orderDate,
        sku,
        productName,
        quantity,
        status,
        courier,
        state,
        round2(sellingPrice),
        round2(shipping),
        round2(reverseShipping),
        round2(unitProductCost),
        round2(defaultPackagingCost),
        commission,
        gstOnFees,
        round2(tds),
        round2(tcs),
        expectedSettlement,
        settlementAmount,
        bankCredit,
        revenue,
        estimatedProfit,
        reportType,
        batchId,
        userId
      );
      processedRows += 1;
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    processedRows,
    reportType,
    batchId,
    durationMs: Date.now() - startedAt,
  };
}

/**
 * Queries per-SKU P&L + CRR% + Settlement metrics.
 */
function getPnlReport(db, filters = {}) {
  const userId = Number(filters.userId) || 0;
  const where = ['user_id = ?'];
  const params = [userId];

  if (filters.startDate) {
    where.push('order_date >= ?');
    params.push(filters.startDate);
  }
  if (filters.endDate) {
    where.push('order_date <= ?');
    params.push(filters.endDate);
  }
  if (filters.sku && filters.sku.trim()) {
    where.push('(LOWER(sku) LIKE ? OR LOWER(product_name) LIKE ?)');
    const q = `%${filters.sku.trim().toLowerCase()}%`;
    params.push(q, q);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `
      SELECT
        sku,
        MAX(product_name) AS productName,
        COUNT(*) AS totalOrders,
        SUM(CASE WHEN status NOT IN ('RTO', 'CUSTOMER_RETURN', 'CANCELLED') THEN quantity ELSE 0 END) AS unitsSold,
        SUM(CASE WHEN status = 'RTO' THEN 1 ELSE 0 END) AS rtoCount,
        SUM(CASE WHEN status = 'CUSTOMER_RETURN' THEN 1 ELSE 0 END) AS crrCount,
        ROUND(SUM(revenue), 2) AS revenue,
        ROUND(SUM(shipping + reverse_shipping), 2) AS shippingTotal,
        ROUND(SUM(COALESCE(bank_credit, settlement_amount, expected_settlement)), 2) AS settlementTotal,
        ROUND(SUM(estimated_profit), 2) AS estimatedProfit
      FROM orders
      ${whereClause}
      GROUP BY sku
    `
    )
    .all(...params);

  const skus = rows.map((r) => {
    const totalOrders = Number(r.totalOrders) || 0;
    const unitsSold = Number(r.unitsSold) || 0;
    const rtoCount = Number(r.rtoCount) || 0;
    const crrCount = Number(r.crrCount) || 0;
    const revenue = Number(r.revenue) || 0;
    const estimatedProfit = Number(r.estimatedProfit) || 0;
    const rtoPct = totalOrders > 0 ? round2((rtoCount / totalOrders) * 100) : 0;
    const crrDenom = unitsSold + crrCount;
    const crrPct = crrDenom > 0 ? round2((crrCount / crrDenom) * 100) : 0;
    const marginPct = revenue > 0 ? round2((estimatedProfit / revenue) * 100) : 0;
    const profitTag =
      estimatedProfit < 0
        ? 'Loss-making'
        : marginPct >= 5
        ? 'Profitable'
        : 'Break-even';

    return {
      sku: r.sku,
      productName: r.productName || '',
      totalOrders,
      unitsSold,
      rtoCount,
      rtoPct,
      crrCount,
      crrPct,
      revenue: round2(revenue),
      shippingTotal: round2(r.shippingTotal || 0),
      settlementTotal: round2(r.settlementTotal || 0),
      estimatedProfit: round2(estimatedProfit),
      marginPct,
      profitTag,
    };
  });

  const allowedSort = new Set([
    'sku',
    'unitsSold',
    'rtoCount',
    'rtoPct',
    'crrPct',
    'revenue',
    'shippingTotal',
    'settlementTotal',
    'estimatedProfit',
    'marginPct',
  ]);
  const sortBy = allowedSort.has(filters.sortBy) ? filters.sortBy : 'estimatedProfit';
  const sortDir = filters.sortDir === 'asc' ? 1 : -1;

  skus.sort((a, b) => {
    const av = a[sortBy];
    const bv = b[sortBy];
    if (typeof av === 'string') return av.localeCompare(bv) * sortDir;
    return (av - bv) * sortDir;
  });

  let totalRevenue = 0;
  let totalProfit = 0;
  let totalOrders = 0;
  let totalRto = 0;
  let totalCrr = 0;
  let totalUnits = 0;

  for (const s of skus) {
    totalRevenue += s.revenue;
    totalProfit += s.estimatedProfit;
    totalOrders += s.totalOrders;
    totalRto += s.rtoCount;
    totalCrr += s.crrCount;
    totalUnits += s.unitsSold;
  }

  const avgMarginPct = totalRevenue > 0 ? round2((totalProfit / totalRevenue) * 100) : 0;
  const overallRtoPct = totalOrders > 0 ? round2((totalRto / totalOrders) * 100) : 0;
  const overallCrrPct = totalUnits + totalCrr > 0 ? round2((totalCrr / (totalUnits + totalCrr)) * 100) : 0;

  return {
    summary: {
      totalRevenue: round2(totalRevenue),
      totalProfit: round2(totalProfit),
      avgMarginPct,
      rtoPct: overallRtoPct,
      crrPct: overallCrrPct,
      totalOrders,
      totalSkus: skus.length,
    },
    rows: skus,
  };
}

/**
 * Computes Settlement & Bank Reconciliation summary and highlights mismatches.
 */
function getReconciliationReport(db, userId = 0) {
  const uid = Number(userId) || 0;
  const rows = db
    .prepare(
      `
      SELECT
        sub_order_no AS subOrderNo,
        order_date AS orderDate,
        sku,
        status,
        selling_price AS sellingPrice,
        shipping,
        reverse_shipping AS reverseShipping,
        expected_settlement AS expectedSettlement,
        settlement_amount AS settlementAmount,
        bank_credit AS bankCredit
      FROM orders
      WHERE user_id = ?
      ORDER BY order_date DESC
    `
    )
    .all(uid);

  let expectedPayoutTotal = 0;
  let actualBankCreditTotal = 0;
  let pendingSettlementTotal = 0;
  const mismatches = [];

  const todayMs = Date.now();

  for (const r of rows) {
    if (r.status === 'CANCELLED') continue;

    const expected = Number(r.expectedSettlement) || 0;
    const actual = r.bankCredit !== null && r.bankCredit !== undefined ? Number(r.bankCredit) : null;

    expectedPayoutTotal += expected;

    if (actual === null) {
      if (expected > 0) {
        pendingSettlementTotal += expected;
        const orderAgeDays = (todayMs - new Date(r.orderDate).getTime()) / (1000 * 60 * 60 * 24);
        mismatches.push({
          subOrderNo: r.subOrderNo,
          orderDate: r.orderDate,
          sku: r.sku,
          type: orderAgeDays > 7 ? 'DELAYED_SETTLEMENT' : 'MISSING_PAYMENT',
          expectedSettlement: round2(expected),
          actualBankCredit: 0,
          diff: round2(expected),
          note:
            orderAgeDays > 7
              ? 'Delivered >7 days ago with no bank credit recorded'
              : 'Pending bank settlement entry',
        });
      }
      continue;
    }

    actualBankCreditTotal += actual;
    const diff = round2(expected - actual);

    if ((r.status === 'RTO' || r.status === 'CUSTOMER_RETURN') && actual < expected - 10) {
      mismatches.push({
        subOrderNo: r.subOrderNo,
        orderDate: r.orderDate,
        sku: r.sku,
        type: 'EXCESS_RETURN_DEDUCTION',
        expectedSettlement: round2(expected),
        actualBankCredit: round2(actual),
        diff,
        note: `Return deduction ₹${Math.abs(actual)} exceeds expected ₹${Math.abs(expected)}`,
      });
    } else if (diff > 5) {
      mismatches.push({
        subOrderNo: r.subOrderNo,
        orderDate: r.orderDate,
        sku: r.sku,
        type: 'SHORT_PAYOUT',
        expectedSettlement: round2(expected),
        actualBankCredit: round2(actual),
        diff,
        note: `Bank credit short by ₹${diff} vs expected payout`,
      });
    }
  }

  return {
    summary: {
      expectedPayoutTotal: round2(expectedPayoutTotal),
      actualBankCreditTotal: round2(actualBankCreditTotal),
      pendingSettlementTotal: round2(pendingSettlementTotal),
      differenceTotal: round2(expectedPayoutTotal - actualBankCreditTotal),
      mismatchCount: mismatches.length,
      totalRecords: rows.length,
    },
    mismatches,
  };
}

/**
 * Computes Courier-wise Delivered vs RTO% and State-wise order/return breakdown.
 */
function getLogisticsAnalytics(db, userId = 0) {
  const uid = Number(userId) || 0;
  const courierRows = db
    .prepare(
      `
      SELECT
        COALESCE(NULLIF(TRIM(courier), ''), 'Unknown') AS courier,
        COUNT(*) AS totalOrders,
        SUM(CASE WHEN status NOT IN ('RTO', 'CUSTOMER_RETURN', 'CANCELLED') THEN 1 ELSE 0 END) AS deliveredCount,
        SUM(CASE WHEN status = 'RTO' THEN 1 ELSE 0 END) AS rtoCount,
        SUM(CASE WHEN status = 'CUSTOMER_RETURN' THEN 1 ELSE 0 END) AS crrCount,
        ROUND(SUM(shipping + reverse_shipping), 2) AS shippingTotal
      FROM orders
      WHERE user_id = ?
      GROUP BY courier
      ORDER BY totalOrders DESC
    `
    )
    .all(uid);

  const couriers = courierRows.map((c) => {
    const total = Number(c.totalOrders) || 0;
    const delivered = Number(c.deliveredCount) || 0;
    const rto = Number(c.rtoCount) || 0;
    const crr = Number(c.crrCount) || 0;
    return {
      courier: c.courier,
      totalOrders: total,
      deliveredCount: delivered,
      rtoCount: rto,
      rtoPct: total > 0 ? round2((rto / total) * 100) : 0,
      crrCount: crr,
      crrPct: delivered + crr > 0 ? round2((crr / (delivered + crr)) * 100) : 0,
      shippingTotal: round2(c.shippingTotal || 0),
    };
  });

  const stateRows = db
    .prepare(
      `
      SELECT
        COALESCE(NULLIF(TRIM(state), ''), 'Unknown') AS state,
        COUNT(*) AS totalOrders,
        SUM(CASE WHEN status NOT IN ('RTO', 'CUSTOMER_RETURN', 'CANCELLED') THEN 1 ELSE 0 END) AS deliveredCount,
        SUM(CASE WHEN status = 'RTO' THEN 1 ELSE 0 END) AS rtoCount,
        SUM(CASE WHEN status = 'CUSTOMER_RETURN' THEN 1 ELSE 0 END) AS crrCount,
        ROUND(SUM(revenue), 2) AS revenue,
        ROUND(SUM(estimated_profit), 2) AS estimatedProfit
      FROM orders
      WHERE user_id = ?
      GROUP BY state
      ORDER BY totalOrders DESC
    `
    )
    .all(uid);

  const states = stateRows.map((s) => {
    const total = Number(s.totalOrders) || 0;
    const delivered = Number(s.deliveredCount) || 0;
    const rto = Number(s.rtoCount) || 0;
    const crr = Number(s.crrCount) || 0;
    return {
      state: s.state,
      totalOrders: total,
      deliveredCount: delivered,
      rtoCount: rto,
      rtoPct: total > 0 ? round2((rto / total) * 100) : 0,
      crrPct: delivered + crr > 0 ? round2((crr / (delivered + crr)) * 100) : 0,
      revenue: round2(s.revenue || 0),
      estimatedProfit: round2(s.estimatedProfit || 0),
    };
  });

  return { couriers, states };
}

module.exports = {
  ingestOrdersCsv,
  getPnlReport,
  getReconciliationReport,
  getLogisticsAnalytics,
};
