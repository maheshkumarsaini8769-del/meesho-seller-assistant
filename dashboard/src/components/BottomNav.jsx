import React, { useState } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  Package,
  MessageSquareText,
  Menu,
  FileSpreadsheet,
  Image as ImageIcon,
  Settings,
  Scale,
  Layers,
  Scissors,
  ShieldAlert,
  Search,
  Camera,
  Tag,
  X,
} from 'lucide-react';

const PRIMARY_MOBILE_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'top-sellers', label: 'Research', icon: TrendingUp },
  { id: 'pnl', label: 'Products', icon: Package },
  { id: 'ai-expert', label: 'Assistant', icon: MessageSquareText },
];

const MORE_ITEMS = [
  { id: 'label-crop', label: 'Label Crop', icon: Scissors },
  { id: 'fake-scanner', label: 'Fake Order Scan', icon: ShieldAlert },
  { id: 'find-product', label: 'Find My Product', icon: Search },
  { id: 'photo-listing', label: 'Photo to Listing', icon: Camera },
  { id: 'rate-card', label: 'SKU Rate Card', icon: Tag },
  { id: 'reconciliation', label: 'Payment Reconcile', icon: Scale },
  { id: 'bulk-templates', label: 'Bulk Templates', icon: Layers },
  { id: 'listing-builder', label: 'Listing Writer', icon: FileSpreadsheet },
  { id: 'image-optimizer', label: 'Image Optimizer', icon: ImageIcon },
  { id: 'settings', label: 'Settings', icon: Settings },
];

/**
 * Mobile-first 56px bottom navigation bar (5 items max) + slide-up sheet for More.
 */
export function BottomNav({ activePage, onSelect }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const isMoreActive = MORE_ITEMS.some((m) => m.id === activePage);

  return (
    <>
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-neutral-900/40">
          <div
            className="bg-white rounded-t-xl border-t border-neutral-200 p-4 shadow-md max-h-[82vh] overflow-y-auto"
            role="dialog"
            aria-label="More navigation options"
          >
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-neutral-200">
              <span className="text-[14px] font-semibold text-neutral-900">All Seller Tools</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-sm text-neutral-700 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {MORE_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      setMoreOpen(false);
                    }}
                    className={`min-h-[46px] flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left text-[13px] font-medium ${
                      isActive
                        ? 'bg-brand-50 border-brand-500 text-brand-700'
                        : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:bg-neutral-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-neutral-200 flex items-center justify-around h-14 px-1"
      >
        {PRIMARY_MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`min-w-[44px] min-h-[44px] flex flex-col items-center justify-center flex-1 py-1 rounded-sm text-[11px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                isActive ? 'text-brand-600' : 'text-neutral-700 hover:text-neutral-900'
              }`}
            >
              <Icon className="w-[18px] h-[18px] mb-0.5" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-label="More tools"
          className={`min-w-[44px] min-h-[44px] flex flex-col items-center justify-center flex-1 py-1 rounded-sm text-[11px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 ${
            isMoreActive ? 'text-brand-600' : 'text-neutral-700 hover:text-neutral-900'
          }`}
        >
          <Menu className="w-[18px] h-[18px] mb-0.5" />
          <span>More</span>
        </button>
      </nav>
    </>
  );
}
