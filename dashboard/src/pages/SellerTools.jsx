import React, { useState } from 'react';
import {
  Scissors,
  ShieldAlert,
  Search,
  Camera,
  UploadCloud,
  Download,
  RefreshCw,
  Copy,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Tag,
  Plus,
  Trash2,
} from 'lucide-react';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';

const TABS = [
  { id: 'label-crop', label: 'Label Crop', icon: Scissors },
  { id: 'fake-scanner', label: 'Fake Order Scanner', icon: ShieldAlert },
  { id: 'find-product', label: 'Find My Product', icon: Search },
  { id: 'photo-listing', label: 'Photo to Listing', icon: Camera },
  { id: 'rate-card', label: 'SKU & Rate Card', icon: Tag },
];

const SCREEN_META = {
  'label-crop': {
    title: 'Label Crop',
    subtitle: 'Shipping label PDF upload karein, invoice cut karke Thermal (4×6") ya A4 (4 labels/page) print-ready PDF download karein.',
  },
  'fake-scanner': {
    title: 'Fake & High-RTO Order Scanner',
    subtitle: 'Dispatch se pehle high-risk, bulk-qty aur RTO-prone orders pakdein.',
  },
  'find-product': {
    title: 'Find My Product',
    subtitle: 'Buyer search keyword par apni product rank aur market price check karein.',
  },
  'photo-listing': {
    title: 'Photo to AI Listing',
    subtitle: 'Product photo upload karein aur 1 click me SEO Title, Description aur Keywords paayein.',
  },
  'rate-card': {
    title: 'SKU & Rate Card',
    subtitle: 'Apne SKU ki cost, packaging aur shipping save karke Break-Even aur Target Selling Price dekhein.',
  },
};

