import React from 'react';

export function Card({ children, className = '' }) {
  return (
    <div
      className={`bg-white rounded-md border border-neutral-200 p-5 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}
