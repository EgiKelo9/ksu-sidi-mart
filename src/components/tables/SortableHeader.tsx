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
      className={`h-11 ${align === 'right' ? 'text-right' : 'text-left'} ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(columnKey)}
        className={`group inline-flex items-center gap-1 uppercase tracking-wide font-semibold text-xs whitespace-nowrap cursor-pointer select-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xs ${
          align === 'right' ? 'justify-end ml-auto' : 'justify-start'
        } ${
          isActive
            ? 'text-[#2563EB]'
            : 'text-[#475569] hover:text-[#0F172A]'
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
            className="w-3.5 h-3.5 text-[#475569] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 shrink-0 transition-opacity"
            aria-hidden="true"
          />
        )}
      </button>
    </th>
  );
}
