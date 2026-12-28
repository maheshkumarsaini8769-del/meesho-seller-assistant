import React, { useState, useMemo, useEffect } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  Clock,
  IndianRupee,
  Download,
  RefreshCw,
  Search,
  Package,
  Truck,
  MapPin,
  Info,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';

const inr = (n) => {
  const num = Number(n) || 0;
  const sign = num < 0 ? '-' : '';
  return `${sign}₹${Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const FILE_SLOTS = [
  {
    key: 'ordersFile',
    label: '1. Orders File',
    subtitle: 'Monthly Orders CSV / XLSX (Optional if already uploaded)',
    required: false,
    sampleType: 'orders',
    accent: 'border-brand-500/40 bg-brand-50/40',
  },
  {
    key: 'skuListFile',
    label: '2. SKU Cost List',
    subtitle: 'SKU, Cost Price, Packaging (Optional)',
    required: false,
    sampleType: 'skulist',
    accent: 'border-slate-200 bg-slate-50/60',
  },
  {
    key: 'currentPaymentFile',
    label: '3. Current Month Payment',
    subtitle: 'Same month settlement sheet',
    required: false,
    sampleType: 'current_payment',
    accent: 'border-emerald-500/30 bg-emerald-50/30',
  },
  {
    key: 'nextPaymentFile',
    label: '4. Next Month Payment',
    subtitle: 'Next month spillover payments',
    required: false,
    sampleType: 'next_payment',
    accent: 'border-sky-500/30 bg-sky-50/30',
  },
];

const PIE_COLORS = ['#0F766E', '#F59E0B', '#EF4444', '#6366F1', '#94A3B8'];

export function PaymentReconciliation({ backendUrl, apiKey, onToast }) {
  const baseUrl = backendUrl.replace(/\/+$/, '');
  const [files, setFiles] = useState({
    ordersFile: null,
    skuListFile: null,
    currentPaymentFile: null,
    nextPaymentFile: null,
  });
  const [defaults, setDefaults] = useState({
    defaultProductCost: 0,
    defaultPackagingCost: 15,
    estimatedFeeRatePct: 16,
  });
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [report, setReport] = useState(null);
  const [hasDbOrders, setHasDbOrders] = useState(false);
  const [activeTab, setActiveTab] = useState('skus');
  const [orderFilter, setOrderFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const headers = {};
        if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();
        const authToken = localStorage.getItem('meesho_auth_token');
        if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
        const res = await fetch(`${baseUrl}/api/reconcile/from-db`, { headers });
        const json = await res.json().catch(() => null);
        if (!cancelled && res.ok && json?.ok && json.data) {
          setReport(json.data);
          setHasDbOrders(true);
        }
      } catch {
        // ignore silent DB preload failure
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [baseUrl, apiKey]);

  const handleFileChange = (key, file) => {
    setFiles((prev) => ({ ...prev, [key]: file || null }));
  };

  const handleRunReconciliation = async (e) => {
    e.preventDefault();
    if (!files.ordersFile && !files.currentPaymentFile && !hasDbOrders) {
      onToast({ variant: 'error', message: 'Orders ya Payment file upload karein.' });
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      if (files.ordersFile) fd.append('ordersFile', files.ordersFile);
      if (files.skuListFile) fd.append('skuListFile', files.skuListFile);
      if (files.currentPaymentFile) fd.append('currentPaymentFile', files.currentPaymentFile);
      if (files.nextPaymentFile) fd.append('nextPaymentFile', files.nextPaymentFile);
      fd.append('defaultProductCost', String(defaults.defaultProductCost));
      fd.append('defaultPackagingCost', String(defaults.defaultPackagingCost));
      fd.append('estimatedFeeRatePct', String(defaults.estimatedFeeRatePct));

      const headers = {};
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();
      const authToken = localStorage.getItem('meesho_auth_token');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

      const res = await fetch(`${baseUrl}/api/reconcile/run`, {
        method: 'POST',
        headers,
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || `Reconciliation failed (${res.status})`);
      }
      setReport(json.data);
      setActiveTab('skus');
      onToast({
        variant: 'success',
        message: `Reconciled ${json.data.summary.totalOrders} orders successfully!`,
      });
    } catch (err) {
      onToast({ variant: 'error', message: err.message || 'Could not reconcile files.' });
    } finally {
      setLoading(false);
    }
  };

  const handleExportXlsx = async () => {
    if (!report) return;
    setExporting(true);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();

      const res = await fetch(`${baseUrl}/api/reconcile/export-xlsx`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ report }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error((json && json.error) || 'Excel export failed');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'meesho-payment-reconciliation.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onToast({ variant: 'success', message: 'Downloaded multi-sheet reconciliation report.' });
    } catch (err) {
      onToast({ variant: 'error', message: err.message || 'Export failed.' });
    } finally {
      setExporting(false);
    }
  };

  const s = report?.summary;

  const cashflowData = useMemo(() => {
    if (!s) return [];
    return [
      { name: 'Gross Sales', value: Math.round(s.totalGrossSales) },
      { name: 'Bank Credited', value: Math.round(s.totalBankReceived) },
      { name: 'Pending (Est.)', value: Math.round(s.pendingAmountEst) },
      { name: 'COGS + Pkg', value: Math.round(s.totalCost) },
      { name: 'Deductions', value: Math.round(s.totalDeductions) },
      { name: 'Net Profit', value: Math.round(s.totalNetProfit) },
    ];
  }, [s]);

  const statusPieData = useMemo(() => {
    if (!s) return [];
    return [
      { name: 'Settled', value: s.settledCount },
      { name: 'Pending Pay', value: s.pendingCount },
      { name: 'RTO', value: s.rtoCount },
      { name: 'Cust. Return', value: s.customerReturnCount },
      { name: 'Cancelled', value: s.cancelledCount },
    ].filter((d) => d.value > 0);
  }, [s]);

  const filteredOrders = useMemo(() => {
    if (!report?.orders) return [];
    const q = search.trim().toLowerCase();
    return report.orders.filter((o) => {
      if (orderFilter === 'SETTLED' && o.reconStatus !== 'SETTLED') return false;
      if (orderFilter === 'PENDING' && o.reconStatus !== 'PENDING_PAYMENT') return false;
      if (orderFilter === 'RETURNS' && !['RTO', 'CUSTOMER_RETURN'].includes(o.orderStatus)) return false;
      if (orderFilter === 'LOSS' && o.netProfit >= 0) return false;
      if (q) {
        const hay = `${o.subOrderNo} ${o.sku} ${o.productName} ${o.courier} ${o.state}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [report, orderFilter, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-white border border-neutral-200">
        <div>
          <h2 className="text-base font-semibold text-neutral-900">Payment Reconciliation</h2>
          <p className="text-xs text-neutral-600 mt-0.5">
            Upload Orders, SKU List, Current &amp; Next Month Payment files to check received amount, pending orders, deductions, and net profit.
          </p>
        </div>
        {report && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportXlsx}
              disabled={exporting}
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-md bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-60 transition"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Exporting...' : 'Download Excel (.xlsx)'}
            </button>
            <button
              type="button"
              onClick={() => setReport(null)}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Upload Form */}
      <Card>
        <form onSubmit={handleRunReconciliation} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {FILE_SLOTS.map((slot) => {
              const selected = files[slot.key];
              return (
                <div
                  key={slot.key}
                  className={`relative rounded-xl border-2 border-dashed p-4 transition ${
                    selected
                      ? 'border-emerald-500 bg-emerald-50/40'
                      : slot.accent
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="text-sm font-semibold text-neutral-900 flex items-center gap-1.5">
                        {selected ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <FileSpreadsheet className="w-4 h-4 text-brand-600 shrink-0" />
                        )}
                        {slot.label}
                      </div>
                      <p className="text-xs text-neutral-500 mt-0.5">{slot.subtitle}</p>
                    </div>
                    {slot.required && <Badge variant="warning">Required</Badge>}
                  </div>

                  <label className="mt-2 flex items-center justify-center gap-2 h-10 px-3 rounded-lg bg-white border border-neutral-200 text-xs font-medium text-neutral-700 hover:border-brand-500 hover:text-brand-700 cursor-pointer transition">
                    <UploadCloud className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {selected ? selected.name : 'Choose CSV / XLSX'}
                    </span>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      className="sr-only"
                      onChange={(e) => handleFileChange(slot.key, e.target.files?.[0])}
                    />
                  </label>

                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <a
                      href={`${baseUrl}/api/reconcile/sample/${slot.sampleType}`}
                      className="text-brand-600 hover:underline font-medium"
                    >
                      Download sample CSV
                    </a>
                    {selected && (
                      <button
                        type="button"
                        onClick={() => handleFileChange(slot.key, null)}
                        className="inline-flex items-center gap-0.5 text-neutral-500 hover:text-red-600"
                      >
                        <X className="w-3 h-3" /> Clear
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 pt-3 border-t border-neutral-200">
            <div className="flex flex-wrap items-center gap-4">
              <label className="block">
                <span className="block text-[11px] font-medium text-neutral-600 mb-1">
                  Fallback Product Cost (₹)
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={defaults.defaultProductCost}
                  onChange={(e) =>
                    setDefaults((d) => ({ ...d, defaultProductCost: Number(e.target.value) || 0 }))
                  }
                  className="w-36 h-9 px-2.5 rounded-lg border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-neutral-600 mb-1">
                  Fallback Packaging (₹)
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={defaults.defaultPackagingCost}
                  onChange={(e) =>
                    setDefaults((d) => ({ ...d, defaultPackagingCost: Number(e.target.value) || 0 }))
                  }
                  className="w-32 h-9 px-2.5 rounded-lg border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-neutral-600 mb-1">
                  Est. Fee % (Pending Orders)
                </span>
                <input
                  type="number"
                  min="0"
                  max="80"
                  step="0.5"
                  value={defaults.estimatedFeeRatePct}
                  onChange={(e) =>
                    setDefaults((d) => ({ ...d, estimatedFeeRatePct: Number(e.target.value) || 0 }))
                  }
                  className="w-32 h-9 px-2.5 rounded-lg border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={loading || (!files.ordersFile && !files.currentPaymentFile && !hasDbOrders)}
              className="inline-flex items-center gap-2 h-10 px-6 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 transition"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Reconciling...
                </>
              ) : (
                <>
                  <TrendingUp className="w-4 h-4" />
                  Generate Reconciliation Report
                </>
              )}
            </button>
          </div>
        </form>
      </Card>

      {/* Report Results */}
      {report && s && (
        <div className="space-y-6">
          {/* Alerts */}
          {report.alerts?.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {report.alerts.map((al, i) => {
                const styles =
                  al.level === 'danger'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : al.level === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-sky-50 border-sky-200 text-sky-900';
                const Icon = al.level === 'info' ? Info : AlertTriangle;
                return (
                  <div key={i} className={`flex gap-3 p-3.5 rounded-xl border ${styles}`}>
                    <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <div className="font-semibold">{al.title}</div>
                      <div className="opacity-85 mt-0.5">{al.detail}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Primary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-l-4 border-l-emerald-600">
              <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                <span>Total Bank Received</span>
                <IndianRupee className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-neutral-900 mt-1 tabular-nums">
                {inr(s.totalBankReceived)}
              </div>
              <div className="mt-2 pt-2 border-t border-neutral-100 space-y-0.5 text-[11px] text-neutral-600 tabular-nums">
                <div className="flex justify-between">
                  <span>Current Month</span>
                  <span className="font-semibold">{inr(s.currentMonthReceived)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Next Month</span>
                  <span className="font-semibold">{inr(s.nextMonthReceived)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Extra / Prior Mo</span>
                  <span className="font-semibold">{inr(s.extraPaymentsTotal)}</span>
                </div>
              </div>
            </Card>

            <Card className="border-l-4 border-l-amber-500">
              <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                <span>Payment Pending (Est.)</span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                {inr(s.pendingAmountEst)}
              </div>
              <div className="mt-2 pt-2 border-t border-neutral-100 space-y-0.5 text-[11px] text-neutral-600">
                <div className="flex justify-between">
                  <span>Pending Orders</span>
                  <span className="font-bold text-amber-700">{s.pendingCount} orders</span>
                </div>
                <div className="flex justify-between">
                  <span>Settled Orders</span>
                  <span className="font-semibold text-emerald-700">{s.settledCount} orders</span>
                </div>
                <div className="flex justify-between">
                  <span>Split (Cur / Next / Both)</span>
                  <span className="font-semibold">
                    {s.settledCurrentCount} / {s.settledNextCount} / {s.settledBothCount}
                  </span>
                </div>
              </div>
            </Card>

            <Card className={`border-l-4 ${s.totalNetProfit >= 0 ? 'border-l-brand-600' : 'border-l-red-600'}`}>
              <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                <span>Net Profit</span>
                <TrendingUp className={`w-4 h-4 ${s.totalNetProfit >= 0 ? 'text-brand-600' : 'text-red-600'}`} />
              </div>
              <div
                className={`text-2xl font-bold mt-1 tabular-nums ${
                  s.totalNetProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {inr(s.totalNetProfit)}
              </div>
              <div className="mt-2 pt-2 border-t border-neutral-100 space-y-0.5 text-[11px] text-neutral-600 tabular-nums">
                <div className="flex justify-between">
                  <span>Profit Margin / ROI</span>
                  <span className="font-semibold">
                    {s.profitMarginPct}% / {s.roiPct}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Avg Profit / Settled</span>
                  <span className="font-semibold">{inr(s.avgProfitPerOrder)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total COGS + Pkg</span>
                  <span className="font-semibold">{inr(s.totalCost)}</span>
                </div>
              </div>
            </Card>

            <Card className="border-l-4 border-l-indigo-500">
              <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                <span>Orders & Returns</span>
                <Package className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-bold text-neutral-900 mt-1 tabular-nums">
                {s.totalOrders} Orders
              </div>
              <div className="mt-2 pt-2 border-t border-neutral-100 space-y-0.5 text-[11px] text-neutral-600 tabular-nums">
                <div className="flex justify-between">
                  <span>RTO ({s.rtoPct}%)</span>
                  <span className="font-semibold text-red-600">{s.rtoCount}</span>
                </div>
                <div className="flex justify-between">
                  <span>Customer Return ({s.crrPct}%)</span>
                  <span className="font-semibold text-orange-600">{s.customerReturnCount}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cancelled / Units</span>
                  <span className="font-semibold">
                    {s.cancelledCount} / {s.totalUnits} pcs
                  </span>
                </div>
              </div>
            </Card>
          </div>

          {/* Deductions Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Fwd Shipping', val: s.totalShippingDeducted },
              { label: 'Rev Shipping', val: s.totalReverseShippingDeducted },
              { label: 'Commission', val: s.totalCommissionDeducted },
              { label: 'GST + TCS + TDS', val: s.totalTaxDeducted },
              { label: 'Penalties / Ads', val: s.totalPenaltiesDeducted + s.totalAdsDeducted },
              { label: 'Claims Recd', val: s.totalClaimsReceived, good: true },
            ].map((item) => (
              <div
                key={item.label}
                className="p-3 rounded-lg bg-white border border-neutral-200 text-center"
              >
                <div className="text-[11px] text-neutral-500">{item.label}</div>
                <div
                  className={`text-sm font-bold mt-0.5 tabular-nums ${
                    item.good ? 'text-emerald-700' : 'text-neutral-900'
                  }`}
                >
                  {inr(item.val)}
                </div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7">
              <h3 className="text-sm font-semibold text-neutral-900 mb-3">
                Cashflow & Profit Breakdown (₹)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cashflowData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => inr(v)} />
                    <Bar dataKey="value" fill="#0F766E" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5">
              <h3 className="text-sm font-semibold text-neutral-900 mb-3">
                Order Status Mix
              </h3>
              <div className="h-64 flex flex-col sm:flex-row items-center gap-3">
                <div className="w-full sm:w-3/5 h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={3}
                      >
                        {statusPieData.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1.5 text-xs w-full sm:w-2/5">
                  {statusPieData.map((d, i) => (
                    <div key={d.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ background: PIE_COLORS[i % PIE_COLORS.length] }}
                        />
                        {d.name}
                      </span>
                      <span className="font-bold tabular-nums">{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>

          {/* Detail Tabs */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-3 mb-4">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'skus', label: `SKU P&L (${report.skuBreakdown.length})` },
                  { id: 'orders', label: `Order Ledger (${report.orders.length})` },
                  { id: 'pending', label: `Pending (${report.pendingOrders.length})` },
                  { id: 'extra', label: `Extra / Prior Mo (${report.extraPayments.length})` },
                  { id: 'logistics', label: 'Courier & State' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      activeTab === tab.id
                        ? 'bg-brand-600 text-white'
                        : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'orders' && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search order / SKU..."
                      className="h-8 pl-8 pr-3 rounded-lg border border-neutral-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                  {['ALL', 'SETTLED', 'PENDING', 'RETURNS', 'LOSS'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setOrderFilter(f)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                        orderFilter === f
                          ? 'bg-neutral-900 text-white border-neutral-900'
                          : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {activeTab === 'skus' && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-neutral-50 text-neutral-600 uppercase text-[10px]">
                    <tr>
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-2 text-right">Orders</th>
                      <th className="py-2.5 px-2 text-right">Settled</th>
                      <th className="py-2.5 px-2 text-right">Pending</th>
                      <th className="py-2.5 px-2 text-right">RTO / Ret</th>
                      <th className="py-2.5 px-2 text-right">Gross Sale</th>
                      <th className="py-2.5 px-2 text-right">Received</th>
                      <th className="py-2.5 px-2 text-right">COGS + Pkg</th>
                      <th className="py-2.5 px-3 text-right">Net Profit</th>
                      <th className="py-2.5 px-3 text-right">Margin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 tabular-nums">
                    {report.skuBreakdown.map((row) => (
                      <tr key={row.sku} className="hover:bg-neutral-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-neutral-900">{row.sku}</div>
                          <div className="text-[10px] text-neutral-500 truncate max-w-[200px]">
                            {row.productName} · Cost: {row.costSource}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right">{row.orders}</td>
                        <td className="py-2.5 px-2 text-right text-emerald-700 font-medium">{row.settled}</td>
                        <td className="py-2.5 px-2 text-right text-amber-700 font-medium">{row.pending}</td>
                        <td className="py-2.5 px-2 text-right">
                          {row.rto} / {row.returns}
                        </td>
                        <td className="py-2.5 px-2 text-right">{inr(row.grossSale)}</td>
                        <td className="py-2.5 px-2 text-right">{inr(row.received)}</td>
                        <td className="py-2.5 px-2 text-right">{inr(row.productCost + row.packagingCost)}</td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold ${
                            row.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {inr(row.netProfit)}
                        </td>
                        <td className="py-2.5 px-3 text-right">{row.marginPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'orders' && (
              <div className="overflow-x-auto max-h-[460px]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-neutral-50 text-neutral-600 uppercase text-[10px] sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Sub Order No</th>
                      <th className="py-2 px-2">SKU</th>
                      <th className="py-2 px-2">Status</th>
                      <th className="py-2 px-2">Pay Source</th>
                      <th className="py-2 px-2 text-right">Cur Mo</th>
                      <th className="py-2 px-2 text-right">Next Mo</th>
                      <th className="py-2 px-2 text-right">Total Paid</th>
                      <th className="py-2 px-2 text-right">Pending Est</th>
                      <th className="py-2 px-2 text-right">Cost+Pkg</th>
                      <th className="py-2 px-3 text-right">Net Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 tabular-nums">
                    {filteredOrders.map((o) => (
                      <tr key={o.subOrderNo} className="hover:bg-neutral-50/70">
                        <td className="py-2 px-3">
                          <div className="font-mono font-semibold text-neutral-900">{o.subOrderNo}</div>
                          <div className="text-[10px] text-neutral-500">{o.orderDate || '—'}</div>
                        </td>
                        <td className="py-2 px-2 font-medium">{o.sku}</td>
                        <td className="py-2 px-2">
                          <Badge
                            variant={
                              o.reconStatus === 'SETTLED'
                                ? 'success'
                                : o.reconStatus === 'PENDING_PAYMENT'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {o.reconStatus.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td className="py-2 px-2 text-[11px]">{o.paymentSource}</td>
                        <td className="py-2 px-2 text-right">{inr(o.currentMonthPaid)}</td>
                        <td className="py-2 px-2 text-right">{inr(o.nextMonthPaid)}</td>
                        <td className="py-2 px-2 text-right font-semibold">{inr(o.totalPaid)}</td>
                        <td className="py-2 px-2 text-right text-amber-700">{inr(o.expectedPending)}</td>
                        <td className="py-2 px-2 text-right">{inr(o.productCost + o.packagingCost)}</td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            o.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {inr(o.netProfit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'pending' && (
              <div className="overflow-x-auto">
                {report.pendingOrders.length === 0 ? (
                  <p className="text-sm text-emerald-700 font-medium py-6 text-center">
                    All delivered orders are settled! Zero pending payments found.
                  </p>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-amber-50 text-amber-900 uppercase text-[10px]">
                      <tr>
                        <th className="py-2 px-3">Sub Order No</th>
                        <th className="py-2 px-2">Order Date</th>
                        <th className="py-2 px-2">SKU</th>
                        <th className="py-2 px-2">Courier</th>
                        <th className="py-2 px-2">State</th>
                        <th className="py-2 px-2 text-right">Gross Sale</th>
                        <th className="py-2 px-3 text-right">Est. Pending</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 tabular-nums">
                      {report.pendingOrders.map((o) => (
                        <tr key={o.subOrderNo}>
                          <td className="py-2 px-3 font-mono font-semibold">{o.subOrderNo}</td>
                          <td className="py-2 px-2">{o.orderDate || '—'}</td>
                          <td className="py-2 px-2">{o.sku}</td>
                          <td className="py-2 px-2">{o.courier}</td>
                          <td className="py-2 px-2">{o.state}</td>
                          <td className="py-2 px-2 text-right">{inr(o.grossSale)}</td>
                          <td className="py-2 px-3 text-right font-bold text-amber-700">
                            {inr(o.expectedPending)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === 'extra' && (
              <div className="overflow-x-auto">
                {report.extraPayments.length === 0 ? (
                  <p className="text-sm text-neutral-500 py-6 text-center">
                    No extra / prior-month payment entries found.
                  </p>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-sky-50 text-sky-900 uppercase text-[10px]">
                      <tr>
                        <th className="py-2 px-3">Sub Order No</th>
                        <th className="py-2 px-2">SKU</th>
                        <th className="py-2 px-2">Source</th>
                        <th className="py-2 px-2">Payment Date(s)</th>
                        <th className="py-2 px-2 text-right">Current Mo</th>
                        <th className="py-2 px-2 text-right">Next Mo</th>
                        <th className="py-2 px-3 text-right">Total Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 tabular-nums">
                      {report.extraPayments.map((e) => (
                        <tr key={e.subOrderNo}>
                          <td className="py-2 px-3 font-mono font-semibold">{e.subOrderNo}</td>
                          <td className="py-2 px-2">{e.sku}</td>
                          <td className="py-2 px-2">{e.paymentSource}</td>
                          <td className="py-2 px-2">{e.paymentDates || '—'}</td>
                          <td className="py-2 px-2 text-right">{inr(e.currentMonthPaid)}</td>
                          <td className="py-2 px-2 text-right">{inr(e.nextMonthPaid)}</td>
                          <td className="py-2 px-3 text-right font-bold">{inr(e.totalPaid)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === 'logistics' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-xs font-semibold text-neutral-800 mb-2 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-brand-600" /> Courier Breakdown
                  </h4>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-neutral-50 text-[10px] uppercase text-neutral-600">
                      <tr>
                        <th className="py-2 px-2">Courier</th>
                        <th className="py-2 px-2 text-right">Orders</th>
                        <th className="py-2 px-2 text-right">RTO %</th>
                        <th className="py-2 px-2 text-right">CRR %</th>
                        <th className="py-2 px-2 text-right">Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 tabular-nums">
                      {report.courierBreakdown.map((c) => (
                        <tr key={c.name}>
                          <td className="py-2 px-2 font-medium">{c.name}</td>
                          <td className="py-2 px-2 text-right">{c.orders}</td>
                          <td className="py-2 px-2 text-right">{c.rtoPct}%</td>
                          <td className="py-2 px-2 text-right">{c.crrPct}%</td>
                          <td className={`py-2 px-2 text-right font-semibold ${c.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                            {inr(c.netProfit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-neutral-800 mb-2 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-brand-600" /> State Breakdown
                  </h4>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-neutral-50 text-[10px] uppercase text-neutral-600">
                      <tr>
                        <th className="py-2 px-2">State</th>
                        <th className="py-2 px-2 text-right">Orders</th>
                        <th className="py-2 px-2 text-right">RTO %</th>
                        <th className="py-2 px-2 text-right">CRR %</th>
                        <th className="py-2 px-2 text-right">Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 tabular-nums">
                      {report.stateBreakdown.map((st) => (
                        <tr key={st.name}>
                          <td className="py-2 px-2 font-medium">{st.name}</td>
                          <td className="py-2 px-2 text-right">{st.orders}</td>
                          <td className="py-2 px-2 text-right">{st.rtoPct}%</td>
                          <td className="py-2 px-2 text-right">{st.crrPct}%</td>
                          <td className={`py-2 px-2 text-right font-semibold ${st.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                            {inr(st.netProfit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
