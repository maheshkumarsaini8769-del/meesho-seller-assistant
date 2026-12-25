import React from 'react';
import { UploadCloud, Settings, LogOut } from 'lucide-react';

export function Topbar({ title, user, onOpenUpload, onOpenSettings, onLogout }) {
  return (
    <header className="h-12 md:h-14 bg-white border-b border-neutral-200 px-4 md:px-6 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <h1 className="text-[18px] md:text-[20px] font-semibold text-neutral-900 truncate">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        {user?.email && (
          <span
            className="hidden md:inline-block text-xs text-neutral-700 bg-neutral-100 px-2.5 py-1 rounded-full max-w-[180px] truncate"
            title={user.email}
          >
            {user.email}
          </span>
        )}
        {onOpenUpload && (
          <button
            type="button"
            onClick={onOpenUpload}
            aria-label="Upload reports"
            className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-sm border border-neutral-300 bg-white text-[13px] font-medium text-neutral-900 hover:bg-neutral-100 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <UploadCloud className="w-4 h-4 text-neutral-700" />
            <span className="hidden sm:inline">Upload Report</span>
            <span className="sm:hidden">Upload</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="inline-flex items-center gap-2 h-9 px-3 rounded-sm border border-neutral-300 bg-white text-[13px] font-medium text-neutral-900 hover:bg-neutral-100 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <Settings className="w-4 h-4 text-neutral-700" />
          <span className="hidden sm:inline">Settings</span>
        </button>

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign Out"
            className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-sm border border-neutral-300 bg-white text-[13px] font-medium text-neutral-700 hover:bg-neutral-100 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        )}
      </div>
    </header>
  );
}
