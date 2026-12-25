import React, { useState } from 'react';
import { Image as ImageIcon, Upload, Download, Lightbulb, Package } from 'lucide-react';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { Skeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';

export function ImageOptimizer({ backendUrl, apiKey, onToast }) {
  const [file, setFile] = useState(null);
  const [dims, setDims] = useState({ lengthCm: 28, widthCm: 22, heightCm: 4 });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const baseUrl = backendUrl.replace(/\/+$/, '');

  const liveVolKg = (
    ((Number(dims.lengthCm) || 0) *
      (Number(dims.widthCm) || 0) *
      (Number(dims.heightCm) || 0)) /
    5000
  ).toFixed(2);

  const handleOptimize = async (e) => {
    e.preventDefault();
    if (!file) {
      onToast({ variant: 'error', message: 'Please select a front product image first.' });
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('lengthCm', String(dims.lengthCm));
      formData.append('widthCm', String(dims.widthCm));
      formData.append('heightCm', String(dims.heightCm));

      const headers = {};
      if (apiKey && apiKey.trim()) headers['x-api-key'] = apiKey.trim();

      const res = await fetch(`${baseUrl}/api/image/optimize`, {
        method: 'POST',
        headers,
        body: formData,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        throw new Error((json && json.error) || `Optimization failed (${res.status})`);
      }

      setResult(json.data);
      onToast({
        variant: 'success',
        message: 'Generated 3 variations (1080×1080, <200KB each).',
      });
    } catch (err) {
      onToast({
        variant: 'error',
        message: err.message || 'Image optimization failed.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload & Dimensions */}
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-brand-600" />
              <h2 className="text-lg font-semibold text-neutral-900">
                Front Image Optimizer
              </h2>
            </div>
            <Badge variant="neutral">1080×1080 · &lt;200KB</Badge>
          </div>

          <form onSubmit={handleOptimize} className="space-y-4">
            <label className="block">
              <span className="block text-xs font-medium text-neutral-700 mb-1">
                Product Front Image (JPG, PNG, WebP)
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-neutral-700 file:mr-3 file:py-2 file:px-3.5 file:rounded-sm file:border-0 file:text-xs file:font-semibold file:bg-brand-600/10 file:text-brand-600 hover:file:bg-brand-600/20"
              />
            </label>

            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">
                  Length (cm)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={dims.lengthCm}
                  onChange={(e) => setDims((d) => ({ ...d, lengthCm: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">
                  Width (cm)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={dims.widthCm}
                  onChange={(e) => setDims((d) => ({ ...d, widthCm: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1">
                  Height (cm)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={dims.heightCm}
                  onChange={(e) => setDims((d) => ({ ...d, heightCm: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-sm border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted">
                Test variations manually on Meesho Supplier Panel. Extension never uploads.
              </span>
              <button
                type="submit"
                disabled={loading}
                className="h-9 px-4 inline-flex items-center gap-2 rounded-sm bg-brand-600 text-white text-sm font-medium hover:bg-brand-500 disabled:opacity-60 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <Upload className="w-4 h-4" />
                {loading ? 'Optimizing...' : 'Generate Variations'}
              </button>
            </div>
          </form>
        </Card>

        {/* Volumetric Weight Card */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Package className="w-5 h-5 text-brand-600" />
              <h2 className="text-lg font-semibold text-neutral-900">
                Volumetric Weight
              </h2>
            </div>
            <p className="text-xs text-muted mb-4">
              Courier formula: <code className="font-mono">(L × W × H) ÷ 5000</code>
            </p>

            <div className="text-2xl font-bold text-neutral-900 tabular-nums">
              {liveVolKg} kg{' '}
              <span className="text-sm font-medium text-muted">
                ({Math.round(Number(liveVolKg) * 1000)} g)
              </span>
            </div>
          </div>

          {result && (
            <div className="mt-4 pt-4 border-t border-neutral-200 flex items-center justify-between">
              <div className="text-xs text-neutral-700">
                Subject box ratio: <strong>{Math.round(result.subjectBoxRatio * 100)}%</strong>
              </div>
              <a
                href={`${baseUrl}/api/image/zip/${result.jobId}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-brand-600 text-white text-xs font-semibold hover:bg-brand-500 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download All (.zip)
              </a>
            </div>
          )}
        </Card>
      </div>

      {/* Results Preview Grid */}
      {loading ? (
        <Card>
          <Skeleton rows={5} />
        </Card>
      ) : !result ? (
        <Card>
          <EmptyState
            icon={ImageIcon}
            title="No image variations yet"
            description="Upload a front product image above to generate 3 Meesho-ready 1080×1080 (<200KB) variations and download them as a zip."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 p-3.5 rounded-md bg-brand-50 border border-brand-500/30 text-sm text-neutral-900">
            <Lightbulb className="w-4 h-4 text-brand-600 shrink-0" />
            <span>
              <strong>Recommended Compact Variation:</strong> {result.recommendationReason}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {result.variations.map((v) => {
              const isRecommended = v.id === result.recommendedId;
              return (
                <Card
                  key={v.id}
                  className={isRecommended ? 'ring-2 ring-brand-500' : ''}
                >
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-md font-semibold text-neutral-900">
                      {v.label}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      {isRecommended && (
                        <Badge variant="brand">Suggested</Badge>
                      )}
                      <Badge variant={v.sizeKb < 200 ? 'success' : 'danger'}>
                        {v.sizeKb} KB
                      </Badge>
                    </div>
                  </div>

                  <div className="aspect-square rounded-sm border border-neutral-200 bg-white overflow-hidden mb-3 flex items-center justify-center">
                    <img
                      src={v.dataUrl}
                      alt={v.label}
                      className="w-full h-full object-contain"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      {v.width}×{v.height} px
                    </span>
                    <a
                      href={v.dataUrl}
                      download={v.filename}
                      className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download JPG
                    </a>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
