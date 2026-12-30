import React from 'react';
import {
  LayoutDashboard,
  Package,
  FileSpreadsheet,
  Image as ImageIcon,
  TrendingUp,
  MessageSquareText,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Layers,
  Scissors,
  ShieldAlert,
  Search,
  Camera,
  Tag,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'reconciliation', label: 'Payment Reconcile', icon: Scale },
  { id: 'bulk-templates', label: 'Bulk Templates', icon: Layers },
  { id: 'label-crop', label: 'Label Crop', icon: Scissors },
  { id: 'fake-scanner', label: 'Fake Order Scan', icon: ShieldAlert },
  { id: 'find-product', label: 'Find My Product', icon: Search },
  { id: 'photo-listing', label: 'Photo to Listing', icon: Camera },
  { id: 'rate-card', label: 'SKU Rate Card', icon: Tag },
  { id: 'pnl', label: 'Products / P&L', icon: Package },
  { id: 'top-sellers', label: 'Market Research', icon: TrendingUp },
  { id: 'listing-builder', label: 'Listing Writer', icon: FileSpreadsheet },
  { id: 'image-optimizer', label: 'Image Optimizer', icon: ImageIcon },
  { id: 'ai-expert', label: 'Business Assistant', icon: MessageSquareText },
];

export const SETTINGS_ITEM = { id: 'settings', label: 'Settings', icon: Settings };

export const ALL_NAV_ITEMS = [...NAV_ITEMS, SETTINGS_ITEM];

export function Sidebar({ activePage, onSelect, collapsed, onToggleCollapse }) {
  const renderNavBtn = (item) => {
    const Icon = item.icon;
    const isActive = activePage === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelect(item.id)}
        title={collapsed ? item.label : undefined}
        className={`w-full flex items-center gap-3 px-4 py-2.5 text-[14px] font-medium transition-colors duration-150 relative focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-500 ${
          isActive
            ? 'bg-brand-50 text-brand-600'
            : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
        }`}
      >
        {isActive && (
          <span
            className="absolute left-0 top-0 bottom-0 w-[3px] bg-brand-600"
            aria-hidden="true"
          />
        )}
        <Icon className="w-[18px] h-[18px] shrink-0" />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </button>
    );
  };

  return (
    <aside
      className={`hidden md:flex bg-white border-r border-neutral-200 flex-col shrink-0 transition-all duration-150 ease-out ${
        collapsed ? 'w-16' : 'w-[240px]'
      }`}
    >
      <div className="h-14 px-4 flex items-center justify-between border-b border-neutral-200">
        {!collapsed && (
          <span className="font-semibold text-[15px] text-neutral-900 truncate">
            Meesho Seller
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="p-1.5 rounded-sm text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          {collapsed ? (
            <PanelLeftOpen className="w-[18px] h-[18px]" />
          ) : (
            <PanelLeftClose className="w-[18px] h-[18px]" />
          )}
        </button>
      </div>

      <nav className="flex-1 py-3 space-y-0.5" aria-label="Main navigation">
        {NAV_ITEMS.map(renderNavBtn)}
      </nav>

      <div className="py-2 border-t border-neutral-200">
        {renderNavBtn(SETTINGS_ITEM)}
      </div>
    </aside>
  );
}
