/**
 * Meesho Seller Assistant — Read-Only Panel Reader & Profit Overlay
 *
 * CORE SAFETY RULES (NON-NEGOTIABLE):
 * - STRICTLY READ-ONLY on supplier.meesho.com/*.
 * - May ONLY read DOM (.value, .textContent, .innerText, .getAttribute).
 * - MUST NEVER set input values, click submit/save/update buttons, or dispatch synthetic write events.
 * - MUST NEVER call Meesho write/authenticated APIs or scrape competitor listings.
 * - Compliance Note: Meesho ToS compliance is the operator's responsibility.
 */

(() => {
  'use strict';

  /**
   * USER-ADJUSTABLE SELECTOR CONFIGURATION
   * Update these CSS selectors if Meesho updates its Supplier Panel DOM structure.
   * Multiple selectors per field are tried in order; first match with a valid value wins.
   */
  const CONFIG = {
    debounceMs: 1500,
    skeletonMaxMs: 300,
    selectors: {
      sellingPrice: [
        'input[name="meesho_price"]',
        'input[name="sellingPrice"]',
        'input[data-testid*="selling-price"]',
        'input[placeholder*="Meesho Price" i]',
        'input[aria-label*="Meesho Price" i]',
      ],
      mrp: [
        'input[name="mrp"]',
        'input[data-testid*="mrp"]',
        'input[placeholder*="MRP" i]',
        'input[aria-label*="MRP" i]',
      ],
      weight: [
        'input[name="weight"]',
        'input[name="product_weight"]',
        'input[placeholder*="Weight" i]',
        'input[aria-label*="Weight" i]',
      ],
      dimensions: {
        length: ['input[name="length"]', 'input[placeholder*="Length" i]'],
        width: ['input[name="width"]', 'input[placeholder*="Width" i]'],
        height: ['input[name="height"]', 'input[placeholder*="Height" i]'],
      },
      // Green-line shipping/transfer breakdown shown by Meesho Supplier Panel
      shipping: [
        '[data-testid*="shipping-charge"]',
        '[class*="shipping" i]',
        '[class*="green" i]',
      ],
      category: [
        '[data-testid*="category"]',
        '[class*="breadcrumb" i]',
        'input[name="category"]',
      ],
      productName: [
        'input[name="product_name"]',
        'input[name="title"]',
        'input[placeholder*="Product Name" i]',
        'h1',
      ],
      settlement: [
        '[data-testid*="settlement"]',
        '[data-testid*="bank-settlement"]',
        '[class*="settlement" i]',
      ],
      ordersCount: [
        '[data-testid*="orders-count"]',
        '[data-testid*="units-sold"]',
      ],
      rating: [
        '[data-testid*="rating"]',
        '[class*="rating" i]',
      ],
    },
  };

  const OVERLAY_HOST_ID = 'meesho-assistant-overlay-host';
  let shadowRoot = null;
  let debounceTimer = null;
  let isRefreshing = false;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Read-only helper: extracts text or input value from the first matching selector.
   * Never mutates the DOM.
   */
  function readSelectorValue(selectorList) {
    for (const sel of selectorList) {
      try {
        const el = document.querySelector(sel);
        if (!el) continue;
        const raw =
          el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
            ? el.value
            : el.textContent;
        if (raw && raw.trim()) {
          return raw.trim();
        }
      } catch {
        // Ignore invalid selector syntax if user customized CONFIG incorrectly
      }
    }
    return '';
  }

  /**
   * Parses a currency/number string like "₹ 349.00" or "70" into a non-negative float.
   */
  function parseNumber(raw) {
    if (!raw) return null;
    const cleaned = String(raw).replace(/,/g, '');
    const match = cleaned.match(/(\d+(?:\.\d+)?)/);
    if (!match) return null;
    const num = Number(match[1]);
    return Number.isFinite(num) && num >= 0 ? num : null;
  }

  /**
   * Fallback read-only scan for shipping figure if explicit selector didn't match.
   * Searches visible elements mentioning "Shipping" with a ₹ amount.
   */
  function findShippingFromText() {
    const candidates = document.querySelectorAll('span, div, p');
    for (const el of candidates) {
      if (el.closest(`#${OVERLAY_HOST_ID}`) || el.children.length > 2) continue;
      const text = (el.textContent || '').trim();
      if (/(?:shipping|delivery)/i.test(text) && text.length < 120) {
        const rupeeMatch = text.match(/₹\s*([\d,]+(?:\.\d+)?)/);
        if (rupeeMatch) {
          const num = Number(rupeeMatch[1].replace(/,/g, ''));
          if (Number.isFinite(num) && num >= 0) return num;
        }
      }
    }
    return 0;
  }

  /**
   * Fallback read-only scan for selling price on public www.meesho.com product pages.
   */
  function findSellingPriceFromText() {
    const candidates = document.querySelectorAll('h4, h5, span');
    for (const el of candidates) {
      if (el.closest(`#${OVERLAY_HOST_ID}`) || el.children.length > 1) continue;
      const text = (el.textContent || '').trim();
      if (/^₹\s*\d[\d,]*(?:\.\d+)?$/.test(text)) {
        const num = parseNumber(text);
        if (num !== null && num > 0) return num;
      }
    }
    return 0;
  }

  /**
   * Collects all panel figures in a strictly read-only manner.
   */
  function readPanelData() {
    let sellingPrice = parseNumber(readSelectorValue(CONFIG.selectors.sellingPrice));
    if (sellingPrice === null || sellingPrice === 0) {
      sellingPrice = findSellingPriceFromText();
    }
    const mrp = parseNumber(readSelectorValue(CONFIG.selectors.mrp)) ?? sellingPrice;
    const weight = parseNumber(readSelectorValue(CONFIG.selectors.weight)) ?? 0;
    const length = parseNumber(readSelectorValue(CONFIG.selectors.dimensions.length)) ?? 0;
    const width = parseNumber(readSelectorValue(CONFIG.selectors.dimensions.width)) ?? 0;
    const height = parseNumber(readSelectorValue(CONFIG.selectors.dimensions.height)) ?? 0;

    let shipping = 0;
    if (window.location.hostname === 'supplier.meesho.com') {
      const rawShipping = readSelectorValue(CONFIG.selectors.shipping);
      const parsedShipping = parseNumber(rawShipping);
      shipping = parsedShipping !== null ? parsedShipping : findShippingFromText();
    }

    const meta = readPublicProductMeta();
    const isSupplier = window.location.hostname === 'supplier.meesho.com';
    const category =
      (isSupplier ? readSelectorValue(CONFIG.selectors.category) : '') ||
      meta.subCategory ||
      readBreadcrumbCategory();
    const productName = readSelectorValue(CONFIG.selectors.productName);
    const panelSettlement = parseNumber(readSelectorValue(CONFIG.selectors.settlement));
    const ordersCount = parseNumber(readSelectorValue(CONFIG.selectors.ordersCount));

    return {
      sellingPrice,
      mrp,
      weight,
      dimensions: { length, width, height },
      shipping,
      category,
      productName,
      panelSettlement,
      ordersCount,
      rating: meta.rating,
      ratingCount: meta.ratingCount,
      sellerName: meta.sellerName,
      productId: meta.productId,
      stateCode: meta.stateCode,
      createdAt: meta.createdAt,
      qualityScore: meta.qualityScore,
      shippingCharges: meta.shippingCharges,
      shippingShowFree: meta.shippingShowFree,
      sellerCost: meta.sellerCost,
    };
  }

  /**
   * Reads real category from Meesho's breadcrumb links in the DOM.
   */
  function readBreadcrumbCategory() {
    try {
      const crumbs = Array.from(document.querySelectorAll('a[href*="/clp/"], a[href*="/pl/"]'));
      const valid = crumbs
        .map((a) => (a.textContent || '').trim())
        .filter((t) => t && !/^home$/i.test(t) && t.length < 40);
      return valid.length ? valid[valid.length - 1] : '';
    } catch {
      return '';
    }
  }

  /**
   * Passively reads Seller Name ("Sold By"), Product ID, and Rating/Count from Meesho's DOM.
   */
  function readPublicProductMeta() {
    let sellerName = '';
    let productId = '';
    let rating = 0;
    let ratingCount = 0;

    try {
      // 1. Seller Name: prefer the "View Shop" row inside "Sold By", fallback to "Sold By" card
      const viewShopEl = Array.from(document.querySelectorAll('a, button, span')).find(
        (el) => /^view shop$/i.test((el.textContent || '').trim())
      );
      if (viewShopEl) {
        let container = viewShopEl.parentElement;
        for (let i = 0; i < 3 && container; i++) {
          const texts = Array.from(container.querySelectorAll('h4, h5, h6, p, span'))
            .map((el) => (el.textContent || '').trim())
            .filter(
              (t) =>
                t &&
                !/^₹/.test(t) &&
                !/^sold by$/i.test(t) &&
                !/^view shop$/i.test(t) &&
                !/^\d+(\.\d+)?\s*★?$/.test(t) &&
                !/ratings|followers|products|free size|select size/i.test(t) &&
                t.length >= 2 &&
                t.length <= 50
            );
          if (texts.length > 0 && texts.length <= 4) {
            sellerName = texts[0];
            break;
          }
          container = container.parentElement;
        }
      }

      // 2. Numeric Product/Catalog ID from Meesho image URLs or /p/<id>
      const imgs = Array.from(document.querySelectorAll('img[src*="images.meesho.com"]'));
      for (const img of imgs) {
        const m = (img.getAttribute('src') || '').match(/\/(?:catalogs|products)\/(\d+)\//i);
        if (m) {
          productId = m[1];
          break;
        }
      }
      if (!productId) {
        const pm = window.location.pathname.match(/\/p\/([a-z0-9]+)/i);
        if (pm) productId = pm[1].toUpperCase();
      }

      // 3. Rating & Ratings count from main product / Sold By DOM (skip Similar Products / People also viewed cards)
      const ratingNodes = Array.from(document.querySelectorAll('span, div, p'));
      for (const el of ratingNodes) {
        if (
          el.closest(`#${OVERLAY_HOST_ID}`) ||
          el.closest('a[href*="/p/"]') ||
          el.children.length > 2
        ) {
          continue;
        }
        const txt = (el.textContent || '').trim();
        if (txt.length > 60) continue;
        if (!ratingCount) {
          const rcMatch = txt.match(/(?:^|\s)(\d[\d,]*)\s*Ratings?\b/i);
          if (rcMatch) {
            ratingCount = Number(rcMatch[1].replace(/,/g, '')) || 0;
          }
        }
        if (!rating) {
          const hasStar = /★/.test(txt) || /rating/i.test(String(el.className || ''));
          const rMatch = txt.match(/^([1-5](?:\.\d)?)\s*★$/) || (hasStar && txt.match(/^([1-5]\.\d)$/));
          if (rMatch) {
            rating = Number(rMatch[1]) || 0;
          }
        }
      }
    } catch {
      // Ignore DOM read errors
    }

    const pm = window.location.pathname.match(/\/p\/([a-z0-9]+)/i);
    const pidKey = pm ? pm[1].toLowerCase() : '';
    const nextMap = extractNextDataCatalogMap();
    const jsonMeta =
      (pidKey && nextMap.get(pidKey)) ||
      (productId && nextMap.get(productId.toLowerCase())) ||
      null;

    return {
      sellerName: sellerName || jsonMeta?.supplierName || '',
      productId: productId || jsonMeta?.id || '',
      rating: rating || jsonMeta?.rating || 0,
      ratingCount: ratingCount || jsonMeta?.ratingCount || 0,
      stateCode: jsonMeta?.stateCode || '',
      createdAt: jsonMeta?.createdAt || '',
      qualityScore: jsonMeta?.qualityScore ?? null,
      shippingCharges: jsonMeta?.shippingCharges ?? null,
      shippingShowFree: Boolean(jsonMeta?.shippingShowFree),
      sellerCost: jsonMeta?.sellerCost ?? null,
      subCategory: jsonMeta?.subCategory || '',
      sources: {
        sellerName: sellerName ? 'Page' : jsonMeta?.supplierName ? 'Embedded' : 'N/A',
        productId: productId ? 'Page' : jsonMeta?.id ? 'Embedded' : 'N/A',
        rating: rating ? 'Page' : jsonMeta?.rating ? 'Embedded' : 'N/A',
        category: jsonMeta?.subCategory ? 'Embedded' : 'Page',
        stateCode: jsonMeta?.stateCode ? 'Embedded' : 'N/A',
        createdAt: jsonMeta?.createdAt ? 'Embedded' : 'N/A',
        qualityScore: jsonMeta?.qualityScore != null ? 'Embedded' : 'N/A',
        shipping: jsonMeta?.shippingCharges != null ? 'Embedded' : 'Page',
      },
    };
  }

  /**
   * Creates the Shadow DOM overlay if not already mounted.
   */
  function ensureOverlay() {
    let host = document.getElementById(OVERLAY_HOST_ID);
    if (host && host.shadowRoot) {
      shadowRoot = host.shadowRoot;
      return;
    }

    host = document.createElement('div');
    host.id = OVERLAY_HOST_ID;
    shadowRoot = host.attachShadow({ mode: 'open' });

    shadowRoot.innerHTML = `
      <style>
        :host {
          all: initial;
          --brand-600: #0F766E;
          --brand-500: #0D9488;
          --success-500: #22C55E;
          --danger-500: #EF4444;
          --warning-500: #F59E0B;
          --neutral-900: #0F172A;
          --neutral-800: #1E293B;
          --neutral-700: #334155;
          --text-on-dark: #F8FAFC;
          --muted: #94A3B8;
          --font-sans: Inter, system-ui, -apple-system, sans-serif;
          --fs-xs: 11px;
          --fs-sm: 12px;
          --fs-md: 14px;
          --fs-lg: 16px;
          --r-sm: 6px;
          --r-lg: 10px;
          --shadow-md: 0 4px 16px rgba(15, 23, 42, 0.24);
        }

        .card {
          position: fixed;
          bottom: 16px;
          right: 16px;
          z-index: 2147483647;
          width: 280px;
          box-sizing: border-box;
          background: var(--neutral-900);
          color: var(--text-on-dark);
          border: 1px solid var(--neutral-700);
          border-radius: var(--r-lg);
          box-shadow: var(--shadow-md);
          padding: 12px 14px;
          font-family: var(--font-sans);
          animation: fadeIn 150ms ease-out;
        }

        .card.collapsed {
          width: auto;
          height: 44px;
          padding: 0 12px;
          border-radius: 999px;
          display: flex;
          align-items: center;
        }

        .card.collapsed .header {
          margin-bottom: 0;
          gap: 8px;
        }

        .card.collapsed #overlay-body,
        .card.collapsed .footer {
          display: none;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @media (prefers-reduced-motion: reduce) {
          .card, .refresh-btn, .skeleton-bar {
            animation: none !important;
            transition: none !important;
          }
        }

        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 10px;
        }

        .title {
          font-size: var(--fs-md);
          font-weight: 600;
          margin: 0;
          color: var(--text-on-dark);
        }

        .refresh-btn {
          width: 28px;
          height: 28px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: transparent;
          border: 1px solid transparent;
          border-radius: var(--r-sm);
          color: var(--muted);
          cursor: pointer;
          padding: 0;
          transition: background-color 150ms ease-out, color 150ms ease-out;
        }

        .refresh-btn:hover {
          background: var(--neutral-800);
          color: var(--text-on-dark);
        }

        .refresh-btn:focus-visible {
          outline: 2px solid var(--brand-500);
          outline-offset: 1px;
        }

        .rows {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: var(--fs-sm);
          line-height: 1.45;
        }

        .row-label {
          color: var(--muted);
          font-weight: 400;
        }

        .row-val {
          color: var(--text-on-dark);
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }

        .divider {
          height: 1px;
          background: var(--neutral-700);
          margin: 8px 0;
        }

        .profit-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: var(--fs-lg);
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }

        .profit-positive { color: var(--success-500); }
        .profit-negative { color: var(--danger-500); }

        .error-box {
          margin-top: 8px;
          padding: 6px 8px;
          border-radius: var(--r-sm);
          background: rgba(239, 68, 68, 0.14);
          border: 1px solid rgba(239, 68, 68, 0.35);
          color: #FCA5A5;
          font-size: var(--fs-xs);
          line-height: 1.35;
        }

        .footer {
          margin-top: 10px;
          font-size: var(--fs-xs);
          color: var(--muted);
          line-height: 1.35;
        }

        .skeleton-wrap {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 4px 0;
        }

        .skeleton-bar {
          height: 14px;
          border-radius: 4px;
          background: linear-gradient(90deg, var(--neutral-800) 25%, var(--neutral-700) 50%, var(--neutral-800) 75%);
          background-size: 200% 100%;
          animation: shimmer 1s infinite linear;
        }

        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      </style>

      <aside class="card" id="overlay-card" aria-label="Meesho Profit and CRR Overlay">
        <div class="header">
          <h2 class="title">Profit &amp; CRR</h2>
          <div style="display:flex;align-items:center;gap:4px;">
            <button type="button" class="refresh-btn" id="refresh-btn" aria-label="Refresh profit calculation" title="Refresh">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36"></path>
                <polyline points="21 3 21 9 15 9"></polyline>
              </svg>
            </button>
            <button type="button" class="refresh-btn" id="collapse-btn" aria-label="Collapse profit overlay" title="Collapse">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9"></polyline>
              </svg>
            </button>
          </div>
        </div>
        <div id="overlay-body"></div>
        <div class="footer">Read-only • Panel data • Not official</div>
      </aside>
    `;

    const cardEl = shadowRoot.getElementById('overlay-card');
    const refreshBtn = shadowRoot.getElementById('refresh-btn');
    const collapseBtn = shadowRoot.getElementById('collapse-btn');

    refreshBtn.addEventListener('click', () => {
      updateOverlay();
    });
    collapseBtn.addEventListener('click', () => {
      const isCollapsed = cardEl.classList.toggle('collapsed');
      collapseBtn.setAttribute(
        'aria-label',
        isCollapsed ? 'Expand profit overlay' : 'Collapse profit overlay'
      );
    });

    (document.body || document.documentElement).appendChild(host);
  }

  function formatInr(val) {
    const num = Number(val) || 0;
    const sign = num < 0 ? '-' : '';
    return `${sign}₹${Math.abs(num).toFixed(2)}`;
  }

  function renderSkeleton() {
    if (!shadowRoot) return;
    const body = shadowRoot.getElementById('overlay-body');
    body.innerHTML = `
      <div class="skeleton-wrap" aria-busy="true" aria-label="Reading panel figures">
        <div class="skeleton-bar" style="width: 100%"></div>
        <div class="skeleton-bar" style="width: 85%"></div>
        <div class="skeleton-bar" style="width: 92%"></div>
        <div class="skeleton-bar" style="width: 78%"></div>
      </div>
    `;
  }

  function renderData(data, errorMsg = '', meta = {}) {
    if (!shadowRoot) return;
    const body = shadowRoot.getElementById('overlay-body');
    const isPositive = data.profit >= 0;
    const profitClass = isPositive ? 'profit-positive' : 'profit-negative';

    const feesAndTax = (data.commission || 0) + (data.gstOnFees || 0) + (data.tds || 0) + (data.tcs || 0);
    const costAndPkg = (data.productCost || 0) + (data.packagingCost || 0);
    const settlementVal = data.expectedSettlement ?? 0;

    const metaRows = [];
    if (meta.sellerName) {
      metaRows.push(`<div class="row"><span class="row-label">Seller</span><span class="row-val">${escapeHtml(meta.sellerName)}</span></div>`);
    }
    if (meta.category) {
      metaRows.push(`<div class="row"><span class="row-label">Category</span><span class="row-val">${escapeHtml(meta.category)}</span></div>`);
    }
    if (meta.productId) {
      metaRows.push(`<div class="row"><span class="row-label">Product ID</span><span class="row-val">${escapeHtml(meta.productId)}</span></div>`);
    }
    if (meta.rating || meta.ratingCount) {
      const rTxt = `${meta.rating || '—'} ★${meta.ratingCount ? ` (${Number(meta.ratingCount).toLocaleString('en-IN')})` : ''}`;
      metaRows.push(`<div class="row"><span class="row-label">Rating</span><span class="row-val">${escapeHtml(rTxt)}</span></div>`);
    }

    const isSupplierPanel = window.location.hostname === 'supplier.meesho.com';
    const hasPrice = Number(data.sellingPrice) > 0;

    if (!isSupplierPanel) {
      const estDaily =
        meta.ratingCount > 0 ? `~${Math.max(1, Math.round((meta.ratingCount * 10) / 180))}/day` : 'N/A';
      const hasLiveShip = meta.shippingCharges != null && meta.shippingCharges > 0;
      const hasZeroShip = meta.shippingCharges === 0 || meta.shippingShowFree || /free delivery/i.test(document.body?.innerText || '');
      const shipText = hasLiveShip
        ? formatInr(meta.shippingCharges)
        : hasZeroShip
          ? 'Free (₹0)'
          : 'N/A';
      const sellerCostVal =
        meta.sellerCost != null
          ? meta.sellerCost
          : hasPrice && hasLiveShip
            ? Math.max(0, data.sellingPrice - meta.shippingCharges)
            : null;
      const createdTxt = meta.createdAt ? formatCompactDate(meta.createdAt) : 'N/A';
      const qualityTxt = meta.qualityScore != null ? `${meta.qualityScore}%` : 'N/A';

      const src = meta.sources || {};
      const publicRows = [
        ['Category', meta.category || 'N/A', meta.category ? (src.category || 'Page') : 'N/A'],
        ['Created', createdTxt, createdTxt !== 'N/A' ? 'Embedded' : 'N/A'],
        ['Price', hasPrice ? formatInr(data.sellingPrice) : 'N/A', hasPrice ? 'Page' : 'N/A'],
        ['Shipping', shipText, shipText !== 'N/A' ? (hasLiveShip ? 'Embedded' : 'Page') : 'N/A'],
        ['Seller Cost', sellerCostVal != null ? formatInr(sellerCostVal) : 'N/A', sellerCostVal != null ? 'Embedded' : 'N/A'],
        ['Seller Name', meta.sellerName || 'N/A', meta.sellerName ? (src.sellerName || 'Page') : 'N/A'],
        ['State', meta.stateCode || 'N/A', meta.stateCode ? 'Embedded' : 'N/A'],
        ['Product ID', meta.productId || 'N/A', meta.productId ? (src.productId || 'Page') : 'N/A'],
        ['Quality Score', qualityTxt, qualityTxt !== 'N/A' ? 'Embedded' : 'N/A'],
        [
          'Rating',
          meta.rating || meta.ratingCount
            ? `${meta.rating || 'N/A'} ★${meta.ratingCount ? ` (${Number(meta.ratingCount).toLocaleString('en-IN')})` : ''}`
            : 'N/A',
          meta.rating || meta.ratingCount ? (src.rating || 'Page') : 'N/A',
        ],
        ['Est. Daily', estDaily, estDaily !== 'N/A' ? 'Est.' : 'N/A'],
      ];

      const foundCount = publicRows.filter(([, v]) => v !== 'N/A').length;

      body.innerHTML = `
        <div class="rows">
          ${publicRows
            .map(
              ([lbl, val, tag]) =>
                `<div class="row"><span class="row-label">${escapeHtml(lbl)}${currentDebugMode ? ` <small style="opacity:.65">[${escapeHtml(tag)}]</small>` : ''}</span><span class="row-val">${escapeHtml(val)}</span></div>`
            )
            .join('')}
        </div>
        ${currentDebugMode ? `<div class="divider"></div><div class="row"><span class="row-label">Debug Status</span><span class="row-val">${foundCount}/${publicRows.length} Found</span></div>` : ''}
        ${errorMsg ? `<div class="error-box" role="alert">${errorMsg}</div>` : ''}
      `;
      return;
    }

    body.innerHTML = `
      ${metaRows.length ? `<div class="rows">${metaRows.join('')}</div><div class="divider"></div>` : ''}
      <div class="rows">
        <div class="row"><span class="row-label">Selling (Panel)</span><span class="row-val">${hasPrice ? formatInr(data.sellingPrice) : 'N/A'}</span></div>
        <div class="row"><span class="row-label">Shipping (Panel)</span><span class="row-val">${formatInr(data.shipping)}</span></div>
        <div class="row"><span class="row-label">Settlement (Est.)</span><span class="row-val">${hasPrice ? formatInr(settlementVal) : 'N/A'}</span></div>
        <div class="row"><span class="row-label">Cost + Pkg (Config)</span><span class="row-val">${formatInr(costAndPkg)}</span></div>
        <div class="row"><span class="row-label">GST on Fees (${data.gstPct}%)</span><span class="row-val">${hasPrice ? formatInr(feesAndTax) : 'N/A'}</span></div>
        <div class="row"><span class="row-label">RTO ${data.rtoPct}% + CRR ${data.crrPct}%</span><span class="row-val">${hasPrice ? formatInr(data.expectedReturnLoss) : 'N/A'}</span></div>
      </div>
      <div class="divider"></div>
      <div class="profit-row" role="status" aria-live="polite">
        <span>Profit (Est.)</span>
        <span class="${hasPrice ? profitClass : ''}">${hasPrice ? `${formatInr(data.profit)} (${Number(data.marginPct).toFixed(1)}%)` : 'N/A'}</span>
      </div>
      ${errorMsg ? `<div class="error-box" role="alert">${errorMsg}</div>` : ''}
    `;
  }

  function renderError(errorMsg) {
    if (!shadowRoot) return;
    const body = shadowRoot.getElementById('overlay-body');
    body.innerHTML = `
      <div class="error-box" role="alert">
        ${errorMsg}
      </div>
    `;
  }

  const INLINE_ATTR = 'data-msa-inline';

  /**
   * Passively reads Meesho's already-loaded __NEXT_DATA__ script tag (zero network calls)
   * and builds a lookup map keyed by product_id / catalog id.
   */
  function extractNextDataCatalogMap() {
    const map = new Map();
    try {
      const walk = (node, depth = 0) => {
        if (!node || typeof node !== 'object' || depth > 24) return;
        if (Array.isArray(node)) {
          for (const item of node) walk(item, depth + 1);
          return;
        }
        if (
          (node.product_id || node.id || node.catalog_id || node.hero_pid) &&
          (node.min_catalog_price || node.min_product_price || node.price)
        ) {
          const entry = {
            id: node.id || node.catalog_id || node.hero_pid || node.product_id,
            productId: String(node.product_id || node.id || ''),
            name: String(node.name || node.title || '').trim(),
            subCategory: String(node.sub_sub_category_name || node.category_name || '').trim(),
            price: Number(node.min_catalog_price ?? node.min_product_price ?? node.price ?? 0) || 0,
            mrp: Number(node.original_price ?? node.mrp ?? 0) || 0,
            rating: Number(node.catalog_reviews_summary?.average_rating ?? node.rating ?? 0) || 0,
            ratingCount: Number(node.catalog_reviews_summary?.rating_count ?? node.ratingCount ?? 0) || 0,
            reviewCount: Number(node.catalog_reviews_summary?.review_count ?? node.reviewsCount ?? 0) || 0,
            stateCode: String(node.state_code || node.stateCode || '').trim(),
            supplierName: String(node.supplier_name || node.seller_name || '').trim(),
            createdAt: String(node.created || node.created_at || '').trim(),
            qualityScore: node.quality_score != null ? Number(node.quality_score) : null,
            shippingCharges:
              node.shipping && node.shipping.charges != null ? Number(node.shipping.charges) : null,
            shippingShowFree: Boolean(node.shipping?.show_free_delivery),
            sellerCost: node.seller_cost != null ? Number(node.seller_cost) : null,
            _origin: 'Embedded',
          };
          if (entry.productId) map.set(entry.productId.toLowerCase(), entry);
          if (entry.id) map.set(String(entry.id).toLowerCase(), entry);
        }
        for (const key of Object.keys(node)) {
          walk(node[key], depth + 1);
        }
      };

      const nextEl = document.getElementById('__NEXT_DATA__');
      if (nextEl && nextEl.textContent) {
        walk(JSON.parse(nextEl.textContent));
      }
      const jsonScripts = document.querySelectorAll('script[type="application/json"]');
      for (const s of jsonScripts) {
        if (s === nextEl || !s.textContent || s.textContent.length < 50) continue;
        try {
          walk(JSON.parse(s.textContent));
        } catch {
          // Ignore invalid JSON script
        }
      }
    } catch {
      // Ignore parse errors on non-Next pages
    }
    return map;
  }

  function formatCompactDate(raw) {
    if (!raw) return '—';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
    return d.toLocaleDateString('en-IN');
  }

  const backendMetaMap = new Map();
  let lastEnrichQuery = '';

  function requestBackendEnrichment(shippingSlab) {
    const slug = (window.location.pathname.split('/').filter(Boolean)[0] || 'all').replace(/-/g, ' ');
    const query = slug === 'p' ? 'All Categories (Overall Top)' : slug;
    if (lastEnrichQuery === query) return;
    lastEnrichQuery = query;

    try {
      chrome.runtime.sendMessage({ type: 'ENRICH_CATALOG', category: query }, (res) => {
        if (chrome.runtime.lastError || !res || !res.ok || !Array.isArray(res.sellers)) return;
        let added = 0;
        for (const s of res.sellers) {
          const url = String(s.productUrl || '');
          const m = url.match(/\/p\/([a-z0-9]+)/i);
          if (m) {
            backendMetaMap.set(m[1].toLowerCase(), { ...s, _origin: 'Est.' });
            added++;
          }
        }
        if (added > 0) {
          document.querySelectorAll(`[${INLINE_ATTR}="1"]`).forEach((el) => el.remove());
          renderInlineCatalogCards(shippingSlab, currentDebugMode);
        }
      });
    } catch {
      // Ignore if extension context invalidated
    }
  }

  let currentDebugMode = false;

  /**
   * Renders read-only inline analytics cards below product cards on meesho.com listing/category pages.
   */
  function renderInlineCatalogCards(shippingSlab = 70, debugMode = false) {
    currentDebugMode = Boolean(debugMode);
    const host = window.location.hostname;
    if (host !== 'www.meesho.com' && host !== 'meesho.com') return;

    requestBackendEnrichment(shippingSlab);

    const nextMap = extractNextDataCatalogMap();
    const links = Array.from(document.querySelectorAll('a[href*="/p/"]'));
    if (!links.length) return;

    for (const anchor of links) {
      try {
        let cardEl = anchor;
        let imgEl = cardEl.querySelector('img');
        let cardText = (cardEl.textContent || '').trim();

        // Walk up up to 4 levels if anchor only wraps the image or title
        for (let up = 0; up < 4 && (!imgEl || !/₹\s*\d+/.test(cardText)); up++) {
          const parent = cardEl.parentElement;
          if (!parent || parent === document.body) break;
          const uniqueLinks = new Set(
            Array.from(parent.querySelectorAll('a[href*="/p/"]')).map((a) =>
              (a.getAttribute('href') || '').split('?')[0]
            )
          );
          if (uniqueLinks.size > 1) break;
          cardEl = parent;
          imgEl = cardEl.querySelector('img');
          cardText = (cardEl.textContent || '').trim();
        }

        if (cardEl.querySelector(`[${INLINE_ATTR}="1"]`)) continue;
        if (!imgEl || !cardText || !/₹\s*\d+/.test(cardText)) continue;

        const href = anchor.getAttribute('href') || '';
        const pidMatch = href.match(/\/p\/([a-z0-9]+)/i);
        const pid = pidMatch ? pidMatch[1].toLowerCase() : '';

        const imgSrc = imgEl.getAttribute('src') || '';
        const imgCatMatch = imgSrc.match(/\/(?:catalogs|products)\/(\d+)\//i);
        const domNumericId = imgCatMatch ? imgCatMatch[1] : '';

        const meta =
          (pid && (nextMap.get(pid) || backendMetaMap.get(pid))) ||
          (domNumericId && nextMap.get(domNumericId)) ||
          null;

        const priceMatch = cardText.match(/₹\s*([\d,]+)/);
        const domPrice = priceMatch ? Number(priceMatch[1].replace(/,/g, '')) : 0;
        const price = meta?.price || meta?.minPrice || domPrice;
        if (!price) continue;

        const ratingCountMatch = cardText.match(/(\d[\d,]*)\s*(?:Ratings?|Reviews?)/i);
        const domRatingCount = ratingCountMatch ? Number(ratingCountMatch[1].replace(/,/g, '')) : 0;
        const ratingCount = meta?.ratingCount || domRatingCount;

        const hasLiveShipping = meta?.shippingCharges != null && meta.shippingCharges > 0;
        const shippingText = hasLiveShipping
          ? `₹${meta.shippingCharges.toFixed(2)}`
          : meta?.shippingShowFree || /free delivery/i.test(cardText)
            ? 'Free (₹0)'
            : 'N/A';
        const shippingSource = hasLiveShipping
          ? 'Embedded'
          : shippingText !== 'N/A'
            ? 'Page'
            : 'N/A';

        const sellerCostVal =
          meta?.sellerCost != null
            ? meta.sellerCost
            : hasLiveShipping && price > 0
              ? Math.max(0, price - meta.shippingCharges)
              : null;

        const estDailyOrders =
          meta?.estDailyOrders ??
          (ratingCount > 0 ? Math.max(1, Math.round((ratingCount * 10) / 180)) : 0);

        const categoryLabel = meta?.subCategory || 'N/A';
        const displayId = meta?.id || domNumericId || (pid ? pid.toUpperCase() : 'N/A');
        const stateText = meta?.stateCode || 'N/A';
        const sellerText = meta?.supplierName || 'N/A';
        const createdText = meta?.createdAt ? formatCompactDate(meta.createdAt) : 'N/A';
        const qualityText = meta?.qualityScore != null ? `${meta.qualityScore}%` : 'N/A';
        const dataOrigin = meta?._origin || (meta ? 'Cache/NEXT' : 'DOM');

        const hostEl = document.createElement('div');
        hostEl.setAttribute(INLINE_ATTR, '1');
        hostEl.style.display = 'block';
        hostEl.style.marginTop = '8px';

        const sr = hostEl.attachShadow({ mode: 'open' });
        sr.innerHTML = `
          <style>
            .msa-box {
              font-family: Inter, system-ui, -apple-system, sans-serif;
              background: #F8FAFC;
              border: 1px solid #E2E8F0;
              border-radius: 10px;
              padding: 9px 10px;
              color: #0F172A;
              font-size: 11px;
              line-height: 1.35;
              font-variant-numeric: tabular-nums;
            }
            .msa-head {
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 6px;
              margin-bottom: 7px;
              padding-bottom: 6px;
              border-bottom: 1px solid #E2E8F0;
            }
            .msa-cat {
              display: inline-flex;
              align-items: center;
              gap: 4px;
              color: #0F766E;
              font-weight: 600;
              font-size: 11px;
              max-width: 155px;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }
            .msa-est {
              background: #FFFBEB;
              color: #B45309;
              border: 1px solid rgba(180, 83, 9, 0.28);
              border-radius: 999px;
              padding: 1px 6px;
              font-size: 9.5px;
              font-weight: 600;
            }
            .msa-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 6px 8px;
            }
            .msa-lbl {
              display: block;
              font-size: 9px;
              text-transform: uppercase;
              letter-spacing: 0.03em;
              color: #64748B;
              margin-bottom: 1px;
            }
            .msa-val {
              font-weight: 600;
              color: #0F172A;
              font-size: 11.5px;
            }
            .msa-ship {
              display: inline-block;
              background: #DBEAFE;
              color: #1D4ED8;
              padding: 1px 6px;
              border-radius: 4px;
              font-weight: 600;
              font-size: 11px;
            }
            .msa-net {
              color: #15803D;
              font-weight: 700;
              font-size: 11.5px;
            }
            .msa-foot {
              margin-top: 7px;
              padding-top: 5px;
              border-top: 1px dashed #E2E8F0;
              font-size: 9.5px;
              color: #64748B;
              display: flex;
              justify-content: space-between;
            }
          </style>
          <div class="msa-box">
            <div class="msa-head">
              <span class="msa-cat" title="${escapeHtml(categoryLabel)}">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>
                <span>${escapeHtml(categoryLabel)}</span>
              </span>
              <span class="msa-est">${currentDebugMode ? escapeHtml(dataOrigin) : escapeHtml(shippingSource)}</span>
            </div>
            <div class="msa-grid">
              <div><span class="msa-lbl">Created</span><span class="msa-val">${escapeHtml(createdText)}</span></div>
              <div><span class="msa-lbl">Price</span><span class="msa-val">₹${price.toFixed(2)}</span></div>
              <div><span class="msa-lbl">Shipping</span><span class="msa-ship">${escapeHtml(shippingText)}</span></div>
              <div><span class="msa-lbl">Seller Cost</span><span class="msa-net">${sellerCostVal != null ? `₹${sellerCostVal.toFixed(2)}` : 'N/A'}</span></div>
              <div><span class="msa-lbl">Seller Name</span><span class="msa-val">${escapeHtml(sellerText)}</span></div>
              <div><span class="msa-lbl">State</span><span class="msa-val">${escapeHtml(stateText)}</span></div>
              <div><span class="msa-lbl">Product ID</span><span class="msa-val">${escapeHtml(String(displayId))}</span></div>
              <div><span class="msa-lbl">Est. Daily</span><span class="msa-val">${estDailyOrders > 0 ? `~${estDailyOrders}/day` : 'N/A'}</span></div>
              <div><span class="msa-lbl">Quality Score</span><span class="msa-val">${escapeHtml(qualityText)}</span></div>
            </div>
            <div class="msa-foot">
              <span>${currentDebugMode ? `Src: ${escapeHtml(dataOrigin)} • Ship: ${escapeHtml(shippingSource)}` : `Read-only • ${escapeHtml(shippingSource)}`}</span>
            </div>
          </div>
        `;
        hostEl.style.width = '100%';
        hostEl.style.boxSizing = 'border-box';
        const priceEl = Array.from(cardEl.querySelectorAll('h5, h4, span, p, div')).find(
          (el) => el.children.length <= 1 && /^₹\s*\d/.test((el.textContent || '').trim())
        );
        if (priceEl && priceEl.parentElement && priceEl.parentElement !== cardEl) {
          priceEl.parentElement.insertAdjacentElement('afterend', hostEl);
        } else {
          cardEl.appendChild(hostEl);
        }
      } catch {
        // Skip malformed card without breaking other cards
      }
    }
  }

  /**
   * Deterministic local profit fallback if backend is offline or slow.
   */
  function computeLocalProfit(panelData, settings) {
    const sellingPrice = Number(panelData.sellingPrice) || 0;
    const shipping = Number(panelData.shipping) || 0;
    const reverseShipping = Number(panelData.reverseShipping) || shipping;
    const productCost = Number(settings.productCost) || 0;
    const packagingCost = Number(settings.packagingCost) || 0;
    const commissionPct = Number(settings.commissionPct) || 0;
    const gstPct = Number(settings.gstPct) || 18;
    const tdsPct = Number(settings.tdsPct) || 0;
    const tcsPct = Number(settings.tcsPct) || 0;
    const adSpend = Number(settings.adSpend) || 0;
    const rtoPct = Number(settings.rtoPct) || 15;
    const crrPct = Number(settings.crrPct) || 5;

    const commission = (sellingPrice * commissionPct) / 100;
    const gstOnFees = ((commission + shipping) * gstPct) / 100;
    const tds = (sellingPrice * tdsPct) / 100;
    const tcs = (sellingPrice * tcsPct) / 100;
    const expectedReturnLoss =
      ((rtoPct + crrPct) / 100) * (shipping + reverseShipping + packagingCost);
    const expectedSettlement = Math.max(
      0,
      sellingPrice - shipping - commission - gstOnFees - tds - tcs
    );
    const profit =
      sellingPrice -
      productCost -
      packagingCost -
      shipping -
      commission -
      gstOnFees -
      tds -
      tcs -
      adSpend -
      expectedReturnLoss;
    const marginPct = sellingPrice > 0 ? (profit / sellingPrice) * 100 : 0;

    return {
      sellingPrice,
      shipping,
      productCost,
      packagingCost,
      commissionPct,
      commission,
      gstPct,
      gstOnFees,
      tds,
      tcs,
      adSpend,
      rtoPct,
      crrPct,
      expectedReturnLoss,
      expectedSettlement,
      profit,
      marginPct,
    };
  }

  function isContextValid() {
    try {
      return Boolean(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
    } catch {
      return false;
    }
  }

  /**
   * Reads panel figures and requests deterministic profit calculation from backend.
   */
  function updateOverlay() {
    if (isRefreshing || !isContextValid()) return;

    const hostName = window.location.hostname;
    const isPublicCatalogListing =
      (hostName === 'www.meesho.com' || hostName === 'meesho.com') &&
      !/\/p\//.test(window.location.pathname);

    const existingHost = document.getElementById(OVERLAY_HOST_ID);
    if (isPublicCatalogListing) {
      if (existingHost) existingHost.style.display = 'none';
      try {
        chrome.storage.sync.get({ shippingSlab: 70, debugMode: false }, (items) => {
          if (!isContextValid()) return;
          renderInlineCatalogCards(Number(items.shippingSlab) || 70, Boolean(items.debugMode));
        });
      } catch {
        renderInlineCatalogCards(70, false);
      }
      return;
    }

    if (existingHost) existingHost.style.display = 'block';
    ensureOverlay();

    const defaults = {
      productCost: 150,
      packagingCost: 15,
      commissionPct: 0,
      gstPct: 18,
      tdsPct: 0,
      tcsPct: 0,
      adSpend: 0,
      rtoPct: 15,
      crrPct: 5,
      shippingSlab: 70,
      debugMode: false,
    };

    try {
      chrome.storage.sync.get(defaults, (items) => {
        if (!isContextValid()) return;
        const slab = Number(items.shippingSlab) || 70;
        try {
          renderInlineCatalogCards(slab, Boolean(items.debugMode));
        } catch {
          // Never block overlay on inline card error
        }

        try {
          const panelData = readPanelData();
          if (
            (hostName === 'www.meesho.com' || hostName === 'meesho.com') &&
            (!panelData.shipping || panelData.shipping === 0)
          ) {
            panelData.shipping = slab;
          }

          // Render immediately (0ms) so overlay never gets stuck on loading skeleton
          renderData(computeLocalProfit(panelData, items), '', panelData);

          if (isRefreshing || !isContextValid()) return;
          isRefreshing = true;

          chrome.runtime.sendMessage(
            { type: 'CALCULATE_PROFIT', payload: panelData },
            (response) => {
              isRefreshing = false;
              if (!chrome.runtime.lastError && response && response.ok && response.data) {
                renderData(response.data, '', panelData);
              }
            }
          );
        } catch {
          isRefreshing = false;
        }
      });
    } catch {
      isRefreshing = false;
    }
  }

  let scrollTimer = null;
  window.addEventListener(
    'scroll',
    () => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        if (!isContextValid()) return;
        try {
          chrome.storage.sync.get({ shippingSlab: 70, debugMode: false }, (items) => {
            renderInlineCatalogCards(Number(items.shippingSlab) || 70, Boolean(items.debugMode));
          });
        } catch {
          // Ignore
        }
      }, 400);
    },
    { passive: true }
  );

  function scheduleUpdate() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(updateOverlay, CONFIG.debounceMs);
  }

  // Initial render (within 2s)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(updateOverlay, 300));
  } else {
    setTimeout(updateOverlay, 300);
  }

  // Debounced DOM observer (1.5s) — ignores mutations inside our own overlay host or inline cards
  const observer = new MutationObserver((mutations) => {
    const relevant = mutations.some((m) => {
      const target = m.target;
      return !(
        target instanceof Element &&
        (target.closest(`#${OVERLAY_HOST_ID}`) || target.closest(`[${INLINE_ATTR}="1"]`))
      );
    });
    if (relevant) {
      scheduleUpdate();
    }
  });

  if (document.body) {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  // Recalculate immediately if user changes settings in popup
  chrome.storage.onChanged.addListener((_changes, areaName) => {
    if (areaName === 'sync') {
      updateOverlay();
    }
  });
})();
