'use client';

import { formatNumber } from '@/lib/formatters';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  itemLabel?: string;
  pageSizeOptions?: number[];
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
}

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export function Pagination({
  page,
  pageSize,
  total,
  itemLabel = 'transaksi',
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  const pages: Array<number | 'ellipsis'> = [];
  if (totalPages <= 5) {
    for (let i = 1; i <= totalPages; i += 1) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push('ellipsis');
    const low = Math.max(2, page - 1);
    const high = Math.min(totalPages - 1, page + 1);
    for (let i = low; i <= high; i += 1) pages.push(i);
    if (page < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
  }

  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pt-4 border-t border-[#E2E8F0] text-sm text-[#475569]">
      <div className="flex flex-wrap items-center gap-4">
        <p className="tabular-nums text-sm text-[#475569]">
          <span className="font-medium text-[#0F172A]">
            {formatNumber(start)}–{formatNumber(end)}
          </span>{' '}
          dari <span className="font-medium text-[#0F172A]">{formatNumber(total)}</span>{' '}
          {itemLabel}
        </p>

        {onPageSizeChange && (
          <label className="inline-flex items-center gap-2 text-sm text-[#475569]">
            <span>Baris per halaman:</span>
            <select
              aria-label="Baris per halaman"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-10 px-3 rounded-lg border border-[#64748B] bg-white text-sm font-medium text-[#0F172A] tabular-nums cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="h-10 px-3.5 rounded-lg border border-[#64748B] bg-white text-sm font-medium text-[#0F172A] hover:bg-slate-50 disabled:border-[#E2E8F0] disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          Sebelumnya
        </button>

        {pages.map((p, idx) =>
          p === 'ellipsis' ? (
            <span key={`e-${idx}`} className="px-2 text-[#475569] select-none">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === page ? 'page' : undefined}
              className={`min-w-[40px] h-10 px-2.5 rounded-lg text-sm font-semibold tabular-nums transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                p === page
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="h-10 px-3.5 rounded-lg border border-[#64748B] bg-white text-sm font-medium text-[#0F172A] hover:bg-slate-50 disabled:border-[#E2E8F0] disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}
