/**
 * Background Service Worker — Meesho Seller Assistant (MV3)
 *
 * Responsibilities:
 * 1. Initialize default seller settings in chrome.storage.sync.
 * 2. Proxy read-only profit calculation requests from content.js to the local/configured backend.
 *
 * SAFETY RULE:
 * Never makes authenticated or write calls to Meesho.
 * Compliance Note: Meesho ToS compliance is the operator's responsibility.
 */

const DEFAULT_SETTINGS = {
  productCost: 150,
  packagingCost: 15,
  commissionPct: 0,
  gstPct: 18,
  tdsPct: 0,
  tcsPct: 0,
  adSpend: 0,
  rtoPct: 15,
  crrPct: 5,
  backendUrl: 'https://meesho-seller-backend.onrender.com',
  apiKey: '',
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(Object.keys(DEFAULT_SETTINGS), (existing) => {
    const toSet = {};
    for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
      if (existing[key] === undefined) {
        toSet[key] = val;
      }
    }
    if (Object.keys(toSet).length > 0) {
      chrome.storage.sync.set(toSet);
    }
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || (message.type !== 'CALCULATE_PROFIT' && message.type !== 'ENRICH_CATALOG')) {
    return false;
  }

  if (message.type === 'ENRICH_CATALOG') {
    (async () => {
      try {
        const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
        const baseUrl = (settings.backendUrl || DEFAULT_SETTINGS.backendUrl).replace(/\/+$/, '');
        const headers = {};
        if (settings.apiKey && settings.apiKey.trim()) {
          headers['x-api-key'] = settings.apiKey.trim();
        }
        const cat = encodeURIComponent(String(message.category || 'best seller').trim());
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        let response;
        try {
          response = await fetch(`${baseUrl}/api/top-sellers?category=${cat}&cacheOnly=true`, {
            headers,
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }
        const json = await response.json().catch(() => null);
        if (!response.ok || !json || !json.ok) {
          sendResponse({ ok: false, sellers: [] });
          return;
        }
        sendResponse({ ok: true, sellers: json.data?.sellers || [] });
      } catch {
        sendResponse({ ok: false, sellers: [] });
      }
    })();
    return true;
  }

  (async () => {
    try {
      const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
      const baseUrl = (settings.backendUrl || DEFAULT_SETTINGS.backendUrl).replace(/\/+$/, '');
      const headers = { 'Content-Type': 'application/json' };
      if (settings.apiKey && settings.apiKey.trim()) {
        headers['x-api-key'] = settings.apiKey.trim();
      }

      const payload = {
        ...message.payload,
        productCost: Number(settings.productCost) || 0,
        packagingCost: Number(settings.packagingCost) || 0,
        commissionPct: Number(settings.commissionPct) || 0,
        gstPct: Number(settings.gstPct) || 18,
        tdsPct: Number(settings.tdsPct) || 0,
        tcsPct: Number(settings.tcsPct) || 0,
        adSpend: Number(settings.adSpend) || 0,
        rtoPct: Number(settings.rtoPct) || 15,
        crrPct: Number(settings.crrPct) || 5,
      };

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      let response;
      try {
        response = await fetch(`${baseUrl}/api/profit`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      const json = await response.json().catch(() => null);
      if (!response.ok || !json || !json.ok) {
        const errMsg = (json && json.error) || `Backend HTTP ${response.status}`;
        sendResponse({ ok: false, error: errMsg });
        return;
      }

      sendResponse({ ok: true, data: json.data });
    } catch (err) {
      sendResponse({
        ok: false,
        error: err && err.message ? err.message : 'Unable to reach backend API.',
      });
    }
  })();

  return true; // Keep message channel open for async response
});
