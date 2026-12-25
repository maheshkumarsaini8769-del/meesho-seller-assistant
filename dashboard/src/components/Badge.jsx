import React from 'react';

export function Badge({ children, variant = 'neutral', title = '' }) {
  const styles = {
    neutral: 'bg-neutral-100 text-neutral-700',
    success: 'bg-success-50 text-success-600',
    danger: 'bg-danger-50 text-danger-600',
    warning: 'bg-warning-50 text-warning-600 border border-warning-600/30',
    brand: 'bg-brand-50 text-brand-600',
    info: 'bg-info-50 text-info-600',
  };

  return (
    <span
      title={title}
      className={`inline-flex items-center h-[22px] px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${
        styles[variant] || styles.neutral
      }`}
    >
      {children}
    </span>
  );
}
