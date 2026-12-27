import React, { useState, useEffect, useCallback } from 'react';
import { Upload, Download, Search, FileSpreadsheet, X, AlertTriangle, CheckCircle2, Truck } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { Table } from '../components/Table';
import { Skeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';

function formatInr(val) {
  const num = Number(val) || 0;
  const sign = num < 0 ? '-' : '';
  return `${sign}₹${Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function PnlDashboard({ backendUrl, apiKey, onToast }) {
  const [activeTab, setActiveTab] = useState('pnl');
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recon, setRecon] = useState({
    summary: {
      expectedPayoutTotal: 0,
      actualBankCreditTotal: 0,
      pendingSettlementTotal: 0,
      differenceTotal: 0,
      mismatchCount: 0,
      totalRecords: 0,
    },
    mismatches: [],
  });
  const [analytics, setAnalytics] = useState({ couriers: [], states: [] });
  const [defaults, setDefaults] = useState({
    defaultProductCost: 150,
    defaultPackagingCost: 15,
    commissionPct: 0,
    gstPct: 18,
  });

  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    sku: '',
    sortBy: 'estimatedProfit',
    sortDir: 'desc',
  });

  const [report, setReport] = useState({
    summary: {
      totalRevenue: 0,
      totalProfit: 0,
      avgMarginPct: 0,
      rtoPct: 0,
      totalOrders: 0,
      totalSkus: 0,
    },
    rows: [],
  });

  const baseUrl = backendUrl.replace(/\/+$/, '');

  const fetchPnl = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.startDate) params.set('startDate', filters.startDate);
      if (filters.endDate) params.set('endDate', filters.endDate);
      if (filters.sku.trim()) params.set('sku', filters.sku.trim());
      params.set('sortBy', filters.sortBy);
      params.set('sortDir', filters.sortDir);

      const headers = {};
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();
      const authToken = localStorage.getItem('meesho_auth_token');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

      const [pnlRes, reconRes, analyticsRes] = await Promise.all([
        fetch(`${baseUrl}/api/csv/pnl?${params.toString()}`, { headers }),
        fetch(`${baseUrl}/api/csv/reconciliation`, { headers }),
        fetch(`${baseUrl}/api/csv/analytics`, { headers }),
      ]);
      const json = await pnlRes.json().catch(() => null);
      if (!pnlRes.ok || !json || !json.ok) {
        throw new Error((json && json.error) || `Backend HTTP ${pnlRes.status}`);
      }
      setReport(json.data);

      const reconJson = await reconRes.json().catch(() => null);
      if (reconRes.ok && reconJson && reconJson.ok) {
        setRecon(reconJson.data);
      }

      const analyticsJson = await analyticsRes.json().catch(() => null);
      if (analyticsRes.ok && analyticsJson && analyticsJson.ok) {
        setAnalytics(analyticsJson.data);
      }
    } catch (err) {
      onToast({
        variant: 'error',
        message: err.message || 'Failed to load P&L data.',
      });
    } finally {
      setLoading(false);
    }
  }, [baseUrl, apiKey, filters, onToast]);

  useEffect(() => {
    fetchPnl();
  }, [fetchPnl]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      onToast({ variant: 'error', message: 'Please select a CSV file first.' });
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('defaultProductCost', String(defaults.defaultProductCost));
      formData.append('defaultPackagingCost', String(defaults.defaultPackagingCost));
      formData.append('commissionPct', String(defaults.commissionPct));
      formData.append('gstPct', String(defaults.gstPct));

      const headers = {};
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();
      const authToken = localStorage.getItem('meesho_auth_token');
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

      const res = await fetch(`${baseUrl}/api/csv/upload`, {
        method: 'POST',
        headers,
        body: formData,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || `Upload failed (${res.status})`);
      }

      onToast({
        variant: 'success',
        message: `Processed ${json.data.processedRows} rows in ${json.data.durationMs}ms.`,
      });
      setFile(null);
      fetchPnl();
    } catch (err) {
      onToast({
        variant: 'error',
        message: err.message || 'CSV upload failed.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSort = (colKey) => {
    setFilters((prev) => ({
      ...prev,
      sortBy: colKey,
      sortDir: prev.sortBy === colKey && prev.sortDir === 'desc' ? 'asc' : 'desc',
    }));
  };

  const clearFilters = () => {
    setFilters((prev) => ({
      ...prev,
      startDate: '',
      endDate: '',
      sku: '',
    }));
  };

  const columns = [
    {
      key: 'sku',
      label: 'SKU',
      sortable: true,
      render: (r) => (
        <div>
          <div className="font-semibold text-neutral-900">{r.sku}</div>
          {r.productName && (
            <div className="text-xs text-muted truncate max-w-[220px]">
              {r.productName}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'unitsSold',
      label: 'Units Sold',
      align: 'right',
      sortable: true,
    },
    {
      key: 'rtoCount',
      label: 'RTO',
      align: 'right',
      sortable: true,
      render: (r) => (
        <span className={r.rtoPct > 20 ? 'text-danger-500 font-medium' : ''}>
          {r.rtoCount} ({r.rtoPct}%)
        </span>
      ),
    },
    {
      key: 'crrPct',
      label: 'CRR %',
      align: 'right',
      sortable: true,
      render: (r) => (
        <span className={r.crrPct > 15 ? 'text-warning-500 font-medium' : ''}>
          {r.crrPct ?? 0}%
        </span>
      ),
    },
    {
      key: 'shippingTotal',
      label: 'Shipping ₹',
      align: 'right',
      sortable: true,
      render: (r) => formatInr(r.shippingTotal),
    },
    {
      key: 'settlementTotal',
      label: 'Settlement ₹',
      align: 'right',
      sortable: true,
      render: (r) => formatInr(r.settlementTotal ?? 0),
    },
    {
      key: 'revenue',
      label: 'Revenue',
      align: 'right',
      sortable: true,
      render: (r) => <span className="font-medium">{formatInr(r.revenue)}</span>,
    },
    {
      key: 'estimatedProfit',
      label: 'Est. Profit',
      align: 'right',
      sortable: true,
      render: (r) => (
        <span
          className={`font-semibold ${
            r.estimatedProfit >= 0 ? 'text-success-500' : 'text-danger-500'
          }`}
        >
          {formatInr(r.estimatedProfit)}
        </span>
      ),
    },
    {
      key: 'marginPct',
      label: 'Margin %',
      align: 'right',
      sortable: true,
      render: (r) => (
        <Badge variant={r.marginPct >= 0 ? 'success' : 'danger'}>
          {r.marginPct}%
        </Badge>
      ),
    },
    {
      key: 'profitTag',
      label: 'Status',
      render: (r) => (
        <Badge
          variant={
            r.profitTag === 'Profitable'
              ? 'success'
              : r.profitTag === 'Loss-making'
              ? 'danger'
              : 'warning'
          }
        >
          {r.profitTag || 'Break-even'}
        </Badge>
      ),
    },
  ];

  const { summary, rows } = report;

  return (
    <div className="space-y-6">
      {/* Summary Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <div className="text-sm text-muted mb-1">Total Revenue</div>
          <div className="text-2xl font-bold text-neutral-900 tabular-nums">
            {formatInr(summary.totalRevenue)}
          </div>
          <div className="mt-2">
            <Badge variant="neutral">{summary.totalOrders} Orders</Badge>
          </div>
        </Card>

        <Card>
          <div className="text-sm text-muted mb-1">Total Profit</div>
          <div
            className={`text-2xl font-bold tabular-nums ${
              summary.totalProfit >= 0 ? 'text-success-500' : 'text-danger-500'
            }`}
          >
            {formatInr(summary.totalProfit)}
          </div>
          <div className="mt-2">
            <Badge variant={summary.totalProfit >= 0 ? 'success' : 'danger'}>
              {summary.totalSkus} SKUs
            </Badge>
          </div>
        </Card>

        <Card>
          <div className="text-sm text-muted mb-1">Avg Margin</div>
          <div
            className={`text-2xl font-bold tabular-nums ${
              summary.avgMarginPct >= 0 ? 'text-success-500' : 'text-danger-500'
            }`}
          >
            {summary.avgMarginPct}%
          </div>
          <div className="mt-2">
            <Badge variant="brand">Rule-Based P&amp;L</Badge>
          </div>
        </Card>

        <Card>
          <div className="text-sm text-muted mb-1">RTO %</div>
          <div
            className={`text-2xl font-bold tabular-nums ${
              summary.rtoPct > 20 ? 'text-danger-500' : 'text-neutral-900'
            }`}
          >
            {summary.rtoPct}%
          </div>
          <div className="mt-2">
            <Badge variant={summary.rtoPct > 20 ? 'danger' : 'warning'}>
              Return / RTO Rate
            </Badge>
          </div>
        </Card>
      </div>

      {/* CSV / Excel Upload Center */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900">
              Upload Center (Orders / Payments / Returns / Settlement)
            </h2>
            <p className="text-xs text-muted">
              Drag &amp; drop CSV or Excel (.xlsx) exports. Report type is auto-detected.
            </p>
          </div>

          <a
            href={`${baseUrl}/api/csv/sample`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-neutral-200 text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download Sample CSV
          </a>
        </div>

        <form onSubmit={handleUpload} className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) setFile(dropped);
            }}
            className={`border-2 border-dashed rounded-md p-4 text-center transition-colors ${
              dragActive
                ? 'border-brand-600 bg-brand-600/5'
                : 'border-neutral-200 hover:border-brand-500/60'
            }`}
          >
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-neutral-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-sm file:border-0 file:text-xs file:font-semibold file:bg-brand-600/10 file:text-brand-600 hover:file:bg-brand-600/20"
            />
            {file && (
              <p className="mt-2 text-xs font-medium text-brand-600">
                Selected: {file.name}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Default Cost (₹)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={defaults.defaultProductCost}
              onChange={(e) =>
                setDefaults((d) => ({ ...d, defaultProductCost: Number(e.target.value) }))
              }
              className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Packaging (₹)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={defaults.defaultPackagingCost}
              onChange={(e) =>
                setDefaults((d) => ({ ...d, defaultPackagingCost: Number(e.target.value) }))
              }
              className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              GST on Fees (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={defaults.gstPct}
              onChange={(e) =>
                setDefaults((d) => ({ ...d, gstPct: Number(e.target.value) }))
              }
              className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

            <div className="md:col-span-6 flex justify-end">
              <button
                type="submit"
                disabled={uploading}
                className="w-full md:w-auto h-9 inline-flex items-center justify-center gap-1.5 px-5 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 disabled:opacity-60 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <Upload className="w-4 h-4" />
                {uploading ? 'Processing...' : 'Upload & Process'}
              </button>
            </div>
          </div>
        </form>
      </Card>

      {/* Segmented View Switch */}
      <div className="flex items-center gap-2 border-b border-neutral-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('pnl')}
          className={`px-3.5 py-1.5 rounded-sm text-sm font-medium transition-colors ${
            activeTab === 'pnl'
              ? 'bg-brand-600 text-white'
              : 'text-neutral-700 hover:bg-neutral-200/60'
          }`}
        >
          Per-SKU P&amp;L &amp; CRR
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reconciliation')}
          className={`px-3.5 py-1.5 rounded-sm text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
            activeTab === 'reconciliation'
              ? 'bg-brand-600 text-white'
              : 'text-neutral-700 hover:bg-neutral-200/60'
          }`}
        >
          <span>Settlement &amp; Reconciliation</span>
          {recon.summary.mismatchCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-danger-500 text-white">
              {recon.summary.mismatchCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('logistics')}
          className={`px-3.5 py-1.5 rounded-sm text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
            activeTab === 'logistics'
              ? 'bg-brand-600 text-white'
              : 'text-neutral-700 hover:bg-neutral-200/60'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>Courier &amp; State</span>
        </button>
      </div>

      {activeTab === 'logistics' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <h3 className="text-lg font-semibold text-neutral-900 mb-4">
              Courier Performance (Delivered vs RTO)
            </h3>
            {analytics.couriers.length === 0 ? (
              <EmptyState
                icon={Truck}
                title="No courier data yet"
                description="Upload an Orders CSV/Excel file with a Courier column to view delivery vs RTO performance."
              />
            ) : (
              <div className="space-y-4">
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.couriers}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="courier" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="deliveredCount" name="Delivered" fill="#15803D" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="rtoCount" name="RTO" fill="#B91C1C" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="overflow-x-auto border border-neutral-200 rounded-md">
                  <table className="w-full text-sm">
                    <thead className="bg-neutral-100 border-b border-neutral-200 text-xs uppercase text-neutral-700 text-left">
                      <tr>
                        <th className="px-3 py-2">Courier</th>
                        <th className="px-3 py-2 text-right">Orders</th>
                        <th className="px-3 py-2 text-right">RTO %</th>
                        <th className="px-3 py-2 text-right">CRR %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200">
                      {analytics.couriers.map((c) => (
                        <tr key={c.courier} className="h-12 hover:bg-neutral-100">
                          <td className="px-3 font-medium">{c.courier}</td>
                          <td className="px-3 text-right tabular-nums">{c.totalOrders}</td>
                          <td className="px-3 text-right tabular-nums text-danger-600">{c.rtoPct}%</td>
                          <td className="px-3 text-right tabular-nums">{c.crrPct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>

          <Card>
            <h3 className="text-[14px] font-semibold text-neutral-900 mb-4">
              State-wise Orders &amp; Returns
            </h3>
            {analytics.states.length === 0 ? (
              <EmptyState
                icon={Truck}
                title="No state data yet"
                description="Upload an Orders CSV/Excel file with a Customer State column to analyze regional returns."
              />
            ) : (
              <div className="space-y-4">
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.states.slice(0, 8)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="state" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="totalOrders" name="Total Orders" fill="#0F766E" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="rtoCount" name="RTO" fill="#B45309" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="overflow-x-auto border border-neutral-200 rounded-md">
                  <table className="w-full text-sm">
                    <thead className="bg-neutral-50 border-b border-neutral-200 text-xs uppercase text-muted text-left">
                      <tr>
                        <th className="px-3 py-2">State</th>
                        <th className="px-3 py-2 text-right">Orders</th>
                        <th className="px-3 py-2 text-right">RTO %</th>
                        <th className="px-3 py-2 text-right">Est. Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200/70">
                      {analytics.states.map((s) => (
                        <tr key={s.state} className="h-10 hover:bg-[#F1F5F9]">
                          <td className="px-3 font-medium">{s.state}</td>
                          <td className="px-3 text-right tabular-nums">{s.totalOrders}</td>
                          <td className="px-3 text-right tabular-nums">{s.rtoPct}%</td>
                          <td className="px-3 text-right tabular-nums font-medium">{formatInr(s.estimatedProfit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        </div>
      ) : activeTab === 'reconciliation' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <div className="text-sm text-muted mb-1">Expected Payouts</div>
              <div className="text-xl font-bold text-neutral-900 tabular-nums">
                {formatInr(recon.summary.expectedPayoutTotal)}
              </div>
            </Card>
            <Card>
              <div className="text-sm text-muted mb-1">Actual Bank Credits</div>
              <div className="text-xl font-bold text-success-500 tabular-nums">
                {formatInr(recon.summary.actualBankCreditTotal)}
              </div>
            </Card>
            <Card>
              <div className="text-sm text-muted mb-1">Pending Settlement</div>
              <div className="text-xl font-bold text-warning-500 tabular-nums">
                {formatInr(recon.summary.pendingSettlementTotal)}
              </div>
            </Card>
            <Card>
              <div className="text-sm text-muted mb-1">Mismatches Flagged</div>
              <div className="text-xl font-bold text-danger-500 tabular-nums">
                {recon.summary.mismatchCount}
              </div>
            </Card>
          </div>

          <Card>
            <h3 className="text-lg font-semibold text-neutral-900 mb-3">
              Settlement Mismatches &amp; Pending Payouts
            </h3>
            {recon.mismatches.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="All settlements reconciled"
                description="No missing payments, short payouts, or excess return deductions were detected."
              />
            ) : (
              <div className="overflow-x-auto border border-neutral-200 rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-xs uppercase text-muted text-left">
                    <tr>
                      <th className="px-4 py-3">Sub Order</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Issue Type</th>
                      <th className="px-4 py-3 text-right">Expected</th>
                      <th className="px-4 py-3 text-right">Bank Credit</th>
                      <th className="px-4 py-3 text-right">Diff</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200/70">
                    {recon.mismatches.map((m, idx) => (
                      <tr key={`${m.subOrderNo}-${idx}`} className="h-11 hover:bg-[#F1F5F9]">
                        <td className="px-4 font-medium">{m.subOrderNo}</td>
                        <td className="px-4 text-muted">{m.orderDate}</td>
                        <td className="px-4">{m.sku}</td>
                        <td className="px-4">
                          <Badge variant="danger" title={m.note}>
                            <AlertTriangle className="w-3 h-3 mr-1" />
                            {m.type}
                          </Badge>
                        </td>
                        <td className="px-4 text-right tabular-nums">{formatInr(m.expectedSettlement)}</td>
                        <td className="px-4 text-right tabular-nums">{formatInr(m.actualBankCredit)}</td>
                        <td className="px-4 text-right tabular-nums font-semibold text-danger-500">
                          {formatInr(m.diff)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : (
      /* Filters + Per-SKU P&L Table */
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-semibold text-neutral-900">
            Per-SKU Profit &amp; Loss
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-muted absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search SKU or product..."
                value={filters.sku}
                onChange={(e) => setFilters((f) => ({ ...f, sku: e.target.value }))}
                className="h-9 pl-8 pr-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <input
              type="date"
              aria-label="Start date"
              value={filters.startDate}
              onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
              className="h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />

            <input
              type="date"
              aria-label="End date"
              value={filters.endDate}
              onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
              className="h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />

            {(filters.sku || filters.startDate || filters.endDate) && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-9 px-2.5 inline-flex items-center gap-1 rounded-sm border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <Skeleton rows={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="No P&L data yet"
            description="Upload a Meesho Orders or Payments CSV above (or download the sample CSV) to compute per-SKU revenue, RTO %, and profit."
          />
        ) : (
          <Table
            columns={columns}
            rows={rows}
            rowKey="sku"
            sortBy={filters.sortBy}
            sortDir={filters.sortDir}
            onSort={handleSort}
          />
        )}
      </Card>
      )}
    </div>
  );
}
