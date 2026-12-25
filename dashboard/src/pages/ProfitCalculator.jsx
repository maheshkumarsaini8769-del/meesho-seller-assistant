import React, { useEffect, useState, useCallback } from 'react';
import { Calculator, RefreshCw, AlertTriangle } from 'lucide-react';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { Skeleton } from '../components/Skeleton';

const DEFAULT_INPUT = {
  sellingPrice: 499,
  mrp: 799,
  shipping: 70,
  reverseShipping: 70,
  productCost: 180,
  packagingCost: 15,
  commissionPct: 0,
  gstPct: 18,
  tdsPct: 0,
  tcsPct: 0,
  adSpend: 0,
  rtoPct: 15,
  crrPct: 5,
};

function formatInr(val) {
  const num = Number(val) || 0;
  const sign = num < 0 ? '-' : '';
  return `${sign}₹${Math.abs(num).toFixed(2)}`;
}

export function ProfitCalculator({ backendUrl, apiKey, onToast }) {
  const [form, setForm] = useState(DEFAULT_INPUT);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const calculate = useCallback(
    async (payload) => {
      setLoading(true);
      setError('');
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (apiKey && apiKey.trim()) {
          headers['x-api-key'] = apiKey.trim();
        }
        const res = await fetch(`${backendUrl.replace(/\/+$/, '')}/api/profit`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json || !json.ok) {
          throw new Error((json && json.error) || `Backend HTTP ${res.status}`);
        }
        setResult(json.data);
      } catch (err) {
        const msg = err.message || 'Failed to connect to backend API.';
        setError(msg);
        onToast({ variant: 'error', message: msg });
      } finally {
        setLoading(false);
      }
    },
    [backendUrl, apiKey, onToast]
  );

  useEffect(() => {
    calculate(form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (field) => (e) => {
    const val = e.target.value;
    setForm((prev) => ({
      ...prev,
      [field]: val === '' ? '' : Number(val),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    calculate({
      sellingPrice: Number(form.sellingPrice) || 0,
      mrp: Number(form.mrp) || 0,
      shipping: Number(form.shipping) || 0,
      reverseShipping: Number(form.reverseShipping) || 0,
      productCost: Number(form.productCost) || 0,
      packagingCost: Number(form.packagingCost) || 0,
      commissionPct: Number(form.commissionPct) || 0,
      gstPct: Number(form.gstPct) || 0,
      tdsPct: Number(form.tdsPct) || 0,
      tcsPct: Number(form.tcsPct) || 0,
      adSpend: Number(form.adSpend) || 0,
      rtoPct: Number(form.rtoPct) || 0,
      crrPct: Number(form.crrPct) || 0,
    });
  };

  const profitPositive = result ? result.profit >= 0 : true;

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <div className="text-sm text-muted mb-1">Expected Settlement</div>
          <div className="text-2xl font-bold text-neutral-900 tabular-nums">
            {result ? formatInr(result.expectedSettlement) : '—'}
          </div>
          <div className="mt-2">
            <Badge variant="neutral">After Shipping &amp; Tax</Badge>
          </div>
        </Card>

        <Card>
          <div className="text-sm text-muted mb-1">Total Deductions</div>
          <div className="text-2xl font-bold text-neutral-900 tabular-nums">
            {result ? formatInr(result.totalDeductions) : '—'}
          </div>
          <div className="mt-2">
            <Badge variant="neutral">Costs + Fees + RTO/CRR</Badge>
          </div>
        </Card>

        <Card>
          <div className="text-sm text-muted mb-1">Net Profit</div>
          <div
            className={`text-2xl font-bold tabular-nums ${
              result
                ? profitPositive
                  ? 'text-success-500'
                  : 'text-danger-500'
                : 'text-neutral-900'
            }`}
          >
            {result ? formatInr(result.profit) : '—'}
          </div>
          <div className="mt-2">
            <Badge variant={profitPositive ? 'success' : 'danger'}>
              {profitPositive ? 'Profitable' : 'Loss'}
            </Badge>
          </div>
        </Card>

        <Card>
          <div className="text-sm text-muted mb-1">Net Margin</div>
          <div
            className={`text-2xl font-bold tabular-nums ${
              result
                ? profitPositive
                  ? 'text-success-500'
                  : 'text-danger-500'
                : 'text-neutral-900'
            }`}
          >
            {result ? `${Number(result.marginPct).toFixed(1)}%` : '—'}
          </div>
          <div className="mt-2">
            <Badge variant="brand">Rule-Based Engine</Badge>
          </div>
        </Card>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 p-4 rounded-md bg-danger-500/10 border border-danger-500/30 text-danger-500 text-sm"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            <strong>Backend error:</strong> {error}. Make sure the backend server is running at{' '}
            <code className="font-mono underline">{backendUrl}</code>.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Form */}
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-brand-600" />
              <h2 className="text-lg font-semibold text-neutral-900">
                Profit &amp; CRR Calculator
              </h2>
            </div>
            <span className="text-xs text-muted">Deterministic math · No AI</span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted mb-3">
                Panel Figures
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    Selling Price (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.sellingPrice}
                    onChange={handleChange('sellingPrice')}
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    Forward Shipping (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.shipping}
                    onChange={handleChange('shipping')}
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    Reverse Shipping (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.reverseShipping}
                    onChange={handleChange('reverseShipping')}
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>
              </div>
            </div>

            <div className="border-t border-neutral-200 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted mb-3">
                Seller Costs, Tax &amp; Return Risk
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    Product Cost (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.productCost}
                    onChange={handleChange('productCost')}
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    Packaging (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.packagingCost}
                    onChange={handleChange('packagingCost')}
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    Ad Spend / Order (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.adSpend}
                    onChange={handleChange('adSpend')}
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    Commission (%)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={form.commissionPct}
                    onChange={handleChange('commissionPct')}
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    GST on Fees (%)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={form.gstPct}
                    onChange={handleChange('gstPct')}
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    TDS (%) / TCS (%)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="0"
                      max="10"
                      step="0.1"
                      aria-label="TDS %"
                      value={form.tdsPct}
                      onChange={handleChange('tdsPct')}
                      className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                    <input
                      type="number"
                      min="0"
                      max="10"
                      step="0.1"
                      aria-label="TCS %"
                      value={form.tcsPct}
                      onChange={handleChange('tcsPct')}
                      className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    RTO Risk (%)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={form.rtoPct}
                    onChange={handleChange('rtoPct')}
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-neutral-700 mb-1">
                    Customer Return CRR (%)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={form.crrPct}
                    onChange={handleChange('crrPct')}
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 disabled:opacity-60 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                {loading ? 'Calculating...' : 'Calculate Profit'}
              </button>
            </div>
          </form>
        </Card>

        {/* Breakdown Table */}
        <Card className="lg:col-span-5">
          <h2 className="text-lg font-semibold text-neutral-900 mb-4">
            Order Breakdown
          </h2>

          {loading && !result ? (
            <Skeleton rows={8} />
          ) : result ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-neutral-200 text-left text-xs uppercase text-muted">
                  <tr>
                    <th className="py-2 font-semibold">Line Item</th>
                    <th className="py-2 font-semibold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200/60 tabular-nums">
                  <tr className="h-11 hover:bg-[#F3EEEA]">
                    <td className="text-neutral-700">Selling Price</td>
                    <td className="text-right font-semibold">{formatInr(result.sellingPrice)}</td>
                  </tr>
                  <tr className="h-11 bg-neutral-50 hover:bg-[#F3EEEA]">
                    <td className="text-neutral-700">Forward Shipping</td>
                    <td className="text-right font-medium text-neutral-900">-{formatInr(result.shipping)}</td>
                  </tr>
                  <tr className="h-11 hover:bg-[#F3EEEA]">
                    <td className="text-neutral-700">Product Cost</td>
                    <td className="text-right font-medium text-neutral-900">-{formatInr(result.productCost)}</td>
                  </tr>
                  <tr className="h-11 bg-neutral-50 hover:bg-[#F3EEEA]">
                    <td className="text-neutral-700">Packaging</td>
                    <td className="text-right font-medium text-neutral-900">-{formatInr(result.packagingCost)}</td>
                  </tr>
                  <tr className="h-11 hover:bg-[#F1F5F9]">
                    <td className="text-neutral-700">Commission ({result.commissionPct}%)</td>
                    <td className="text-right font-medium text-neutral-900">-{formatInr(result.commission)}</td>
                  </tr>
                  <tr className="h-11 bg-neutral-50 hover:bg-[#F1F5F9]">
                    <td className="text-neutral-700">GST on Fees ({result.gstPct}%)</td>
                    <td className="text-right font-medium text-neutral-900">-{formatInr(result.gstOnFees)}</td>
                  </tr>
                  <tr className="h-11 hover:bg-[#F1F5F9]">
                    <td className="text-neutral-700">TDS ({result.tdsPct}%) + TCS ({result.tcsPct}%)</td>
                    <td className="text-right font-medium text-neutral-900">-{formatInr(result.tds + result.tcs)}</td>
                  </tr>
                  <tr className="h-11 bg-neutral-50 hover:bg-[#F1F5F9]">
                    <td className="text-neutral-700">Ad Spend</td>
                    <td className="text-right font-medium text-neutral-900">-{formatInr(result.adSpend)}</td>
                  </tr>
                  <tr className="h-11 hover:bg-[#F1F5F9]">
                    <td className="text-neutral-700">Expected Return Loss (RTO + CRR)</td>
                    <td className="text-right font-medium text-neutral-900">-{formatInr(result.expectedReturnLoss)}</td>
                  </tr>
                </tbody>
                <tfoot className="border-t-2 border-neutral-200 tabular-nums">
                  <tr className="h-12 font-bold text-md">
                    <td>Estimated Net Profit</td>
                    <td
                      className={`text-right ${
                        profitPositive ? 'text-success-500' : 'text-danger-500'
                      }`}
                    >
                      {formatInr(result.profit)} ({Number(result.marginPct).toFixed(1)}%)
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
