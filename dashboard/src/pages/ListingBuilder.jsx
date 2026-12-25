import React, { useState } from 'react';
import {
  PenLine,
  FileSpreadsheet,
  Plus,
  Trash2,
  Download,
  Info,
  Copy,
} from 'lucide-react';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';

const INITIAL_PRODUCT = {
  sku: '',
  title: '',
  category: 'Women Kurtis',
  brand: 'Generic',
  sellingPrice: 499,
  mrp: 899,
  gstPct: 5,
  hsnCode: '6204',
  weightGrams: 250,
  lengthCm: 28,
  widthCm: 22,
  heightCm: 4,
  size: 'M',
  color: '',
  material: '',
  countryOfOrigin: 'India',
  description: '',
  keywords: '',
  frontImageUrl: '',
  image2Url: '',
  image3Url: '',
};

export function ListingBuilder({ backendUrl, apiKey, onToast }) {
  const [product, setProduct] = useState(INITIAL_PRODUCT);
  const [batch, setBatch] = useState([]);

  // AI Helper state (uses server-side key from backend/.env)
  const [aiProvider, setAiProvider] = useState('gemini');
  const [aiSummary, setAiSummary] = useState('');
  const [aiAttributes, setAiAttributes] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [exporting, setExporting] = useState(false);

  const baseUrl = backendUrl.replace(/\/+$/, '');

  const handleCopy = async (label, text) => {
    if (!text || !String(text).trim()) {
      onToast({ variant: 'error', message: `Nothing to copy for ${label}.` });
      return;
    }
    try {
      await navigator.clipboard.writeText(String(text));
      onToast({ variant: 'success', message: `${label} copied to clipboard.` });
    } catch {
      onToast({ variant: 'error', message: `Could not copy ${label}.` });
    }
  };

  const handleField = (field) => (e) => {
    const value = e.target.value;
    setProduct((prev) => ({
      ...prev,
      [field]: field === 'title' ? value.slice(0, 60) : value,
    }));
  };

  const handleGenerateAi = async (e) => {
    e.preventDefault();
    if (!aiSummary.trim()) {
      onToast({ variant: 'error', message: 'Enter a short product summary for AI.' });
      return;
    }

    setGeneratingAi(true);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();

      const res = await fetch(`${baseUrl}/api/ai/listing-copy`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          provider: aiProvider,
          productSummary: aiSummary.trim(),
          category: product.category,
          attributes: aiAttributes.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || `AI request failed (${res.status})`);
      }

      const { title, description, keywords } = json.data;
      setProduct((prev) => ({
        ...prev,
        title: (title || '').slice(0, 60),
        description: description || '',
        keywords: Array.isArray(keywords) ? keywords.join(', ') : String(keywords || ''),
      }));

      onToast({ variant: 'success', message: 'AI copy generated. Review & edit before export.' });
    } catch (err) {
      onToast({ variant: 'error', message: err.message || 'AI generation failed.' });
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleAddToBatch = () => {
    if (!product.sku.trim() || !product.title.trim()) {
      onToast({ variant: 'error', message: 'SKU ID and Product Title are required.' });
      return;
    }
    setBatch((prev) => [...prev, { ...product, id: crypto.randomUUID() }]);
    setProduct((prev) => ({ ...INITIAL_PRODUCT, category: prev.category, brand: prev.brand }));
    onToast({ variant: 'success', message: 'Added product to bulk export batch.' });
  };

  const handleRemoveFromBatch = (id) => {
    setBatch((prev) => prev.filter((item) => item.id !== id));
  };

  const handleExportXlsx = async () => {
    const rowsToExport =
      batch.length > 0
        ? batch
        : product.sku.trim() && product.title.trim()
        ? [product]
        : [];

    if (rowsToExport.length === 0) {
      onToast({
        variant: 'error',
        message: 'Fill in SKU & Title (or add items to the batch) before exporting.',
      });
      return;
    }

    setExporting(true);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();

      const res = await fetch(`${baseUrl}/api/listing/export-xlsx`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ products: rowsToExport }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error((json && json.error) || `Export failed (${res.status})`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'meesho-bulk-catalogue.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      onToast({
        variant: 'success',
        message: `Exported ${rowsToExport.length} product(s) to meesho-bulk-catalogue.xlsx.`,
      });
    } catch (err) {
      onToast({ variant: 'error', message: err.message || 'Excel export failed.' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Info Banner */}
      <div className="flex items-center justify-between flex-wrap gap-3 p-3.5 rounded-md bg-brand-600/5 border border-brand-600/20 text-sm text-neutral-700">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-brand-600 shrink-0" />
          <span>
            Generates official Meesho Bulk Catalogue <strong>.xlsx</strong> files. Upload manually in Meesho Supplier Panel → Catalog Upload.
          </span>
        </div>
        <a
          href={`${baseUrl}/api/listing/sample-xlsx`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"
        >
          <Download className="w-3.5 h-3.5" />
          Sample .xlsx Template
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Listing Writer */}
        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <PenLine className="w-4 h-4 text-brand-600" />
              <h2 className="text-[14px] font-semibold text-neutral-900">
                Listing Writer
              </h2>
            </div>
            <Badge variant="neutral">Text Only · No Math</Badge>
          </div>

          <form onSubmit={handleGenerateAi} className="space-y-3.5">
            <div>
              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">
                  Provider
                </span>
                <select
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="gemini">Google Gemini (3.8 Flash)</option>
                  <option value="groq">Groq (Llama 3.3)</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                Product Summary
              </span>
              <textarea
                rows={3}
                value={aiSummary}
                onChange={(e) => setAiSummary(e.target.value)}
                placeholder="e.g., Women's black 100% cotton straight kurti with floral print, 3/4 sleeves, calf length, daily office wear"
                className="w-full p-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                Key Attributes (optional)
              </span>
              <input
                type="text"
                value={aiAttributes}
                onChange={(e) => setAiAttributes(e.target.value)}
                placeholder="Fabric: Cotton, Fit: Regular, Wash: Machine"
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <button
              type="submit"
              disabled={generatingAi}
              className="w-full h-9 inline-flex items-center justify-center gap-2 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 disabled:opacity-60 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <PenLine className="w-4 h-4" />
              {generatingAi ? 'Generating Copy...' : 'Generate Title, Description & Keywords'}
            </button>
          </form>
        </Card>

        {/* Product Details Form */}
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-brand-600" />
              <h2 className="text-lg font-semibold text-neutral-900">
                Product Details
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const tpl = {
                    category: product.category,
                    gstPct: product.gstPct,
                    hsnCode: product.hsnCode,
                    weightGrams: product.weightGrams,
                    size: product.size,
                    color: product.color,
                    material: product.material,
                    price: product.price,
                    mrp: product.mrp,
                  };
                  localStorage.setItem('meesho_listing_template', JSON.stringify(tpl));
                  onToast({ variant: 'success', message: 'Default listing template saved.' });
                }}
                className="px-2.5 py-1 rounded-sm border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
              >
                Save Template
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    const raw = localStorage.getItem('meesho_listing_template');
                    if (!raw) {
                      onToast({ variant: 'error', message: 'No saved template yet.' });
                      return;
                    }
                    const tpl = JSON.parse(raw);
                    setProduct((prev) => ({ ...prev, ...tpl }));
                    onToast({ variant: 'success', message: 'Saved template loaded.' });
                  } catch {
                    onToast({ variant: 'error', message: 'Failed to load template.' });
                  }
                }}
                className="px-2.5 py-1 rounded-sm border border-brand-600/30 bg-brand-50 text-xs font-medium text-brand-600 hover:bg-brand-600/10"
              >
                Load Template
              </button>
              <span className="text-xs text-muted">
                Title: {product.title.length}/60 chars
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                SKU ID *
              </span>
              <input
                type="text"
                value={product.sku}
                onChange={handleField('sku')}
                placeholder="KURTI-BLK-M"
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                Product Title * (≤60 chars)
              </span>
              <input
                type="text"
                maxLength={60}
                value={product.title}
                onChange={handleField('title')}
                placeholder="Women Cotton Printed Straight Kurti Black"
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                Category
              </span>
              <input
                type="text"
                value={product.category}
                onChange={handleField('category')}
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                Meesho Price (₹)
              </span>
              <input
                type="number"
                min="0"
                value={product.sellingPrice}
                onChange={handleField('sellingPrice')}
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                MRP (₹)
              </span>
              <input
                type="number"
                min="0"
                value={product.mrp}
                onChange={handleField('mrp')}
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                GST %
              </span>
              <input
                type="number"
                min="0"
                max="28"
                value={product.gstPct}
                onChange={handleField('gstPct')}
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                HSN Code
              </span>
              <input
                type="text"
                value={product.hsnCode}
                onChange={handleField('hsnCode')}
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                Weight (gms)
              </span>
              <input
                type="number"
                min="0"
                value={product.weightGrams}
                onChange={handleField('weightGrams')}
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                Size
              </span>
              <input
                type="text"
                value={product.size}
                onChange={handleField('size')}
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                Color
              </span>
              <input
                type="text"
                value={product.color}
                onChange={handleField('color')}
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                Material
              </span>
              <input
                type="text"
                value={product.material}
                onChange={handleField('material')}
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>

            <div className="sm:col-span-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-neutral-700">
                  Description
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('Description', product.description)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
              </div>
              <textarea
                rows={3}
                value={product.description}
                onChange={handleField('description')}
                className="w-full p-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="sm:col-span-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-neutral-700">
                  Search Keywords (comma-separated)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('Keywords', product.keywords)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
              </div>
              <input
                type="text"
                value={product.keywords}
                onChange={handleField('keywords')}
                placeholder="cotton kurti, black kurti, daily wear"
                className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 mt-4 pt-3 border-t border-neutral-200">
            <button
              type="button"
              onClick={handleAddToBatch}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-sm border border-neutral-200 text-sm font-medium text-neutral-700 hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <Plus className="w-4 h-4" />
              Add to Batch ({batch.length})
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={handleExportXlsx}
              className="h-9 px-4 inline-flex items-center gap-1.5 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Exporting...' : 'Export Bulk Excel (.xlsx)'}
            </button>
          </div>
        </Card>
      </div>

      {/* Batch Queue */}
      {batch.length > 0 && (
        <Card>
          <h3 className="text-md font-semibold text-neutral-900 mb-3">
            Bulk Export Batch ({batch.length} items)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs uppercase text-muted text-left">
                <tr>
                  <th className="px-3 py-2">SKU</th>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2 text-right">Price</th>
                  <th className="px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/70">
                {batch.map((item) => (
                  <tr key={item.id} className="h-11 hover:bg-[#F1F5F9]">
                    <td className="px-3 font-medium">{item.sku}</td>
                    <td className="px-3">{item.title}</td>
                    <td className="px-3 text-muted">{item.category}</td>
                    <td className="px-3 text-right tabular-nums">₹{item.sellingPrice}</td>
                    <td className="px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveFromBatch(item.id)}
                        aria-label={`Remove ${item.sku}`}
                        className="p-1.5 text-muted hover:text-danger-500 rounded-sm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
