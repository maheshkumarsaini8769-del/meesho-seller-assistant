import React, { useState, useEffect, useCallback } from 'react';
import { Info, RefreshCw, KeyRound, Award, Link2, ExternalLink, LayoutGrid, Table2 } from 'lucide-react';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { Table } from '../components/Table';
import { Skeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';

const CATEGORIES = [
  'Home & Kitchen',
  'Kitchen Storage & Containers',
  'Home Decor',
  'Bedsheets & Curtains',
  'All Categories (Overall Top)',
  'Women Kurtis',
  'Sarees',
  'Lehenga Choli',
  'Salwar Suits & Dupattas',
  'Women Tops & Tunics',
  'Women Western Dresses',
  'Women Jeans & Jeggings',
  'Men T-Shirts',
  'Men Casual Shirts',
  'Men Jeans & Trousers',
  'Men Ethnic Kurtas',
  'Kids Wear',
  'Baby Clothing',
  'Women Sandals & Heels',
  'Men Casual Shoes',
  'Artificial Jewellery',
  'Handbags & Clutches',
  'Analog Watches',
  'Wireless Earbuds',
  'Mobile Covers & Accessories',
  'Beauty & Skincare',
];

const FORMULA_TOOLTIP =
  'Inferred Score = Rating × log10(Reviews + 1) × Price Competitiveness (median category price ÷ seller avg price, clamped 0.5–1.5). Not official Meesho data.';

export function TopSellers({ backendUrl, apiKey, onToast, onOpenSettings }) {
  const [subTab, setSubTab] = useState(() =>
    sessionStorage.getItem('meesho_shared_url') ? 'url' : 'sellers'
  );
  const [viewMode, setViewMode] = useState('grid');
  const [category, setCategory] = useState('Home & Kitchen');
  const [loading, setLoading] = useState(false);
  const [missingKey, setMissingKey] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [data, setData] = useState({
    sellers: [],
    lastUpdated: null,
    cached: false,
    cacheStats: null,
  });
  const [productUrl, setProductUrl] = useState(
    () => sessionStorage.getItem('meesho_shared_url') || ''
  );
  const [urlResult, setUrlResult] = useState(null);
  const [analyzingUrl, setAnalyzingUrl] = useState(false);
  const [recInput, setRecInput] = useState({
    competitorMedianPrice: 499,
    productCost: 180,
    crrPct: 8,
    rtoPct: 12,
  });
  const [priceRec, setPriceRec] = useState(null);
  const [recommending, setRecommending] = useState(false);

  // Image Price & Demand Finder state
  const [imgFile, setImgFile] = useState(null);
  const [imgPreview, setImgPreview] = useState('');
  const [imgInput, setImgInput] = useState({
    buyCost: 180,
    packagingCost: 15,
    shipping: 65,
    rtoPct: 15,
    crrPct: 5,
    hint: '',
  });
  const [imgResult, setImgResult] = useState(null);
  const [analyzingImg, setAnalyzingImg] = useState(false);

  const baseUrl = backendUrl.replace(/\/+$/, '');

  const runImageAnalyzer = async (e) => {
    e.preventDefault();
    if (!imgFile && !imgInput.hint.trim()) {
      onToast({ variant: 'error', message: 'Please select a product image or enter a product name.' });
      return;
    }
    setAnalyzingImg(true);
    try {
      const formData = new FormData();
      if (imgFile) formData.append('image', imgFile);
      formData.append('buyCost', String(imgInput.buyCost || 0));
      formData.append('packagingCost', String(imgInput.packagingCost || 0));
      formData.append('shipping', String(imgInput.shipping || 0));
      formData.append('rtoPct', String(imgInput.rtoPct || 0));
      formData.append('crrPct', String(imgInput.crrPct || 0));
      if (imgInput.hint.trim()) formData.append('hint', imgInput.hint.trim());

      const headers = {};
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();

      const res = await fetch(`${baseUrl}/api/top-sellers/analyze-image`, {
        method: 'POST',
        headers,
        body: formData,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || 'Failed to analyze product image.');
      }
      setImgResult(json.data);
    } catch (err) {
      onToast({ variant: 'error', message: err.message });
    } finally {
      setAnalyzingImg(false);
    }
  };

  const runPriceRecommender = async (e) => {
    e.preventDefault();
    setRecommending(true);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();
      const res = await fetch(`${baseUrl}/api/top-sellers/recommend-price`, {
        method: 'POST',
        headers,
        body: JSON.stringify(recInput),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || 'Failed to compute price recommendation.');
      }
      setPriceRec(json.data);
    } catch (err) {
      onToast({ variant: 'error', message: err.message });
    } finally {
      setRecommending(false);
    }
  };

  const fetchTopSellers = useCallback(
    async (selectedCategory, forceRefresh = false, cacheOnly = false) => {
      setLoading(true);
      setMissingKey(false);
      setErrorMsg('');

      try {
        const scraperKey = localStorage.getItem('meesho_scraper_key') || '';
        const scraperProvider =
          localStorage.getItem('meesho_scraper_provider') || 'apify';
        const apifyActor = localStorage.getItem('meesho_apify_actor') || '';

        const headers = {};
        if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();
        if (scraperKey.trim()) headers['x-scraper-key'] = scraperKey.trim();
        if (scraperProvider) headers['x-scraper-provider'] = scraperProvider;
        if (apifyActor.trim()) headers['x-apify-actor'] = apifyActor.trim();

        const params = new URLSearchParams({
          category: selectedCategory,
          refresh: forceRefresh ? 'true' : 'false',
          cacheOnly: cacheOnly ? 'true' : 'false',
          provider: scraperProvider,
        });

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 95000);
        const res = await fetch(`${baseUrl}/api/top-sellers?${params.toString()}`, {
          headers,
          signal: controller.signal,
        });
        clearTimeout(timer);
        const json = await res.json().catch(() => null);

        if (!res.ok || !json || !json.ok) {
          if (json && json.code === 'MISSING_PROVIDER_KEY') {
            setMissingKey(true);
          }
          throw new Error((json && json.error) || `Backend HTTP ${res.status}`);
        }

        setData(json.data);
        if (forceRefresh) {
          onToast({
            variant: 'success',
            message: json.data.throttled
              ? 'Refresh throttled — showing recent cached data.'
              : `Updated ${selectedCategory} (${json.data.sellers.length} sellers).`,
          });
        }
      } catch (err) {
        const msg =
          err.name === 'AbortError'
            ? 'Provider request timed out after 30s. Try again or use URL Analyzer.'
            : err.message || 'Failed to load top sellers.';
        setErrorMsg(msg);
        onToast({ variant: 'error', message: msg });
      } finally {
        setLoading(false);
      }
    },
    [baseUrl, apiKey, onToast]
  );

  useEffect(() => {
    fetchTopSellers(category, false, false);
  }, [category, fetchTopSellers]);

  const columns = [
    {
      key: 'rank',
      label: 'Rank',
      render: (r) => <span className="font-bold text-neutral-900">#{r.rank}</span>,
    },
    {
      key: 'sellerName',
      label: 'Seller',
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-neutral-900">{r.sellerName}</span>
          {r.bestseller && <Badge variant="brand">Bestseller</Badge>}
        </div>
      ),
    },
    {
      key: 'rating',
      label: 'Rating',
      align: 'right',
      render: (r) => <span className="font-medium">{r.rating} / 5</span>,
    },
    {
      key: 'reviewCount',
      label: 'Reviews',
      align: 'right',
      render: (r) => Number(r.reviewCount || 0).toLocaleString('en-IN'),
    },
    {
      key: 'topProducts',
      label: 'Top Products',
      render: (r) => (
        <div className="flex flex-wrap gap-1 max-w-[280px]">
          {(r.topProducts || []).map((prod, idx) => (
            <span
              key={idx}
              className="inline-block px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 text-xs truncate max-w-[130px]"
              title={prod}
            >
              {prod}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'priceRange',
      label: 'Price Range',
      align: 'right',
      render: (r) => <span className="font-medium">{r.priceRange}</span>,
    },
    {
      key: 'estDailyOrders',
      label: 'Daily Orders (Est.)',
      align: 'right',
      render: (r) => {
        const count = Math.max(0, Number(r.ratingCount || r.reviewCount || 0));
        const est =
          r.estDailyOrders != null
            ? Number(r.estDailyOrders)
            : count > 0
              ? Math.max(1, Math.round((count * 10) / 180))
              : 0;
        const isDelta = r.velocitySource === 'history_delta' && r.ratingDelta > 0;
        return (
          <div
            className="inline-flex flex-col items-end"
            title={
              isDelta
                ? `Real rating growth: +${r.ratingDelta} ratings in ${r.daysTracked} day(s) × 10`
                : count > 0
                  ? `Calculated from ${count.toLocaleString('en-IN')} total ratings (ratings × 10 ÷ 180). Refresh next day for real rating delta.`
                  : 'No rating count available yet'
            }
          >
            <span className="font-medium text-neutral-900">
              {est > 0 ? `~${est.toLocaleString('en-IN')}/day` : '<1/day'}
            </span>
            <span
              className={`text-[10px] font-medium ${
                isDelta ? 'text-success-600' : 'text-amber-700'
              }`}
            >
              {isDelta
                ? `Real Δ (+${r.ratingDelta}/${r.daysTracked}d)`
                : count > 0
                  ? `Rating Est. (${count.toLocaleString('en-IN')})`
                  : 'No ratings'}
            </span>
          </div>
        );
      },
    },
    {
      key: 'shippingCharges',
      label: 'Buyer Shipping',
      align: 'right',
      render: (r) => (
        <span className="text-xs font-medium text-neutral-700">
          {r.shippingCharges > 0 ? `₹${r.shippingCharges}` : 'Free (₹0)'}
          {r.stateCode ? ` • ${r.stateCode}` : ''}
        </span>
      ),
    },
    {
      key: 'inferredScore',
      label: 'Inferred Score',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-2 justify-end">
          <span className="font-semibold text-neutral-900">{r.inferredScore}</span>
          <Badge variant="warning" title={FORMULA_TOOLTIP}>
            <Info className="w-3 h-3 mr-1" />
            Estimated
          </Badge>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs so each tool has its own clean, uncluttered view */}
      <div className="flex items-center gap-2 border-b border-neutral-200 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setSubTab('sellers')}
          className={`px-3.5 py-1.5 rounded-sm text-sm font-medium whitespace-nowrap transition-colors ${
            subTab === 'sellers'
              ? 'bg-brand-600 text-white'
              : 'text-neutral-700 hover:bg-neutral-100'
          }`}
        >
          Top Sellers
        </button>
        <button
          type="button"
          onClick={() => setSubTab('image')}
          className={`px-3.5 py-1.5 rounded-sm text-sm font-medium whitespace-nowrap transition-colors ${
            subTab === 'image'
              ? 'bg-brand-600 text-white'
              : 'text-neutral-700 hover:bg-neutral-100'
          }`}
        >
          Image Finder
        </button>
        <button
          type="button"
          onClick={() => setSubTab('url')}
          className={`px-3.5 py-1.5 rounded-sm text-sm font-medium whitespace-nowrap transition-colors ${
            subTab === 'url'
              ? 'bg-brand-600 text-white'
              : 'text-neutral-700 hover:bg-neutral-100'
          }`}
        >
          URL Analyzer
        </button>
        <button
          type="button"
          onClick={() => setSubTab('price')}
          className={`px-3.5 py-1.5 rounded-sm text-sm font-medium whitespace-nowrap transition-colors ${
            subTab === 'price'
              ? 'bg-brand-600 text-white'
              : 'text-neutral-700 hover:bg-neutral-100'
          }`}
        >
          Price Recommender
        </button>
      </div>

      {subTab === 'image' && (
        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <div>
                <h2 className="text-[14px] font-semibold text-neutral-900">
                  Product Image Price &amp; Demand Finder
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Upload any product image + your buy cost to see market price, demand, best seller, and recommended selling price.
                </p>
              </div>
              <Badge variant="warning" title="Market demand & competitor prices are estimated from public signals; profit math is rule-based.">
                <Info className="w-3 h-3 mr-1" />
                Estimated
              </Badge>
            </div>

            <form onSubmit={runImageAnalyzer} className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <div className="w-full sm:w-auto flex items-center gap-3">
                  {imgPreview ? (
                    <img
                      src={imgPreview}
                      alt="Selected product"
                      className="w-20 h-20 rounded-md border border-neutral-200 object-contain bg-neutral-50 shrink-0"
                    />
                  ) : null}
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Product Image
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setImgFile(f);
                        if (f) {
                          const reader = new FileReader();
                          reader.onload = () => setImgPreview(String(reader.result || ''));
                          reader.readAsDataURL(f);
                        } else {
                          setImgPreview('');
                        }
                      }}
                      className="block w-full text-xs text-neutral-700 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-sm file:border-0 file:text-xs file:font-semibold file:bg-brand-600/10 file:text-brand-600"
                    />
                  </div>
                </div>

                <div className="w-full sm:flex-1">
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Optional Product Name Hint
                  </label>
                  <input
                    type="text"
                    value={imgInput.hint}
                    onChange={(e) => setImgInput((s) => ({ ...s, hint: e.target.value }))}
                    placeholder="e.g. Cotton Printed Kurti, Wireless Earbuds"
                    className="w-full h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Buy Cost (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={imgInput.buyCost}
                    onChange={(e) => setImgInput((s) => ({ ...s, buyCost: Number(e.target.value) }))}
                    className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Packaging (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={imgInput.packagingCost}
                    onChange={(e) => setImgInput((s) => ({ ...s, packagingCost: Number(e.target.value) }))}
                    className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Est. Shipping (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={imgInput.shipping}
                    onChange={(e) => setImgInput((s) => ({ ...s, shipping: Number(e.target.value) }))}
                    className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    RTO (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={imgInput.rtoPct}
                    onChange={(e) => setImgInput((s) => ({ ...s, rtoPct: Number(e.target.value) }))}
                    className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm tabular-nums"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 flex items-end">
                  <button
                    type="submit"
                    disabled={analyzingImg}
                    className="w-full h-9 px-4 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 disabled:opacity-60 whitespace-nowrap"
                  >
                    {analyzingImg ? 'Analyzing...' : 'Check Price & Demand'}
                  </button>
                </div>
              </div>
            </form>
          </Card>

          {imgResult && (
            <div className="space-y-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Card className="p-4">
                  <div className="text-xs text-muted mb-1">Detected Product</div>
                  <div className="text-sm font-semibold text-neutral-900">
                    {imgResult.detected?.productName}
                  </div>
                  <div className="text-xs text-neutral-600 mt-1">
                    Category: {imgResult.detected?.category}
                  </div>
                </Card>

                <Card className="p-4 tabular-nums">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted">Market Demand</span>
                    <Badge
                      variant={
                        imgResult.demand?.level === 'High'
                          ? 'success'
                          : imgResult.demand?.level === 'Medium'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {imgResult.demand?.level} Demand
                    </Badge>
                  </div>
                  <div className="text-lg font-semibold text-neutral-900">
                    ~{imgResult.demand?.avgEstDailyOrders || 0} orders/day avg
                  </div>
                  <div className="text-xs text-neutral-600 mt-0.5">
                    Top listing: {(imgResult.demand?.topProductReviews || 0).toLocaleString('en-IN')} ratings
                  </div>
                </Card>

                <Card className="p-4 tabular-nums">
                  <div className="text-xs text-muted mb-1">Meesho Selling Range</div>
                  <div className="text-lg font-semibold text-neutral-900">
                    ₹{imgResult.marketSummary?.minPrice} – ₹{imgResult.marketSummary?.maxPrice}
                  </div>
                  <div className="text-xs text-neutral-600 mt-0.5">
                    Median Market Price: ₹{imgResult.marketSummary?.medianPrice}
                  </div>
                </Card>
              </div>

              {/* Recommended Price + 3 Options */}
              <Card className="p-4">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <h3 className="text-sm font-semibold text-neutral-900">
                    Recommended Selling Prices (Your Buy Cost: ₹{imgInput.buyCost})
                  </h3>
                  <span className="text-xs font-semibold text-success-600 tabular-nums">
                    Best Pick: Sell at ₹{imgResult.recommended?.sellingPrice} → Profit ₹{imgResult.recommended?.expectedProfit} ({imgResult.recommended?.marginPct}%)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                  {(imgResult.priceOptions || []).map((opt) => (
                    <div
                      key={opt.label}
                      className={`p-3 rounded-sm border ${
                        opt.sellingPrice === imgResult.recommended?.sellingPrice
                          ? 'border-brand-600 bg-brand-600/5'
                          : 'border-neutral-200 bg-neutral-50'
                      }`}
                    >
                      <div className="text-xs font-medium text-neutral-700">{opt.label}</div>
                      <div className="text-xl font-semibold text-neutral-900 mt-1">
                        ₹{opt.sellingPrice}
                      </div>
                      <div
                        className={`text-xs font-semibold mt-1 ${
                          opt.expectedProfit >= 0 ? 'text-success-600' : 'text-danger-600'
                        }`}
                      >
                        Net Profit: ₹{opt.expectedProfit} ({opt.marginPct}%)
                      </div>
                      <div className="text-[11px] text-muted mt-0.5">
                        RTO/CRR Risk: ₹{opt.expectedReturnLoss}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Best Seller + Top Matched Competitors */}
              {imgResult.bestSeller && (
                <Card className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-neutral-900">
                      Best Seller &amp; Top Competitors
                    </h3>
                    <Badge variant="warning">
                      <Info className="w-3 h-3 mr-1" />
                      Estimated
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(imgResult.competitors || []).map((c, idx) => (
                      <div
                        key={c.sellerName + idx}
                        className="p-3 rounded-sm border border-neutral-200 flex gap-3 items-start"
                      >
                        {c.image && (
                          <img
                            src={c.image}
                            alt={c.sellerName}
                            className="w-16 h-16 rounded border border-neutral-200 object-contain bg-neutral-50 shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1 tabular-nums">
                          <div className="text-[11px] font-semibold text-brand-600">
                            {idx === 0 ? '#1 Best Seller' : `#${idx + 1} Competitor`}
                          </div>
                          <div className="text-xs font-semibold text-neutral-900 line-clamp-2">
                            {c.topProducts?.[0] || c.sellerName}
                          </div>
                          <div className="text-xs text-neutral-700 mt-1">
                            ₹{c.avgPrice} · {c.rating}/5 ({Number(c.ratingCount || 0).toLocaleString('en-IN')})
                          </div>
                          <div className="flex items-center justify-between mt-1 text-[11px] text-muted">
                            <span>Est. ~{c.estDailyOrders || 0}/day</span>
                            {c.productUrl && (
                              <a
                                href={c.productUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-brand-600 hover:underline"
                              >
                                View
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      )}


      {subTab === 'url' && (
      <Card>
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-brand-600" />
            <h2 className="text-[14px] font-semibold text-neutral-900">
              Product URL Analyzer
            </h2>
          </div>
          <Badge variant="warning" title={FORMULA_TOOLTIP}>
            <Info className="w-3 h-3 mr-1" />
            Estimated / Inferred
          </Badge>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!productUrl.trim()) return;
            setAnalyzingUrl(true);
            try {
              const headers = { 'Content-Type': 'application/json' };
              if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();
              const res = await fetch(`${baseUrl}/api/top-sellers/analyze-url`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ url: productUrl.trim() }),
              });
              const json = await res.json().catch(() => null);
              if (!res.ok || !json || !json.ok) {
                throw new Error((json && json.error) || 'URL analysis failed.');
              }
              setUrlResult(json.data);
              sessionStorage.removeItem('meesho_shared_url');
            } catch (err) {
              onToast({ variant: 'error', message: err.message });
            } finally {
              setAnalyzingUrl(false);
            }
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="url"
            value={productUrl}
            onChange={(e) => setProductUrl(e.target.value)}
            placeholder="Paste Meesho product URL (https://www.meesho.com/...)"
            className="flex-1 h-9 px-3 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <button
            type="submit"
            disabled={analyzingUrl}
            className="h-9 px-4 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 disabled:opacity-60 whitespace-nowrap"
          >
            {analyzingUrl ? 'Analyzing...' : 'Analyze URL'}
          </button>
        </form>

        {urlResult && (
          <div className="mt-4 pt-3 border-t border-neutral-200 grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm tabular-nums">
            <div className="col-span-2 sm:col-span-5 font-semibold text-neutral-900 truncate">
              {urlResult.title}
            </div>
            <div>
              <div className="text-xs text-muted">Price</div>
              <div className="font-semibold">₹{urlResult.price}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Rating</div>
              <div className="font-semibold">{urlResult.rating} / 5</div>
            </div>
            <div>
              <div className="text-xs text-muted">Reviews</div>
              <div className="font-semibold">{urlResult.reviewCount}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Demand Score</div>
              <div className="font-semibold">{urlResult.estimatedDemandScore}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Est. CRR</div>
              <div className="font-semibold text-warning-600">{urlResult.estimatedCrrPct}%</div>
            </div>
          </div>
        )}
      </Card>
      )}

      {subTab === 'sellers' && (
      <>
      {/* Controls */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-medium text-neutral-700">
              <span>Category:</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 px-3 rounded-sm border border-neutral-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            {data.lastUpdated && (
              <span className="text-xs text-muted">
                Last updated: {new Date(data.lastUpdated).toLocaleString()}
                {data.cached ? ' (cached 24h)' : ' (fresh)'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-sm border border-neutral-200 p-0.5 bg-neutral-50">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded-sm ${viewMode === 'grid' ? 'bg-white text-brand-600 shadow-sm' : 'text-neutral-700'}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`p-1.5 rounded-sm ${viewMode === 'table' ? 'bg-white text-brand-600 shadow-sm' : 'text-neutral-700'}`}
              >
                <Table2 className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => fetchTopSellers(category, true)}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-sm border border-neutral-200 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh (cached)
            </button>
          </div>
        </div>
      </Card>

      {/* Results / States */}
      {loading ? (
        <Card><Skeleton rows={7} /></Card>
      ) : missingKey ? (
        <Card>
          <EmptyState
            icon={KeyRound}
            title="Scraper Provider Key Required"
            description="Add an Apify, Decodo, or BrightData API key in Settings to fetch public competitor listings on the backend (cached 24h)."
            actionLabel="Go to Settings"
            onAction={onOpenSettings}
          />
        </Card>
      ) : errorMsg ? (
        <Card>
          <EmptyState
            icon={Award}
            title="Unable to Load Top Sellers"
            description={errorMsg}
            actionLabel="Retry"
            onAction={() => fetchTopSellers(category, false)}
          />
        </Card>
      ) : data.sellers.length === 0 ? (
        <Card>
          <EmptyState
            icon={Award}
            title={data.needsFetch ? 'Ready to Fetch Competitor Data' : 'No Sellers Found'}
            description={
              data.needsFetch
                ? `Click below to fetch public competitor listings for "${category}" (cached for 24h).`
                : `No public seller listings were returned for "${category}". Try another category or use the Product URL Analyzer.`
            }
            actionLabel="Fetch Competitors"
            onAction={() => fetchTopSellers(category, false, false)}
          />
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {data.sellers.map((item) => (
            <Card key={item.sellerName} className="p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-neutral-700">#{item.rank}</span>
                  <Badge variant="warning" title={FORMULA_TOOLTIP}>
                    <Info className="w-3 h-3 mr-1" />
                    Estimated
                  </Badge>
                </div>
                <div className="flex sm:block items-start gap-3">
                  {item.image && (
                    <div className="w-20 h-20 sm:w-full sm:h-36 shrink-0 rounded-md border border-neutral-200 bg-neutral-50 overflow-hidden sm:mb-2.5">
                      <img
                        src={item.image}
                        alt={item.sellerName}
                        loading="lazy"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[13px] sm:text-[14px] font-semibold text-neutral-900 line-clamp-2 mb-1">
                      {item.topProducts?.[0] || item.sellerName}
                    </h3>
                    {item.subCategory && (
                      <div className="text-xs text-muted">{item.subCategory}</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-200 space-y-2 tabular-nums">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-neutral-900">{item.priceRange}</span>
                  <span className="text-xs text-neutral-700">
                    {item.rating} / 5 ({Number(item.ratingCount || item.reviewCount || 0).toLocaleString('en-IN')})
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-neutral-700">
                  {(() => {
                    const count = Math.max(0, Number(item.ratingCount || item.reviewCount || 0));
                    const est =
                      item.estDailyOrders != null
                        ? Number(item.estDailyOrders)
                        : count > 0
                          ? Math.max(1, Math.round((count * 10) / 180))
                          : 0;
                    const isDelta = item.velocitySource === 'history_delta' && item.ratingDelta > 0;
                    return (
                      <span
                        title={
                          isDelta
                            ? `Real rating growth: +${item.ratingDelta} ratings in ${item.daysTracked} day(s) × 10`
                            : count > 0
                              ? `Calculated from ${count.toLocaleString('en-IN')} total ratings (ratings × 10 ÷ 180). Refresh next day for real rating delta.`
                              : 'No rating count available yet'
                        }
                      >
                        Est. {est > 0 ? `~${est.toLocaleString('en-IN')}/day` : '<1/day'}
                        <span
                          className={`ml-1 text-[10px] font-medium ${
                            isDelta ? 'text-success-600' : 'text-amber-700'
                          }`}
                        >
                          {isDelta
                            ? `Real Δ (+${item.ratingDelta}/${item.daysTracked}d)`
                            : count > 0
                              ? 'Rating Est.'
                              : ''}
                        </span>
                      </span>
                    );
                  })()}
                  <span>
                    Ship: {item.shippingCharges > 0 ? `₹${item.shippingCharges}` : 'Free'}
                    {item.stateCode ? ` • ${item.stateCode}` : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Score: {item.inferredScore}</span>
                  {item.productUrl && (
                    <a
                      href={item.productUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                    >
                      <span>View on Meesho</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <Table columns={columns} rows={data.sellers} rowKey="sellerName" />
        </Card>
      )}
      </>
      )}

      {subTab === 'price' && (
      <Card>
        <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900">
              Profit-Optimal Price Recommender
            </h2>
            <p className="text-xs text-muted">
              Combines competitor price + estimated CRR/RTO + shipping &amp; fees (Rule Engine).
            </p>
          </div>
          <Badge variant="warning">Estimated / Inferred</Badge>
        </div>

        <form onSubmit={runPriceRecommender} className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Competitor Price (₹)
            </span>
            <input
              type="number"
              min="50"
              value={recInput.competitorMedianPrice}
              onChange={(e) =>
                setRecInput((p) => ({ ...p, competitorMedianPrice: Number(e.target.value) }))
              }
              className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Your Cost (₹)
            </span>
            <input
              type="number"
              min="0"
              value={recInput.productCost}
              onChange={(e) =>
                setRecInput((p) => ({ ...p, productCost: Number(e.target.value) }))
              }
              className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Est. CRR (%)
            </span>
            <input
              type="number"
              min="0"
              max="100"
              value={recInput.crrPct}
              onChange={(e) =>
                setRecInput((p) => ({ ...p, crrPct: Number(e.target.value) }))
              }
              className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-medium text-neutral-700 mb-1">
              Est. RTO (%)
            </span>
            <input
              type="number"
              min="0"
              max="100"
              value={recInput.rtoPct}
              onChange={(e) =>
                setRecInput((p) => ({ ...p, rtoPct: Number(e.target.value) }))
              }
              className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={recommending}
            className="h-9 px-4 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 disabled:opacity-60 col-span-2 sm:col-span-1"
          >
            {recommending ? 'Calculating...' : 'Recommend Price'}
          </button>
        </form>

        {priceRec && (
          <div className="mt-4 space-y-2">
            <div className="p-3 rounded-md bg-success-500/10 border border-success-500/30 text-sm font-medium text-neutral-900">
              Best Option: {priceRec.best.message}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
              {priceRec.options.map((opt) => (
                <div
                  key={opt.sellingPrice}
                  className="p-2.5 rounded-sm border border-neutral-200 bg-neutral-50"
                >
                  <div className="font-semibold text-neutral-900">Sell @ ₹{opt.sellingPrice}</div>
                  <div className={opt.expectedProfit >= 0 ? 'text-success-500' : 'text-danger-500'}>
                    Profit: ₹{opt.expectedProfit} ({opt.marginPct}%)
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
      )}
    </div>
  );
}
