import React from 'react';

export function Skeleton({ rows = 4 }) {
  return (
    <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-4 bg-neutral-200 rounded-sm"
          style={{ width: `${95 - (i % 3) * 12}%` }}
        />
      ))}
    </div>
  );
}