export function SellerTools({ backendUrl, apiKey, onToast, lockedTab = null }) {
  const baseUrl = backendUrl.replace(/\/+$/, '');
  const [activeTab, setActiveTab] = useState(lockedTab || 'label-crop');
  const currentTab = lockedTab || activeTab;

  // Label Crop state
  const [pdfFile, setPdfFile] = useState(null);
  const [marketplace, setMarketplace] = useState('meesho');
  const [layout, setLayout] = useState('thermal');
  const [cropping, setCropping] = useState(false);

  // Fake Order Scanner state
  const [scanFile, setScanFile] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scanReport, setScanReport] = useState(null);

  // Find My Product state
  const [rankKeyword, setRankKeyword] = useState('');
  const [rankProductId, setRankProductId] = useState('');
  const [rankSellerName, setRankSellerName] = useState('');
  const [findingRank, setFindingRank] = useState(false);
  const [rankResult, setRankResult] = useState(null);

  // Photo-to-Listing state
  const [photoFile, setPhotoFile] = useState(null);
  const [photoHint, setPhotoHint] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoResult, setPhotoResult] = useState(null);

  // SKU & Rate Card state
  const [rateCard, setRateCard] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('meesho_sku_rate_card') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [newSku, setNewSku] = useState({
    sku: '',
    productName: '',
    costPrice: '',
    packagingCost: 15,
    gstPct: 5,
    shippingSlab: 65,
    targetMarginPct: 20,
  });

  const saveRateCard = (next) => {
    setRateCard(next);
    try {
      localStorage.setItem('meesho_sku_rate_card', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleAddRateSku = (e) => {
    e.preventDefault();
    if (!newSku.sku.trim() || newSku.costPrice === '') {
      onToast?.({ variant: 'error', message: 'SKU aur Cost Price daalna zaroori hai.' });
      return;
    }
    const cost = Number(newSku.costPrice) || 0;
    const pkg = Number(newSku.packagingCost) || 0;
    const ship = Number(newSku.shippingSlab) || 0;
    const gst = Number(newSku.gstPct) || 0;
    const margin = Number(newSku.targetMarginPct) || 0;
    const baseCost = cost + pkg + ship * (1 + gst / 100);
    const recPrice = margin < 90 ? Math.ceil(baseCost / (1 - margin / 100)) : Math.ceil(baseCost * 1.5);
    const entry = {
      id: `rc-${Date.now()}`,
      sku: newSku.sku.trim(),
      productName: newSku.productName.trim() || newSku.sku.trim(),
      costPrice: cost,
      packagingCost: pkg,
      gstPct: gst,
      shippingSlab: ship,
      targetMarginPct: margin,
      breakEvenPrice: Math.ceil(baseCost),
      recommendedPrice: recPrice,
      estProfit: Math.round(recPrice - baseCost),
    };
    saveRateCard([entry, ...rateCard.filter((r) => r.sku.toLowerCase() !== entry.sku.toLowerCase())]);
    setNewSku({ ...newSku, sku: '', productName: '', costPrice: '' });
    onToast?.({ variant: 'success', message: `Saved rate card for ${entry.sku}` });
  };

  const handleExportRateCsv = () => {
    if (!rateCard.length) return;
    const headers = ['SKU', 'Product Name', 'Cost Price', 'Packaging Cost', 'GST %'];
    const rows = rateCard.map((r) => [r.sku, `"${(r.productName || '').replace(/"/g, '""')}"`, r.costPrice, r.packagingCost, r.gstPct]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sku-cost-rate-card.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const authHeaders = () => {
    const h = {};
    if (apiKey && apiKey.trim()) h['x-api-key'] = apiKey.trim();
    const token = localStorage.getItem('meesho_auth_token');
    if (token) h['Authorization'] = `Bearer ${token}`;
    return h;
  };

  const handleLabelCrop = async (e) => {
    e.preventDefault();
    if (!pdfFile) {
      onToast?.({ variant: 'error', message: 'Please choose a shipping label PDF first.' });
      return;
    }
    setCropping(true);
    try {
      const fd = new FormData();
      fd.append('file', pdfFile);
      fd.append('marketplace', marketplace);
      fd.append('layout', layout);
      const res = await fetch(`${baseUrl}/api/tools/label-crop`, {
        method: 'POST',
        headers: authHeaders(),
        body: fd,
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error((j && j.error) || `Crop failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const base = pdfFile.name.replace(/\.pdf$/i, '');
      a.download = `${base}-${marketplace}-${layout}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onToast?.({ variant: 'success', message: 'Cropped shipping label PDF downloaded!' });
    } catch (err) {
      onToast?.({ variant: 'error', message: err.message || 'Label crop failed.' });
    } finally {
      setCropping(false);
    }
  };

  const handleFakeScan = async (useDbOnly = false) => {
    setScanning(true);
    try {
      const fd = new FormData();
      if (!useDbOnly && scanFile) {
        fd.append('file', scanFile);
      }
      const res = await fetch(`${baseUrl}/api/tools/fake-order-scan`, {
        method: 'POST',
        headers: authHeaders(),
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error((json && json.error) || `Scan failed (${res.status})`);
      }
      setScanReport(json.data);
      onToast?.({
        variant: 'success',
        message: `Scanned ${json.data.summary.totalScanned} orders (${json.data.summary.highRiskCount} high-risk).`,
      });
    } catch (err) {
      onToast?.({ variant: 'error', message: err.message || 'Order scan failed.' });
    } finally {
      setScanning(false);
    }
  };

  const handleExportFlaggedCsv = () => {
    if (!scanReport?.flaggedOrders?.length) return;
    const headers = ['Sub Order No', 'Order Date', 'SKU', 'Qty', 'Order Value', 'State', 'Courier', 'Status', 'Risk Level', 'Risk Score', 'Reasons'];
    const rows = scanReport.flaggedOrders.map((r) => [
      r.subOrderNo,
      r.orderDate,
      r.sku,
      r.quantity,
      r.orderValue,
      r.state,
      r.courier,
      r.status,
      r.riskLevel,
      r.riskScore,
      `"${(r.reasons || []).join('; ').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'flagged-suspicious-orders.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleFindRank = async (e) => {
    e.preventDefault();
    if (!rankKeyword.trim()) {
      onToast?.({ variant: 'error', message: 'Enter a search keyword (e.g., cotton kurti).' });
      return;
    }
    setFindingRank(true);
    try {
      const res = await fetch(`${baseUrl}/api/tools/find-my-product`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          keyword: rankKeyword.trim(),
          productId: rankProductId.trim(),
          sellerName: rankSellerName.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error((json && json.error) || `Search failed (${res.status})`);
      }
      setRankResult(json.data);
    } catch (err) {
      onToast?.({ variant: 'error', message: err.message || 'Could not check product rank.' });
    } finally {
      setFindingRank(false);
    }
  };

  const handlePhotoToListing = async (e) => {
    e.preventDefault();
    if (!photoFile) {
      onToast?.({ variant: 'error', message: 'Upload a product photo first.' });
      return;
    }
    setPhotoLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', photoFile);
      if (photoHint.trim()) fd.append('hint', photoHint.trim());
      const res = await fetch(`${baseUrl}/api/ai/photo-to-listing`, {
        method: 'POST',
        headers: authHeaders(),
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error((json && json.error) || `Generation failed (${res.status})`);
      }
      setPhotoResult(json.data);
      onToast?.({ variant: 'success', message: 'Generated listing copy from product photo!' });
    } catch (err) {
      onToast?.({ variant: 'error', message: err.message || 'Photo-to-listing failed.' });
    } finally {
      setPhotoLoading(false);
    }
  };

  const copyText = async (txt) => {
    try {
      await navigator.clipboard.writeText(String(txt || ''));
      onToast?.({ variant: 'success', message: 'Copied to clipboard!' });
    } catch {
      onToast?.({ variant: 'error', message: 'Copy failed.' });
    }
  };

  const meta = SCREEN_META[currentTab] || {
    title: 'Seller Toolkit',
    subtitle: 'Label Crop, Fake Order Scanner, Find My Product, Photo to Listing, aur SKU Rate Card.',
  };

  return (
    <div className="space-y-5">
      {/* Header (+ optional Tabs only when not locked to a dedicated screen) */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg bg-white border border-neutral-200">
        <div>
          <h2 className="text-base font-semibold text-neutral-900">{meta.title}</h2>
          <p className="text-xs text-neutral-600 mt-0.5">{meta.subtitle}</p>
        </div>
        {!lockedTab && (
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = currentTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-semibold transition ${
                    active
                      ? 'bg-brand-600 text-white'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Tab 1: Label Crop */}
      {currentTab === 'label-crop' && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900">
                Shipping Label PDF Cropper (Meesho · Flipkart · Amazon)
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Removes the tax invoice bottom half and formats labels for Thermal (4×6&quot;) or A4 4-up (2×2 grid) printing.
              </p>
            </div>
            <a
              href={`${baseUrl}/api/tools/sample-label-pdf`}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700"
            >
              <Download className="w-3.5 h-3.5 text-brand-600" />
              Sample Label PDF
            </a>
          </div>

          <form onSubmit={handleLabelCrop} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">Marketplace</span>
                <select
                  value={marketplace}
                  onChange={(e) => setMarketplace(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-neutral-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="meesho">Meesho</option>
                  <option value="flipkart">Flipkart</option>
                  <option value="amazon">Amazon</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">Output Print Layout</span>
                <select
                  value={layout}
                  onChange={(e) => setLayout(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-neutral-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="thermal">Thermal Printer (4×6 inch)</option>
                  <option value="a4_4up">A4 Sheet (4 Labels per page)</option>
                </select>
              </label>

              <div>
                <span className="block text-xs font-medium text-neutral-700 mb-1">Upload Label PDF</span>
                <label className="flex items-center justify-center gap-2 h-10 px-3 rounded-lg border-2 border-dashed border-neutral-300 hover:border-brand-500 bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer">
                  <UploadCloud className="w-4 h-4 text-brand-600 shrink-0" />
                  <span className="truncate">{pdfFile ? pdfFile.name : 'Choose .pdf file'}</span>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    className="sr-only"
                    onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={cropping || !pdfFile}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              {cropping ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Scissors className="w-4 h-4" />}
              {cropping ? 'Cropping PDF...' : 'Crop & Download Print-Ready PDF'}
            </button>
          </form>
        </Card>
      )}

      {/* Tab 2: Fake Order Scanner */}
      {currentTab === 'fake-scanner' && (
        <div className="space-y-4">
          <Card>
            <h3 className="text-sm font-semibold text-neutral-900 mb-1">
              Fake / High-RTO Order Scanner
            </h3>
            <p className="text-xs text-neutral-500 mb-4">
              Flags bulk-quantity orders, same-day state+SKU bursts, high-RTO zones, and high-value COD risk before dispatch.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 h-10 px-3.5 rounded-lg border-2 border-dashed border-neutral-300 hover:border-brand-500 bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer">
                <UploadCloud className="w-4 h-4 text-brand-600" />
                <span>{scanFile ? scanFile.name : 'Upload Orders CSV / XLSX (Optional)'}</span>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="sr-only"
                  onChange={(e) => setScanFile(e.target.files?.[0] || null)}
                />
              </label>

              {scanFile && (
                <button
                  type="button"
                  onClick={() => handleFakeScan(false)}
                  disabled={scanning}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <ShieldAlert className="w-4 h-4" />
                  Scan Uploaded File
                </button>
              )}

              <button
                type="button"
                onClick={() => handleFakeScan(true)}
                disabled={scanning}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
              >
                {scanning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
                Scan My Uploaded DB Orders
              </button>
            </div>
          </Card>

          {scanReport && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Card>
                  <div className="text-xs text-neutral-500">Total Scanned</div>
                  <div className="text-xl font-bold text-neutral-900 tabular-nums mt-1">
                    {scanReport.summary.totalScanned}
                  </div>
                </Card>
                <Card>
                  <div className="text-xs text-neutral-500">High Risk Orders</div>
                  <div className="text-xl font-bold text-red-600 tabular-nums mt-1">
                    {scanReport.summary.highRiskCount}
                  </div>
                </Card>
                <Card>
                  <div className="text-xs text-neutral-500">Medium Risk Orders</div>
                  <div className="text-xl font-bold text-amber-600 tabular-nums mt-1">
                    {scanReport.summary.mediumRiskCount}
                  </div>
                </Card>
                <Card>
                  <div className="text-xs text-neutral-500">Est. RTO Exposure</div>
                  <div className="text-xl font-bold text-neutral-900 tabular-nums mt-1">
                    ₹{scanReport.summary.estimatedRtoExposure}
                  </div>
                </Card>
              </div>

              <Card>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h4 className="text-sm font-semibold text-neutral-900">
                    Flagged Orders ({scanReport.flaggedOrders.length})
                  </h4>
                  {scanReport.flaggedOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportFlaggedCsv}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                  )}
                </div>

                {scanReport.flaggedOrders.length === 0 ? (
                  <div className="flex items-center gap-2 text-sm text-emerald-700 py-4">
                    <CheckCircle2 className="w-4 h-4" />
                    No high or medium risk suspicious orders found.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-neutral-200 rounded-md">
                    <table className="w-full text-xs">
                      <thead className="bg-neutral-50 border-b border-neutral-200 text-left uppercase text-neutral-500">
                        <tr>
                          <th className="px-3 py-2.5">Sub Order</th>
                          <th className="px-3 py-2.5">SKU</th>
                          <th className="px-3 py-2.5">State</th>
                          <th className="px-3 py-2.5 text-right">Qty / Value</th>
                          <th className="px-3 py-2.5">Risk</th>
                          <th className="px-3 py-2.5">Reasons</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200/70">
                        {scanReport.flaggedOrders.slice(0, 100).map((o, idx) => (
                          <tr key={`${o.subOrderNo}-${idx}`} className="hover:bg-neutral-50">
                            <td className="px-3 py-2 font-medium text-neutral-900">{o.subOrderNo}</td>
                            <td className="px-3 py-2 text-neutral-700">{o.sku}</td>
                            <td className="px-3 py-2 text-neutral-600">{o.state}</td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {o.quantity} · ₹{o.orderValue}
                            </td>
                            <td className="px-3 py-2">
                              <Badge variant={o.riskLevel === 'HIGH' ? 'danger' : 'warning'}>
                                <AlertTriangle className="w-3 h-3 mr-1" />
                                {o.riskLevel} ({o.riskScore})
                              </Badge>
                            </td>
                            <td className="px-3 py-2 text-neutral-600">{o.reasons.join(' · ')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* Tab 3: Find My Product */}
      {currentTab === 'find-product' && (
        <div className="space-y-4">
          <Card>
            <h3 className="text-sm font-semibold text-neutral-900 mb-1">
              Find My Product — Meesho Search Rank Checker
            </h3>
            <p className="text-xs text-neutral-500 mb-4">
              Check where your listing ranks for a buyer search keyword and compare against top competing prices.
            </p>
            <form onSubmit={handleFindRank} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">Search Keyword *</span>
                <input
                  type="text"
                  value={rankKeyword}
                  onChange={(e) => setRankKeyword(e.target.value)}
                  placeholder="e.g., cotton kurti"
                  className="w-full h-10 px-3 rounded-lg border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">Product ID / URL (Optional)</span>
                <input
                  type="text"
                  value={rankProductId}
                  onChange={(e) => setRankProductId(e.target.value)}
                  placeholder="e.g., 4349536"
                  className="w-full h-10 px-3 rounded-lg border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">Seller Name (Optional)</span>
                <input
                  type="text"
                  value={rankSellerName}
                  onChange={(e) => setRankSellerName(e.target.value)}
                  placeholder="e.g., SANDEEP KNITWEARS"
                  className="w-full h-10 px-3 rounded-lg border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
              <button
                type="submit"
                disabled={findingRank}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {findingRank ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                {findingRank ? 'Searching...' : 'Check Rank'}
              </button>
            </form>
          </Card>

          {rankResult && (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <div className="text-sm font-semibold text-neutral-900">
                    {rankResult.found
                      ? `Found at Rank #${rankResult.rank} (Page ${rankResult.pageEstimate})`
                      : `Top ${rankResult.totalScanned} results scanned for "${rankResult.keyword}"`}
                  </div>
                  <div className="text-xs text-neutral-500 mt-0.5">
                    Avg Price: ₹{rankResult.marketBenchmark?.avgPrice || 0} · Lowest Price: ₹{rankResult.marketBenchmark?.minPrice || 0}
                  </div>
                </div>
                <Badge variant={rankResult.found ? 'success' : 'warning'}>
                  {rankResult.found ? `Rank #${rankResult.rank}` : 'Benchmark View'}
                </Badge>
              </div>

              {rankResult.seoTips?.length > 0 && (
                <ul className="mb-4 space-y-1 text-xs text-neutral-700 bg-neutral-50 p-3 rounded-lg border border-neutral-200">
                  {rankResult.seoTips.map((tip, i) => (
                    <li key={i}>• {tip}</li>
                  ))}
                </ul>
              )}

              <div className="overflow-x-auto border border-neutral-200 rounded-md">
                <table className="w-full text-xs">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-left uppercase text-neutral-500">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Title</th>
                      <th className="px-3 py-2">Seller</th>
                      <th className="px-3 py-2 text-right">Price</th>
                      <th className="px-3 py-2 text-right">Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200/70">
                    {rankResult.topListings.map((item) => (
                      <tr key={item.rank} className="hover:bg-neutral-50">
                        <td className="px-3 py-2 font-semibold tabular-nums">#{item.rank}</td>
                        <td className="px-3 py-2">
                          <div className="font-medium text-neutral-900 line-clamp-1">{item.title}</div>
                          {item.productUrl && (
                            <a
                              href={item.productUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-brand-600 hover:underline"
                            >
                              Open <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </td>
                        <td className="px-3 py-2 text-neutral-600">{item.sellerName}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold">
                          {item.price ? `₹${item.price}` : 'N/A'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {item.rating ? `${item.rating} (${item.ratingCount || 0})` : 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Tab 4: Photo to Listing */}
      {currentTab === 'photo-listing' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <h3 className="text-sm font-semibold text-neutral-900 mb-1">
              Photo to AI Listing Generator
            </h3>
            <p className="text-xs text-neutral-500 mb-4">
              Upload a product photo — AI identifies attributes and writes Meesho SEO Title (≤60 chars), Description, and Keywords.
            </p>
            <form onSubmit={handlePhotoToListing} className="space-y-4">
              <label className="flex items-center justify-center gap-2 h-24 px-4 rounded-xl border-2 border-dashed border-neutral-300 hover:border-brand-500 bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer">
                <Camera className="w-5 h-5 text-brand-600" />
                <span>{photoFile ? photoFile.name : 'Choose Product Photo (JPG / PNG / WebP)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">Optional Hint (Fabric / Pack / Target Keyword)</span>
                <input
                  type="text"
                  value={photoHint}
                  onChange={(e) => setPhotoHint(e.target.value)}
                  placeholder="e.g., Pure Cotton Printed Kurti Pack of 1"
                  className="w-full h-10 px-3 rounded-lg border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
              <button
                type="submit"
                disabled={photoLoading || !photoFile}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {photoLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                {photoLoading ? 'Generating Listing...' : 'Generate Listing from Photo'}
              </button>
            </form>
          </Card>

          <Card>
            <h3 className="text-sm font-semibold text-neutral-900 mb-3">Generated Listing Copy</h3>
            {!photoResult ? (
              <div className="text-xs text-neutral-500 py-8 text-center">
                Upload a product photo on the left to generate Title, Description, and Keywords.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-neutral-700">Title ({photoResult.title?.length || 0}/60 chars)</span>
                    <button type="button" onClick={() => copyText(photoResult.title)} className="text-brand-600 hover:underline inline-flex items-center gap-1">
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>
                  <div className="font-semibold text-neutral-900 text-sm">{photoResult.title}</div>
                </div>

                <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-neutral-700">Description</span>
                    <button type="button" onClick={() => copyText(photoResult.description)} className="text-brand-600 hover:underline inline-flex items-center gap-1">
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>
                  <div className="text-neutral-800 leading-relaxed">{photoResult.description}</div>
                </div>

                <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-neutral-700">Search Keywords</span>
                    <button type="button" onClick={() => copyText((photoResult.keywords || []).join(', '))} className="text-brand-600 hover:underline inline-flex items-center gap-1">
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(photoResult.keywords || []).map((kw, i) => (
                      <Badge key={i} variant="neutral">{kw}</Badge>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 5: SKU & Rate Card */}
      {currentTab === 'rate-card' && (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-neutral-900">SKU &amp; Rate Card</h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Save SKU costs, packaging &amp; shipping slab to calculate Break-Even &amp; Target Selling Price, or export SKU Cost CSV for Payment Reconciliation.
                </p>
              </div>
              {rateCard.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportRateCsv}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-800"
                >
                  <Download className="w-3.5 h-3.5 text-brand-600" />
                  Export SKU Cost CSV
                </button>
              )}
            </div>

            <form onSubmit={handleAddRateSku} className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 items-end">
              <label className="block">
                <span className="block text-[11px] font-medium text-neutral-700 mb-1">SKU *</span>
                <input
                  type="text"
                  value={newSku.sku}
                  onChange={(e) => setNewSku((s) => ({ ...s, sku: e.target.value }))}
                  placeholder="KURTI-01"
                  className="w-full h-9 px-2.5 rounded-lg border border-neutral-200 text-xs"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="block text-[11px] font-medium text-neutral-700 mb-1">Product Name</span>
                <input
                  type="text"
                  value={newSku.productName}
                  onChange={(e) => setNewSku((s) => ({ ...s, productName: e.target.value }))}
                  placeholder="Cotton Kurti Red"
                  className="w-full h-9 px-2.5 rounded-lg border border-neutral-200 text-xs"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-neutral-700 mb-1">Cost (₹) *</span>
                <input
                  type="number"
                  min="0"
                  value={newSku.costPrice}
                  onChange={(e) => setNewSku((s) => ({ ...s, costPrice: e.target.value }))}
                  placeholder="180"
                  className="w-full h-9 px-2.5 rounded-lg border border-neutral-200 text-xs"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-neutral-700 mb-1">Pkg + Ship (₹)</span>
                <div className="flex gap-1">
                  <input
                    type="number"
                    min="0"
                    value={newSku.packagingCost}
                    onChange={(e) => setNewSku((s) => ({ ...s, packagingCost: e.target.value }))}
                    title="Packaging"
                    className="w-1/2 h-9 px-2 rounded-lg border border-neutral-200 text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    value={newSku.shippingSlab}
                    onChange={(e) => setNewSku((s) => ({ ...s, shippingSlab: e.target.value }))}
                    title="Shipping Slab"
                    className="w-1/2 h-9 px-2 rounded-lg border border-neutral-200 text-xs"
                  />
                </div>
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-neutral-700 mb-1">Target Margin %</span>
                <input
                  type="number"
                  min="0"
                  max="85"
                  value={newSku.targetMarginPct}
                  onChange={(e) => setNewSku((s) => ({ ...s, targetMarginPct: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-lg border border-neutral-200 text-xs"
                />
              </label>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 h-9 px-3 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add SKU
              </button>
            </form>
          </Card>

          <Card>
            {rateCard.length === 0 ? (
              <div className="text-xs text-neutral-500 py-6 text-center">
                No SKUs saved yet. Add your first SKU above to track Break-Even &amp; Target Selling Price.
              </div>
            ) : (
              <div className="overflow-x-auto border border-neutral-200 rounded-md">
                <table className="w-full text-xs">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-left uppercase text-neutral-500">
                    <tr>
                      <th className="px-3 py-2">SKU</th>
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-right">Cost + Pkg</th>
                      <th className="px-3 py-2 text-right">Break-Even</th>
                      <th className="px-3 py-2 text-right">Rec. Price</th>
                      <th className="px-3 py-2 text-right">Est. Profit</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200/70">
                    {rateCard.map((r) => (
                      <tr key={r.id} className="hover:bg-neutral-50">
                        <td className="px-3 py-2 font-semibold text-neutral-900">{r.sku}</td>
                        <td className="px-3 py-2 text-neutral-700">{r.productName}</td>
                        <td className="px-3 py-2 text-right tabular-nums">₹{r.costPrice} + ₹{r.packagingCost}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-neutral-600">₹{r.breakEvenPrice}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-bold text-brand-700">₹{r.recommendedPrice}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold text-emerald-700">₹{r.estProfit}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => saveRateCard(rateCard.filter((x) => x.id !== r.id))}
                            className="text-neutral-400 hover:text-red-600"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
