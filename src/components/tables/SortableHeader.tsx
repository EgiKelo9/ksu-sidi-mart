'use client';

import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { SortDirection } from '@/types/common';

interface SortableHeaderProps<K extends string> {
  label: string;
  columnKey: K;
  activeSortBy: K;
  activeSortDir: SortDirection;
  onSort: (columnKey: K) => void;
  align?: 'left' | 'right';
  className?: string;
}

export function SortableHeader<K extends string>({
  label,
  columnKey,
  activeSortBy,
  activeSortDir,
  onSort,
  align = 'left',
  className = '',
}: SortableHeaderProps<K>) {
  const isActive = activeSortBy === columnKey;
  const ariaSort = isActive
    ? activeSortDir === 'asc'
      ? 'ascending'
      : 'descending'
    : 'none';

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={`${align === 'right' ? 'text-right' : 'text-left'} ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(columnKey)}
        className={`group inline-flex items-center gap-1 uppercase tracking-wider font-semibold text-[11px] whitespace-nowrap cursor-pointer select-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 rounded-xs ${
          align === 'right' ? 'justify-end ml-auto' : 'justify-start'
        } ${
          isActive
            ? 'text-[#2563EB]'
            : 'text-slate-400 hover:text-slate-700'
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          activeSortDir === 'asc' ? (
            <ArrowUp className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
          ) : (
            <ArrowDown className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown
            className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors"
            aria-hidden="true"
          />
        )}
      </button>
    </th>
  );
}
