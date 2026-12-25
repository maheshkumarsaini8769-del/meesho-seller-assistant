import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, 3000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.variant === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-16 right-4 z-50 max-w-[360px] w-[calc(100vw-2rem)] flex items-center gap-2.5 px-4 py-3 rounded-md shadow-sm bg-white border border-neutral-200 border-l-[3px] text-[14px] font-medium text-neutral-900 transition-all duration-150 ease-out ${
        isError ? 'border-l-danger-600' : 'border-l-success-600'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 text-danger-600 shrink-0" />
      ) : (
        <CheckCircle2 className="w-4 h-4 text-success-600 shrink-0" />
      )}
      <span className="flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 rounded-sm text-muted hover:text-neutral-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
