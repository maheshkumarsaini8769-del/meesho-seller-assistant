const DEFAULTS = {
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
  tplHsn: '6204',
  tplGst: '5',
  tplWeight: '250',
  tplPacker: '',
  debugMode: false,
};

const form = document.getElementById('settings-form');
const saveBtn = document.getElementById('save-btn');
const errorMsg = document.getElementById('error-msg');

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.style.display = 'block';
}

function clearError() {
  errorMsg.textContent = '';
  errorMsg.style.display = 'none';
}

chrome.storage.sync.get(DEFAULTS, (items) => {
  if (chrome.runtime.lastError) {
    showError(`Failed to load settings: ${chrome.runtime.lastError.message}`);
    return;
  }
  document.getElementById('productCost').value = items.productCost;
  document.getElementById('packagingCost').value = items.packagingCost;
  document.getElementById('commissionPct').value = items.commissionPct;
  document.getElementById('gstPct').value = items.gstPct;
  document.getElementById('tdsPct').value = items.tdsPct;
  document.getElementById('tcsPct').value = items.tcsPct;
  document.getElementById('adSpend').value = items.adSpend;
  document.getElementById('rtoPct').value = items.rtoPct;
  document.getElementById('crrPct').value = items.crrPct;
  document.getElementById('backendUrl').value = items.backendUrl;
  document.getElementById('tplHsn').value = items.tplHsn || '';
  document.getElementById('tplGst').value = items.tplGst || '';
  document.getElementById('tplWeight').value = items.tplWeight || '';
  document.getElementById('tplPacker').value = items.tplPacker || '';
  const dbg = document.getElementById('debugMode');
  if (dbg) dbg.checked = Boolean(items.debugMode);
});

document.querySelectorAll('.copy-btn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const id = btn.getAttribute('data-copy');
    const input = document.getElementById(id);
    if (!input) return;
    try {
      await navigator.clipboard.writeText(String(input.value || ''));
      const prev = btn.textContent;
      btn.textContent = 'Copied';
      setTimeout(() => {
        btn.textContent = prev;
      }, 1000);
    } catch {
      showError('Clipboard copy failed.');
    }
  });
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  clearError();

  const productCost = Number(document.getElementById('productCost').value);
  const packagingCost = Number(document.getElementById('packagingCost').value);
  const commissionPct = Number(document.getElementById('commissionPct').value);
  const gstPct = Number(document.getElementById('gstPct').value);
  const tdsPct = Number(document.getElementById('tdsPct').value) || 0;
  const tcsPct = Number(document.getElementById('tcsPct').value) || 0;
  const adSpend = Number(document.getElementById('adSpend').value) || 0;
  const rtoPct = Number(document.getElementById('rtoPct').value);
  const crrPct = Number(document.getElementById('crrPct').value) || 0;
  const backendUrl = document.getElementById('backendUrl').value.trim().replace(/\/+$/, '');
  const tplHsn = document.getElementById('tplHsn').value.trim();
  const tplGst = document.getElementById('tplGst').value.trim();
  const tplWeight = document.getElementById('tplWeight').value.trim();
  const tplPacker = document.getElementById('tplPacker').value.trim();
  const debugMode = Boolean(document.getElementById('debugMode')?.checked);

  if (
    [productCost, packagingCost, commissionPct, gstPct, tdsPct, tcsPct, adSpend, rtoPct, crrPct].some(
      (v) => !Number.isFinite(v) || v < 0
    )
  ) {
    showError('All cost and fee fields must be 0 or greater.');
    return;
  }

  if (!backendUrl || !/^https?:\/\//i.test(backendUrl)) {
    showError('Backend URL must start with http:// or https://');
    return;
  }

  chrome.storage.sync.set(
    {
      productCost,
      packagingCost,
      commissionPct,
      gstPct,
      tdsPct,
      tcsPct,
      adSpend,
      rtoPct,
      crrPct,
      backendUrl,
      tplHsn,
      tplGst,
      tplWeight,
      tplPacker,
      debugMode,
    },
    () => {
      if (chrome.runtime.lastError) {
        showError(`Save failed: ${chrome.runtime.lastError.message}`);
        return;
      }
      saveBtn.innerHTML =
        '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Saved</span>';
      saveBtn.classList.add('saved');
      setTimeout(() => {
        saveBtn.textContent = 'Save';
        saveBtn.classList.remove('saved');
      }, 1200);
    }
  );
});

