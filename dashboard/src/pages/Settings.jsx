import React, { useState, useEffect } from 'react';
import { Save, ShieldCheck, KeyRound, Sliders, Globe, Smartphone, RefreshCw } from 'lucide-react';
import QRCode from 'qrcode';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';

export function Settings({
  backendUrl,
  apiKey,
  onSaveConnection,
  onToast,
}) {
  const [syncToken, setSyncToken] = useState(() => localStorage.getItem('meesho_sync_token') || '');
  const [pairingCode, setPairingCode] = useState(() => localStorage.getItem('meesho_pairing_code') || '');
  const [joinCode, setJoinCode] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [syncing, setSyncing] = useState(false);

  const [form, setForm] = useState({
    backendUrl: backendUrl || 'http://localhost:8787',
    apiKey: apiKey || '',
    gstPct: Number(localStorage.getItem('meesho_gst_pct') ?? 18),
    rtoPct: Number(localStorage.getItem('meesho_rto_pct') ?? 15),
    shippingSlab: Number(localStorage.getItem('meesho_shipping_slab') ?? 70),
    packagingCost: Number(localStorage.getItem('meesho_packaging_cost') ?? 15),
    aiProvider: localStorage.getItem('meesho_ai_provider') || 'gemini',
    aiKey: localStorage.getItem('meesho_ai_key') || '',
    scraperProvider: localStorage.getItem('meesho_scraper_provider') || 'apify',
    scraperKey: localStorage.getItem('meesho_scraper_key') || '',
    apifyActor: localStorage.getItem('meesho_apify_actor') || 'krazee_kaushik~meesho-search-results-scraper',
    refreshCadenceHours: Number(
      localStorage.getItem('meesho_refresh_cadence_hours') ?? 24
    ),
  });

  useEffect(() => {
    if (!pairingCode) {
      setQrDataUrl('');
      return;
    }
    const payload = `${window.location.origin}/?pair=${pairingCode}`;
    QRCode.toDataURL(payload, { width: 140, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [pairingCode]);

  const baseUrl = form.backendUrl.trim().replace(/\/+$/, '');

  const handleCreateOrRefreshSync = async () => {
    setSyncing(true);
    try {
      const endpoint = syncToken ? '/api/sync/pairing-code' : '/api/sync/session';
      const headers = { 'Content-Type': 'application/json' };
      if (syncToken) headers['x-sync-token'] = syncToken;
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          settings: {
            gstPct: form.gstPct,
            rtoPct: form.rtoPct,
            shippingSlab: form.shippingSlab,
            packagingCost: form.packagingCost,
          },
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || 'Failed to generate pairing code.');
      }
      const nextToken = json.data.sessionToken || syncToken;
      const nextCode = json.data.pairingCode;
      localStorage.setItem('meesho_sync_token', nextToken);
      localStorage.setItem('meesho_pairing_code', nextCode);
      setSyncToken(nextToken);
      setPairingCode(nextCode);
      onToast({ variant: 'success', message: `Pairing code ready: ${nextCode}` });
    } catch (err) {
      onToast({ variant: 'error', message: err.message });
    } finally {
      setSyncing(false);
    }
  };

  const handleLinkByCode = async () => {
    if (!/^\d{6}$/.test(joinCode.trim())) {
      onToast({ variant: 'error', message: 'Enter a valid 6-digit pairing code.' });
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch(`${baseUrl}/api/sync/pair`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pairingCode: joinCode.trim() }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || 'Pairing failed.');
      }
      localStorage.setItem('meesho_sync_token', json.data.sessionToken);
      setSyncToken(json.data.sessionToken);
      if (json.data.settings) {
        setForm((p) => ({ ...p, ...json.data.settings }));
      }
      setJoinCode('');
      onToast({ variant: 'success', message: 'Device linked and settings synced.' });
    } catch (err) {
      onToast({ variant: 'error', message: err.message });
    } finally {
      setSyncing(false);
    }
  };

  const handleField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.backendUrl.trim() || !/^https?:\/\//i.test(form.backendUrl.trim())) {
      onToast({
        variant: 'error',
        message: 'Backend URL must start with http:// or https://',
      });
      return;
    }

    const cadence = Math.max(24, Number(form.refreshCadenceHours) || 24);

    localStorage.setItem('meesho_gst_pct', String(Number(form.gstPct) || 18));
    localStorage.setItem('meesho_rto_pct', String(Number(form.rtoPct) || 15));
    localStorage.setItem('meesho_shipping_slab', String(Number(form.shippingSlab) || 70));
    localStorage.setItem('meesho_packaging_cost', String(Number(form.packagingCost) || 15));
    localStorage.setItem('meesho_ai_provider', form.aiProvider);
    localStorage.setItem('meesho_ai_key', form.aiKey.trim());
    localStorage.setItem('meesho_scraper_provider', form.scraperProvider);
    localStorage.setItem('meesho_scraper_key', form.scraperKey.trim());
    localStorage.setItem('meesho_apify_actor', form.apifyActor.trim());
    localStorage.setItem('meesho_refresh_cadence_hours', String(cadence));

    onSaveConnection({
      backendUrl: form.backendUrl.trim().replace(/\/+$/, ''),
      apiKey: form.apiKey.trim(),
    });

    onToast({ variant: 'success', message: 'All settings saved.' });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      {/* Connect Devices (Extension <-> Mobile PWA) */}
      <Card>
        <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-brand-600" />
            <h2 className="text-[14px] font-semibold text-neutral-900">
              Connect Devices (Desktop Extension &amp; Mobile PWA)
            </h2>
          </div>
          <Badge variant={syncToken ? 'success' : 'neutral'}>
            {syncToken ? 'Session Linked' : 'Not Linked'}
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-7 space-y-3">
            <p className="text-xs text-neutral-700">
              Generate a 6-digit pairing code to sync settings and saved products between your Desktop Chrome Extension and Mobile PWA via the backend.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={syncing}
                onClick={handleCreateOrRefreshSync}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-sm bg-brand-600 text-white text-xs font-medium hover:bg-brand-500 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {pairingCode ? 'New 6-Digit Code' : 'Generate Pairing Code'}
              </button>
              {pairingCode && (
                <span className="h-9 px-3 rounded-sm bg-neutral-100 border border-neutral-200 font-mono text-sm font-semibold text-neutral-900 inline-flex items-center">
                  {pairingCode}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Enter 6-digit code from another device"
                className="h-9 px-3 rounded-sm border border-neutral-200 text-sm flex-1"
              />
              <button
                type="button"
                disabled={syncing}
                onClick={handleLinkByCode}
                className="h-9 px-3.5 rounded-sm border border-neutral-300 bg-white text-xs font-medium text-neutral-900 hover:bg-neutral-100"
              >
                Link Device
              </button>
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col items-center justify-center p-3 rounded-md bg-neutral-50 border border-neutral-200 min-h-[140px]">
            {qrDataUrl ? (
              <>
                <img src={qrDataUrl} alt="Device pairing QR code" className="w-28 h-28" />
                <span className="text-[11px] text-muted mt-1">Scan on Mobile PWA</span>
              </>
            ) : (
              <span className="text-xs text-muted text-center">
                Click &ldquo;Generate Pairing Code&rdquo; to display QR
              </span>
            )}
          </div>
        </div>
      </Card>

      {/* Rule-based Fee & Shipping Defaults */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-brand-600" />
            <h2 className="text-lg font-semibold text-neutral-900">
              GST, Shipping &amp; RTO Defaults
            </h2>
          </div>
          <Badge variant="brand">Rule Engine</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              GST on Fees (%)
            </span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={form.gstPct}
              onChange={handleField('gstPct')}
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Default Shipping Slab (₹)
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={form.shippingSlab}
              onChange={handleField('shippingSlab')}
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Default Packaging (₹)
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={form.packagingCost}
              onChange={handleField('packagingCost')}
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Default RTO Risk (%)
            </span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={form.rtoPct}
              onChange={handleField('rtoPct')}
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </label>
        </div>
      </Card>

      {/* AI & Scraper Keys */}
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <KeyRound className="w-5 h-5 text-brand-600" />
          <h2 className="text-lg font-semibold text-neutral-900">
            AI &amp; Competitor Data Providers
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              AI Provider (Listing Copy Only)
            </span>
            <select
              value={form.aiProvider}
              onChange={handleField('aiProvider')}
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="gemini">Google Gemini</option>
              <option value="groq">Groq (Llama 3.3)</option>
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              AI API Key
            </span>
            <input
              type="password"
              value={form.aiKey}
              onChange={handleField('aiKey')}
              placeholder="Gemini or Groq API key"
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Scraper Provider (Backend-Only)
            </span>
            <select
              value={form.scraperProvider}
              onChange={handleField('scraperProvider')}
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="apify">Apify</option>
              <option value="decodo">Decodo</option>
              <option value="brightdata">BrightData</option>
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Scraper API Key
            </span>
            <input
              type="password"
              value={form.scraperKey}
              onChange={handleField('scraperKey')}
              placeholder="Apify / Decodo / BrightData key"
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Apify Actor ID (if using Apify)
            </span>
            <input
              type="text"
              value={form.apifyActor}
              onChange={handleField('apifyActor')}
              placeholder="apify~web-scraper"
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Cache Refresh Cadence (min 24h)
            </span>
            <select
              value={form.refreshCadenceHours}
              onChange={handleField('refreshCadenceHours')}
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value={24}>Every 24 hours (minimum)</option>
              <option value={48}>Every 48 hours</option>
              <option value={72}>Every 72 hours</option>
            </select>
          </label>
        </div>
      </Card>

      {/* Backend Connection */}
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <Globe className="w-5 h-5 text-brand-600" />
          <h2 className="text-lg font-semibold text-neutral-900">
            Backend Connection
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Backend URL
            </span>
            <input
              type="url"
              value={form.backendUrl}
              onChange={handleField('backendUrl')}
              required
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Backend API Key (optional)
            </span>
            <input
              type="password"
              value={form.apiKey}
              onChange={handleField('apiKey')}
              placeholder="Matches backend .env API_KEY"
              className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </label>
        </div>

        <div className="mt-5 flex items-center justify-end">
          <button
            type="submit"
            className="h-9 px-4 inline-flex items-center gap-2 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <Save className="w-4 h-4" />
            Save All Settings
          </button>
        </div>
      </Card>

      {/* Compliance Notice */}
      <Card className="bg-neutral-50">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
          <div className="text-xs text-neutral-700 space-y-1">
            <div className="font-semibold text-neutral-900">
              Safety &amp; Compliance Notice
            </div>
            <p>
              Meesho Terms of Service (ToS) compliance is the operator&apos;s responsibility.
              The Chrome Extension is strictly read-only, AI is never used for money math,
              and Top Seller rankings are inferred from public signals (never official Meesho data).
            </p>
          </div>
        </div>
      </Card>
    </form>
  );
}
