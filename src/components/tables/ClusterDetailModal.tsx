'use client';

import { useEffect, useRef } from 'react';
import { AlertTriangle, Search, SearchX, X } from 'lucide-react';
import { CategoryBadge } from '@/components/cards/CategoryBadge';
import { ClusterBadge, ClusterShapeIcon } from '@/components/cards/ClusterBadge';
import { Pagination } from '@/components/layout/Pagination';
import { SortableHeader } from '@/components/tables/SortableHeader';
import { formatNumber } from '@/lib/formatters';
import type {
  FsnClusterLabel,
  StockActionableCounts,
  StockItemClusterRow,
} from '@/types/clustering';
import type {
  ClusterDetailPreset,
  ClusterDetailSortKey,
  SortDirection,
} from '@/types/common';

interface ClusterDetailModalProps {
  open: boolean;
  onClose: () => void;
  rows: StockItemClusterRow[];
  total: number;
  page: number;
  pageSize: number;
  searchValue: string;
  sortBy: ClusterDetailSortKey;
  sortDir: SortDirection;
  preset: ClusterDetailPreset;
  activeSingleCluster?: FsnClusterLabel | null;
  actionableCounts?: StockActionableCounts;
  onSearchChange: (val: string) => void;
  onSort: (columnKey: ClusterDetailSortKey) => void;
  onPresetChange: (nextPreset: ClusterDetailPreset) => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
  loading?: boolean;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ClusterDetailModal({
  open,
  onClose,
  rows,
  total,
  page,
  pageSize,
  searchValue,
  sortBy,
  sortDir,
  preset,
  activeSingleCluster = null,
  actionableCounts,
  onSearchChange,
  onSort,
  onPresetChange,
  onPageChange,
  onPageSizeChange,
  loading = false,
}: ClusterDetailModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Fokus awal di dalam modal
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const allCount = actionableCounts?.allScopedItems ?? total;
  const fastStockoutCount = actionableCounts?.fastStockoutCount ?? 0;
  const nonOverstockCount = actionableCounts?.nonOverstockCount ?? 0;

  const hideSegmentColumn =
    preset === 'fast_stockout' ||
    preset === 'non_overstock' ||
    Boolean(activeSingleCluster);
  const colSpan = hideSegmentColumn ? 8 : 9;
  const hasSearch = searchValue.trim().length > 0;
  const showSkeleton = loading && rows.length === 0;

  const statusHelperText = showSkeleton
    ? 'Memuat data segmentasi...'
    : hasSearch && rows.length === 0
      ? '0 hasil untuk pencarian aktif'
      : hideSegmentColumn
        ? 'Kolom Segmen disembunyikan (1 segmen aktif)'
        : 'Fokus terkunci di dialog · Esc menutup';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cluster-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="bg-white border border-[#E2E8F0] rounded-xl shadow-[0_12px_24px_-4px_rgba(15,23,42,0.16),0_4px_8px_-2px_rgba(15,23,42,0.08)] w-full max-w-[1240px] max-h-[88vh] flex flex-col overflow-hidden"
      >
        {/* Header Modal */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-6 py-4 border-b border-[#E2E8F0]">
          <div className="min-w-0">
            <h3
              id="cluster-modal-title"
              className="text-lg leading-7 font-semibold text-[#0F172A]"
            >
              Detail Segmentasi Stok
              {preset === 'all' && activeSingleCluster ? ` — ${activeSingleCluster}` : ''}
            </h3>
            <p className="text-xs leading-4 text-[#475569] mt-0.5">
              Perbandingan stok awal, masuk, keluar, akhir, dan hari kosong per produk
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative w-full md:w-72">
              <Search
                className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="cluster-detail-search"
                name="cluster-detail-search"
                type="text"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cari kode atau nama produk..."
                className={`w-full h-10 pl-9 rounded-lg border text-sm text-[#0F172A] placeholder:text-[#475569] bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 ${
                  hasSearch ? 'pr-9 border-[#2563EB]' : 'pr-3 border-[#64748B]'
                }`}
              />
              {hasSearch && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-[#475569] hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal detail segmentasi stok"
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#64748B] bg-white hover:bg-slate-50 text-sm font-medium text-[#0F172A] cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-semibold text-[#475569]">
                Esc
              </span>
            </button>
          </div>
        </div>

        {/* Bar Chip Filter Segmen */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPresetChange('all')}
              className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-xs font-semibold border transition-colors cursor-pointer tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                preset === 'all' && !activeSingleCluster
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white text-[#0F172A] border-[#64748B] hover:bg-slate-50'
              }`}
            >
              <span>Semua ({formatNumber(allCount)})</span>
            </button>

            <button
              type="button"
              onClick={() => onPresetChange('fast_stockout')}
              className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-xs font-semibold border transition-colors cursor-pointer tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] ${
                preset === 'fast_stockout'
                  ? 'bg-[#F0FDFA] text-[#115E59] border-2 border-[#0D9488]'
                  : 'bg-white text-[#0F172A] border-[#64748B] hover:bg-slate-50'
              }`}
            >
              <ClusterShapeIcon klaster="Fast-Moving" size={8} />
              <span>
                Fast-Moving kehabisan stok &gt; 30 hari ({formatNumber(fastStockoutCount)})
              </span>
            </button>

            <button
              type="button"
              onClick={() => onPresetChange('non_overstock')}
              className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-xs font-semibold border transition-colors cursor-pointer tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                preset === 'non_overstock'
                  ? 'bg-[#F5F3FF] text-[#5B21B6] border-2 border-[#7C3AED]'
                  : 'bg-white text-[#0F172A] border-[#64748B] hover:bg-slate-50'
              }`}
            >
              <ClusterShapeIcon klaster="Non-Moving" size={8} />
              <span>
                Non-Moving masih bertumpuk ({formatNumber(nonOverstockCount)})
              </span>
            </button>
          </div>

          <span className="text-xs font-medium text-[#475569]">{statusHelperText}</span>
        </div>

        {/* Tabel Sticky Header */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead className="sticky top-0 z-10 bg-[#F1F5F9] border-b border-[#E2E8F0]">
              <tr>
                <SortableHeader
                  label="KODE PRODUK"
                  columnKey="kodeProduk"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  className="pl-6 pr-3"
                />
                <SortableHeader
                  label="NAMA PRODUK"
                  columnKey="namaProduk"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  className="px-3"
                />
                <SortableHeader
                  label="KATEGORI"
                  columnKey="kategori"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  className="px-3"
                />
                <SortableHeader
                  label="STOK AWAL"
                  columnKey="stokBuka"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className="px-3"
                />
                <SortableHeader
                  label="MASUK"
                  columnKey="stokMasuk"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className="px-3"
                />
                <SortableHeader
                  label="KELUAR"
                  columnKey="stokKeluar"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className="px-3"
                />
                <SortableHeader
                  label="STOK AKHIR"
                  columnKey="stokTutup"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className="px-3"
                />
                <SortableHeader
                  label="HARI KOSONG"
                  columnKey="stockoutDays"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className={hideSegmentColumn ? 'pl-3 pr-6' : 'px-3'}
                />
                {!hideSegmentColumn && (
                  <SortableHeader
                    label="SEGMEN"
                    columnKey="klaster"
                    activeSortBy={sortBy}
                    activeSortDir={sortDir}
                    onSort={onSort}
                    align="right"
                    className="pl-3 pr-6"
                  />
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {showSkeleton ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`m-skel-${idx}`} className="h-12">
                    <td className="pl-6 pr-3">
                      <div className="h-3.5 w-24 rounded-full bg-slate-200 animate-pulse" />
                    </td>
                    <td className="px-3">
                      <div className="h-3.5 w-48 rounded-full bg-slate-200 animate-pulse" />
                    </td>
                    <td className="px-3">
                      <div className="h-5 w-20 rounded-full bg-slate-200 animate-pulse" />
                    </td>
                    <td className="px-3">
                      <div className="h-3.5 w-12 rounded-full bg-slate-200 animate-pulse ml-auto" />
                    </td>
                    <td className="px-3">
                      <div className="h-3.5 w-12 rounded-full bg-slate-200 animate-pulse ml-auto" />
                    </td>
                    <td className="px-3">
                      <div className="h-3.5 w-14 rounded-full bg-slate-200 animate-pulse ml-auto" />
                    </td>
                    <td className="px-3">
                      <div className="h-3.5 w-12 rounded-full bg-slate-200 animate-pulse ml-auto" />
                    </td>
                    <td className={hideSegmentColumn ? 'pl-3 pr-6' : 'px-3'}>
                      <div className="h-3.5 w-14 rounded-full bg-slate-200 animate-pulse ml-auto" />
                    </td>
                    {!hideSegmentColumn && (
                      <td className="pl-3 pr-6">
                        <div className="h-5 w-24 rounded-full bg-slate-200 animate-pulse ml-auto" />
                      </td>
                    )}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="py-16 px-6 text-center">
                    <div className="max-w-md mx-auto flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#475569]">
                        <SearchX className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <h4 className="text-base font-semibold text-[#0F172A]">
                        {hasSearch
                          ? `Tidak ada produk untuk "${searchValue.trim()}"`
                          : 'Tidak ada produk pada segmen ini'}
                      </h4>
                      <p className="text-sm text-[#475569]">
                        {hasSearch
                          ? 'Periksa kembali ejaan kode atau nama produk, atau hapus kata kunci pencarian untuk menampilkan seluruh daftar segmentasi stok.'
                          : 'Ubah pilihan filter segmen untuk melihat daftar produk lainnya.'}
                      </p>
                      {hasSearch && (
                        <button
                          type="button"
                          onClick={() => onSearchChange('')}
                          className="h-10 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                        >
                          Hapus pencarian
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((item) => {
                  const isNegStock = item.stokTutup < 0;
                  const isHighStockout = item.stockoutDays > 30;

                  return (
                    <tr
                      key={item.idSegmentasi}
                      className={`h-12 transition-colors ${
                        loading ? 'opacity-60' : ''
                      } ${isNegStock ? 'bg-[#FEF2F2] hover:bg-red-100/60' : 'hover:bg-[#F8FAFC]'}`}
                    >
                      <td className="pl-6 pr-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                        {item.kodeProduk}
                      </td>
                      <td
                        className="px-3 font-semibold text-[#0F172A] max-w-[240px] truncate"
                        title={item.namaProduk}
                      >
                        {item.namaProduk}
                      </td>
                      <td className="px-3">
                        <CategoryBadge category={item.kategori} />
                      </td>
                      <td className="px-3 text-right text-[#475569] tabular-nums whitespace-nowrap">
                        {formatNumber(item.stokBuka)}
                      </td>
                      <td className="px-3 text-right text-[#475569] tabular-nums whitespace-nowrap">
                        {formatNumber(item.stokMasuk)}
                      </td>
                      <td className="px-3 text-right font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatNumber(item.stokKeluar)}
                      </td>
                      <td className="px-3 text-right tabular-nums whitespace-nowrap">
                        {isNegStock ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#FECACA] text-[#DC2626] text-xs font-semibold">
                            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{formatNumber(item.stokTutup)}</span>
                          </span>
                        ) : (
                          <span className="font-semibold text-[#0F172A]">
                            {formatNumber(item.stokTutup)}
                          </span>
                        )}
                      </td>
                      <td
                        className={`${
                          hideSegmentColumn ? 'pl-3 pr-6' : 'px-3'
                        } text-right tabular-nums whitespace-nowrap`}
                      >
                        {isHighStockout ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-semibold">
                            <AlertTriangle className="w-3 h-3 shrink-0 text-[#D97706]" aria-hidden="true" />
                            <span>{formatNumber(item.stockoutDays)} hr</span>
                          </span>
                        ) : (
                          <span className="text-[#475569]">
                            {formatNumber(item.stockoutDays)} hr
                          </span>
                        )}
                      </td>
                      {!hideSegmentColumn && (
                        <td className="pl-3 pr-6 text-right whitespace-nowrap">
                          <ClusterBadge klaster={item.klaster} />
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Modal */}
        <div className="px-6 pb-4 bg-white">
          {rows.length === 0 && !showSkeleton ? (
            <div className="pt-4 border-t border-[#E2E8F0] text-sm text-[#475569] tabular-nums">
              0 dari {formatNumber(allCount)} produk cocok
            </div>
          ) : (
            <Pagination
              page={page}
              pageSize={pageSize}
              total={total}
              itemLabel="produk"
              onPageChange={onPageChange}
              onPageSizeChange={onPageSizeChange}
            />
          )}
        </div>
      </div>
    </div>
  );
}