const pairBtn = document.getElementById('pair-btn');
const pairCodeEl = document.getElementById('pair-code');

if (pairBtn && pairCodeEl) {
  pairBtn.addEventListener('click', async () => {
    clearError();
    const backendUrl = document.getElementById('backendUrl').value.trim().replace(/\/+$/, '');
    try {
      const settings = await chrome.storage.sync.get(DEFAULTS);
      const res = await fetch(`${backendUrl}/api/sync/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || 'Failed to generate pairing code');
      }
      pairCodeEl.textContent = json.data.pairingCode;
      await chrome.storage.sync.set({ syncToken: json.data.sessionToken });
    } catch (err) {
      showError(err.message || 'Backend unreachable for pairing.');
    }
  });
}

const WEB_APP_URL = 'https://meesho-seller-dashboard.vercel.app';
document.querySelectorAll('.open-web-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const hash = btn.getAttribute('data-hash') || 'dashboard';
    chrome.tabs.create({ url: `${WEB_APP_URL}/#${hash}` });
  });
});

const rankBtn = document.getElementById('rank-btn');
const rankResultEl = document.getElementById('rank-result');
if (rankBtn && rankResultEl) {
  rankBtn.addEventListener('click', async () => {
    clearError();
    const keyword = (document.getElementById('rankKeyword')?.value || '').trim();
    const target = (document.getElementById('rankTarget')?.value || '').trim();
    if (!keyword) {
      showError('Enter a search keyword first.');
      return;
    }
    const backendUrl = (document.getElementById('backendUrl')?.value || DEFAULTS.backendUrl).trim().replace(/\/+$/, '');
    rankBtn.disabled = true;
    rankBtn.textContent = '...';
    try {
      const body = { keyword };
      if (/^\d+$/.test(target)) body.productId = target;
      else if (target) body.sellerName = target;
      const res = await fetch(`${backendUrl}/api/tools/find-my-product`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error((json && json.error) || 'Rank check failed');
      const d = json.data;
      rankResultEl.style.display = 'block';
      rankResultEl.textContent = d.found
        ? `Rank #${d.rank} (Page ${d.pageEstimate}) · Avg ₹${d.marketBenchmark?.avgPrice || 0}`
        : `Scanned ${d.totalScanned} results (Not in top ${d.totalScanned}) · Avg ₹${d.marketBenchmark?.avgPrice || 0}`;
    } catch (err) {
      showError(err.message || 'Rank check failed.');
    } finally {
      rankBtn.disabled = false;
      rankBtn.textContent = 'Check';
    }
  });
}

const quickAiBtn = document.getElementById('quick-ai-btn');
const quickAiResultEl = document.getElementById('quick-ai-result');
if (quickAiBtn && quickAiResultEl) {
  quickAiBtn.addEventListener('click', async () => {
    clearError();
    const question = (document.getElementById('quickAiQuestion')?.value || '').trim();
    if (!question) {
      showError('Enter a question for AI Assistant.');
      return;
    }
    const backendUrl = (document.getElementById('backendUrl')?.value || DEFAULTS.backendUrl).trim().replace(/\/+$/, '');
    quickAiBtn.disabled = true;
    quickAiBtn.textContent = '...';
    try {
      const res = await fetch(`${backendUrl}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, provider: 'gemini' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error((json && json.error) || 'AI request failed');
      quickAiResultEl.style.display = 'block';
      quickAiResultEl.textContent = json.data?.answer || 'No response.';
    } catch (err) {
      showError(err.message || 'AI request failed.');
    } finally {
      quickAiBtn.disabled = false;
      quickAiBtn.textContent = 'Ask';
    }
  });
}
