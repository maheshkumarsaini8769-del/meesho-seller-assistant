import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { Layers, UploadCloud } from 'lucide-react';
import { Sidebar, ALL_NAV_ITEMS } from './components/Sidebar';
import { BottomNav } from './components/BottomNav';
import { Topbar } from './components/Topbar';
import { Toast } from './components/Toast';
import { Card } from './components/Card';
import { EmptyState } from './components/EmptyState';
import { LandingAuth } from './pages/LandingAuth';

const ProfitCalculator = lazy(() => import('./pages/ProfitCalculator').then((m) => ({ default: m.ProfitCalculator })));
const PnlDashboard = lazy(() => import('./pages/PnlDashboard').then((m) => ({ default: m.PnlDashboard })));
const ListingBuilder = lazy(() => import('./pages/ListingBuilder').then((m) => ({ default: m.ListingBuilder })));
const ImageOptimizer = lazy(() => import('./pages/ImageOptimizer').then((m) => ({ default: m.ImageOptimizer })));
const TopSellers = lazy(() => import('./pages/TopSellers').then((m) => ({ default: m.TopSellers })));
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));
const AiExpert = lazy(() => import('./pages/AiExpert').then((m) => ({ default: m.AiExpert })));
const PaymentReconciliation = lazy(() => import('./pages/PaymentReconciliation').then((m) => ({ default: m.PaymentReconciliation })));
const BulkTemplateStudio = lazy(() => import('./pages/BulkTemplateStudio').then((m) => ({ default: m.BulkTemplateStudio })));
const SellerTools = lazy(() => import('./pages/SellerTools').then((m) => ({ default: m.SellerTools })));

const IS_LOCALHOST =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const DEFAULT_BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL ||
  (IS_LOCALHOST ? 'http://localhost:8787' : 'https://meesho-seller-backend.onrender.com');

const VALID_PAGES = new Set(ALL_NAV_ITEMS.map((n) => n.id));

class ChunkErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    if (!sessionStorage.getItem('meesho_chunk_reloaded')) {
      sessionStorage.setItem('meesho_chunk_reloaded', '1');
      window.location.reload();
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 text-center space-y-3">
          <div className="text-sm font-semibold text-neutral-900">App update ready</div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="h-9 px-4 rounded-lg bg-brand-600 text-white text-xs font-semibold"
          >
            Tap to Refresh
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function getInitialPage() {
  const hash = window.location.hash.replace(/^#/, '');
  if (VALID_PAGES.has(hash)) return hash;
  const saved = localStorage.getItem('meesho_active_page');
  if (saved && VALID_PAGES.has(saved)) return saved;
  return 'dashboard';
}

export default function App() {
  const [activePage, setActivePage] = useState(getInitialPage);
  const [collapsed, setCollapsed] = useState(false);
  const [toast, setToast] = useState(null);
  const [backendUrl, setBackendUrl] = useState(() => {
    const saved = localStorage.getItem('meesho_backend_url');
    if (!saved) return DEFAULT_BACKEND_URL;
    if (!IS_LOCALHOST && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(saved)) {
      return DEFAULT_BACKEND_URL;
    }
    return saved;
  });
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem('meesho_api_key') || ''
  );
  const [authUser, setAuthUser] = useState(() => {
    try {
      const raw = localStorage.getItem('meesho_auth_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const handleSelectPage = useCallback((pageId) => {
    if (!VALID_PAGES.has(pageId)) return;
    setActivePage(pageId);
    localStorage.setItem('meesho_active_page', pageId);
    window.history.replaceState(null, '', `#${pageId}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#/, '');
      if (VALID_PAGES.has(hash)) {
        setActivePage(hash);
        localStorage.setItem('meesho_active_page', hash);
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleToast = useCallback((nextToast) => {
    setToast(nextToast);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => setCollapsed(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Handle ?pair=XXXXXX, ?shared=file, ?shared=url from QR / Web Share Target
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pairCode = params.get('pair');
    const sharedType = params.get('shared');
    const base = backendUrl.replace(/\/+$/, '');

    if (pairCode && /^\d{6}$/.test(pairCode)) {
      fetch(`${base}/api/sync/pair`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pairingCode: pairCode }),
      })
        .then((r) => r.json())
        .then((json) => {
          if (json && json.ok) {
            localStorage.setItem('meesho_sync_token', json.data.sessionToken);
            handleToast({ variant: 'success', message: 'Device paired via QR code.' });
          }
        })
        .catch(() => {});
      window.history.replaceState({}, '', '/');
    }

    if (sharedType === 'file' && 'caches' in window) {
      caches.open('meesho-seller-share-v1').then(async (cache) => {
        const res = await cache.match('/shared-report');
        if (!res) return;
        const blob = await res.blob();
        const filename = res.headers.get('X-Shared-Filename') || 'shared-report.csv';
        const fd = new FormData();
        fd.append('file', blob, filename);
        const up = await fetch(`${base}/api/csv/upload`, { method: 'POST', body: fd });
        const json = await up.json().catch(() => null);
        await cache.delete('/shared-report');
        if (up.ok && json && json.ok) {
          setActivePage('pnl');
          handleToast({
            variant: 'success',
            message: `Imported ${json.data.processedRows} shared rows (${json.data.reportType}).`,
          });
        }
      });
      window.history.replaceState({}, '', '/');
    }

    if (sharedType === 'url' && 'caches' in window) {
      caches.open('meesho-seller-share-v1').then(async (cache) => {
        const res = await cache.match('/shared-url');
        if (!res) return;
        const urlText = await res.text();
        await cache.delete('/shared-url');
        if (urlText) {
          sessionStorage.setItem('meesho_shared_url', urlText.trim());
          setActivePage('top-sellers');
        }
      });
      window.history.replaceState({}, '', '/');
    }
  }, [backendUrl, handleToast]);

  const currentNav = ALL_NAV_ITEMS.find((n) => n.id === activePage) || ALL_NAV_ITEMS[0];

  const handleAuthSuccess = ({ token, user }) => {
    localStorage.setItem('meesho_auth_token', token);
    localStorage.setItem('meesho_auth_user', JSON.stringify(user));
    setAuthUser(user);
    handleToast({ variant: 'success', message: `Signed in as ${user.email}` });
  };

  const handleLogout = () => {
    localStorage.removeItem('meesho_auth_token');
    localStorage.removeItem('meesho_auth_user');
    setAuthUser(null);
  };

  if (!authUser) {
    return (
      <>
        <LandingAuth backendUrl={backendUrl} onAuthSuccess={handleAuthSuccess} />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-neutral-50 text-neutral-900">
      <Sidebar
        activePage={activePage}
        onSelect={handleSelectPage}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          title={currentNav.label}
          user={authUser}
          onOpenUpload={() => handleSelectPage('pnl')}
          onOpenSettings={() => handleSelectPage('settings')}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-4 md:p-6 pb-20 md:pb-6 max-w-[1440px] w-full mx-auto">
          <div className="md:hidden flex items-center gap-2 overflow-x-auto pb-2.5 mb-3 border-b border-neutral-200 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {[
              { id: 'dashboard', label: 'Calculator' },
              { id: 'bulk-templates', label: 'Bulk Listing' },
              { id: 'label-crop', label: 'Label Crop' },
              { id: 'fake-scanner', label: 'Fake Order Scan' },
              { id: 'find-product', label: 'Find My Product' },
              { id: 'photo-listing', label: 'Photo to Listing' },
              { id: 'rate-card', label: 'SKU Rate Card' },
              { id: 'reconciliation', label: 'Reconcile' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => handleSelectPage(pill.id)}
                className={`shrink-0 h-8 px-3 rounded-full text-xs font-semibold border transition ${
                  activePage === pill.id
                    ? 'bg-brand-600 border-brand-600 text-white'
                    : 'bg-white border-neutral-200 text-neutral-700'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <ChunkErrorBoundary>
          <Suspense
            fallback={
              <div className="p-6 text-sm text-neutral-500">Loading...</div>
            }
          >
          {activePage === 'dashboard' && (
            <ProfitCalculator
              backendUrl={backendUrl}
              apiKey={apiKey}
              onToast={handleToast}
            />
          )}

          {activePage === 'reconciliation' && (
            <PaymentReconciliation
              backendUrl={backendUrl}
              apiKey={apiKey}
              onToast={handleToast}
            />
          )}

          {activePage === 'bulk-templates' && (
            <BulkTemplateStudio
              backendUrl={backendUrl}
              apiKey={apiKey}
              onToast={handleToast}
            />
          )}

          {['seller-tools', 'label-crop', 'fake-scanner', 'find-product', 'photo-listing', 'rate-card'].includes(activePage) && (
            <SellerTools
              backendUrl={backendUrl}
              apiKey={apiKey}
              onToast={handleToast}
              lockedTab={activePage === 'seller-tools' ? null : activePage}
            />
          )}

          {activePage === 'pnl' && (
            <PnlDashboard
              backendUrl={backendUrl}
              apiKey={apiKey}
              onToast={handleToast}
            />
          )}

          {activePage === 'listing-builder' && (
            <ListingBuilder
              backendUrl={backendUrl}
              apiKey={apiKey}
              onToast={handleToast}
            />
          )}

          {activePage === 'image-optimizer' && (
            <ImageOptimizer
              backendUrl={backendUrl}
              apiKey={apiKey}
              onToast={handleToast}
            />
          )}

          {activePage === 'top-sellers' && (
            <TopSellers
              backendUrl={backendUrl}
              apiKey={apiKey}
              onToast={handleToast}
              onOpenSettings={() => handleSelectPage('settings')}
            />
          )}

          {activePage === 'ai-expert' && (
            <AiExpert
              backendUrl={backendUrl}
              apiKey={apiKey}
              onToast={handleToast}
              onOpenUpload={() => handleSelectPage('pnl')}
            />
          )}

          {activePage === 'settings' && (
            <Settings
              backendUrl={backendUrl}
              apiKey={apiKey}
              onSaveConnection={({ backendUrl: nextUrl, apiKey: nextKey }) => {
                localStorage.setItem('meesho_backend_url', nextUrl);
                localStorage.setItem('meesho_api_key', nextKey);
                setBackendUrl(nextUrl);
                setApiKey(nextKey);
              }}
              onToast={handleToast}
            />
          )}

          {!VALID_PAGES.has(activePage) && (
            <Card>
              <EmptyState
                icon={Layers}
                title="Page Not Found"
                description="Select a tool from the navigation menu."
                actionLabel="Back to Profit Calculator"
                onAction={() => handleSelectPage('dashboard')}
              />
            </Card>
          )}
          </Suspense>
          </ChunkErrorBoundary>
        </main>
      </div>

      <BottomNav activePage={activePage} onSelect={handleSelectPage} />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
