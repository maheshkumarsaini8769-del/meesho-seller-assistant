import React from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

/**
 * B2B Data Table:
 * - Sticky header (#F1F5F9, 12px uppercase muted)
 * - Row height 48px (h-12), zebra #F1F5F9
 * - Sticky first column on horizontal scroll
 * - Right-aligned tabular-nums for numeric columns
 */
export function Table({ columns, rows, sortBy, sortDir, onSort, rowKey = 'id' }) {
  return (
    <div className="overflow-x-auto border border-neutral-200 rounded-md bg-white">
      <table className="w-full text-[14px] border-collapse">
        <thead className="bg-neutral-100 sticky top-0 z-20 border-b border-neutral-200 text-[12px] uppercase text-neutral-700">
          <tr>
            {columns.map((col, colIdx) => {
              const isSorted = sortBy === col.key;
              const isFirst = colIdx === 0;
              return (
                <th
                  key={col.key}
                  className={`px-4 py-3 font-semibold whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  } ${isFirst ? 'sticky left-0 z-30 bg-neutral-100' : ''}`}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.key)}
                      className={`inline-flex items-center gap-1 hover:text-neutral-900 focus:outline-none focus:ring-2 focus:ring-brand-500 rounded-sm ${
                        col.align === 'right' ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{col.label}</span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 text-brand-600" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 text-brand-600" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 opacity-40" />
                      )}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {rows.map((row, idx) => {
            const zebraBg = idx % 2 === 1 ? 'bg-neutral-100' : 'bg-white';
            return (
              <tr
                key={row[rowKey] ?? idx}
                className={`h-12 transition-colors duration-150 hover:bg-neutral-100 ${zebraBg}`}
              >
                {columns.map((col, colIdx) => {
                  const isFirst = colIdx === 0;
                  return (
                    <td
                      key={col.key}
                      className={`px-4 whitespace-nowrap ${
                        col.align === 'right'
                          ? 'text-right tabular-nums'
                          : 'text-left'
                      } ${isFirst ? `sticky left-0 z-10 ${zebraBg}` : ''}`}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
