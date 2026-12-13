'use client';

import { Search, X } from 'lucide-react';
import { CategoryBadge } from '@/components/cards/CategoryBadge';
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
  actionableCounts?: StockActionableCounts;
  onSearchChange: (val: string) => void;
  onSort: (columnKey: ClusterDetailSortKey) => void;
  onPresetChange: (nextPreset: ClusterDetailPreset) => void;
  onPageChange: (nextPage: number) => void;
  loading?: boolean;
}

function clusterBadge(klaster: FsnClusterLabel) {
  if (klaster === 'Fast-Moving') {
    return 'bg-emerald-50 text-[#16A34A] border-emerald-200';
  }
  if (klaster === 'Slow-Moving') {
    return 'bg-amber-50 text-[#D97706] border-amber-200';
  }
  return 'bg-red-50 text-[#DC2626] border-red-200';
}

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
  actionableCounts,
  onSearchChange,
  onSort,
  onPresetChange,
  onPageChange,
  loading = false,
}: ClusterDetailModalProps) {
  if (!open) return null;

  const allCount = actionableCounts?.allScopedItems ?? total;
  const fastStockoutCount = actionableCounts?.fastStockoutCount ?? 0;
  const nonOverstockCount = actionableCounts?.nonOverstockCount ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Detail Klaster Segmentasi Stok"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Detail Item Segmentasi Klaster K-Means
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Daftar 5 fitur tahunan per item aktif beserta label segmen FSN
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="cluster-detail-search"
                name="cluster-detail-search"
                type="text"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cari nama atau kode item..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-slate-800 focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="Tutup modal detail klaster"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Bar preset filter cepat */}
        <div className="flex flex-wrap items-center gap-2 px-6 py-3 border-b border-slate-100 bg-slate-50/40">
          <button
            type="button"
            onClick={() => onPresetChange('all')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              preset === 'all'
                ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-2xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>Semua Item ({formatNumber(allCount)})</span>
          </button>

          <button
            type="button"
            onClick={() => onPresetChange('fast_stockout')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              preset === 'fast_stockout'
                ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-2xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                preset === 'fast_stockout' ? 'bg-white' : 'bg-[#DC2626]'
              }`}
            />
            <span>Fast-Moving Stockout &gt; 30 hr ({formatNumber(fastStockoutCount)})</span>
          </button>

          <button
            type="button"
            onClick={() => onPresetChange('non_overstock')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              preset === 'non_overstock'
                ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-2xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                preset === 'non_overstock' ? 'bg-white' : 'bg-[#D97706]'
              }`}
            />
            <span>Non-Moving Stok &gt; 0 ({formatNumber(nonOverstockCount)})</span>
          </button>
        </div>

        <div className="flex-1 overflow-auto px-6 py-3">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200">
                <SortableHeader
                  label="KODE"
                  columnKey="kodeProduk"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  className="py-2.5 pr-3"
                />
                <SortableHeader
                  label="NAMA PRODUK"
                  columnKey="namaProduk"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  className="py-2.5 px-3"
                />
                <SortableHeader
                  label="KATEGORI"
                  columnKey="kategori"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  className="py-2.5 px-3"
                />
                <SortableHeader
                  label="BUKA"
                  columnKey="stokBuka"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className="py-2.5 px-2"
                />
                <SortableHeader
                  label="MASUK"
                  columnKey="stokMasuk"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className="py-2.5 px-2"
                />
                <SortableHeader
                  label="KELUAR"
                  columnKey="stokKeluar"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className="py-2.5 px-2"
                />
                <SortableHeader
                  label="TUTUP"
                  columnKey="stokTutup"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className="py-2.5 px-2"
                />
                <SortableHeader
                  label="STOCKOUT"
                  columnKey="stockoutDays"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className="py-2.5 px-2"
                />
                <SortableHeader
                  label="SEGMEN FSN"
                  columnKey="klaster"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onSort={onSort}
                  align="right"
                  className="py-2.5 pl-3"
                />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400 text-sm">
                    Memuat detail item klaster...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400 text-sm">
                    Tidak ada item yang sesuai kriteria filter atau pencarian.
                  </td>
                </tr>
              ) : (
                rows.map((item) => (
                  <tr key={item.idSegmentasi} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">
                      {item.kodeProduk}
                    </td>
                    <td
                      className="py-2.5 px-3 font-semibold text-slate-900 max-w-[220px] truncate"
                      title={item.namaProduk}
                    >
                      {item.namaProduk}
                    </td>
                    <td className="py-2.5 px-3">
                      <CategoryBadge category={item.kategori} />
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-700">
                      {formatNumber(item.stokBuka)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-700">
                      {formatNumber(item.stokMasuk)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-semibold text-slate-900">
                      {formatNumber(item.stokKeluar)}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-semibold ${
                        item.stokTutup < 0 ? 'text-[#DC2626]' : 'text-slate-700'
                      }`}
                    >
                      {formatNumber(item.stokTutup)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-600">
                      {formatNumber(item.stockoutDays)} hr
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${clusterBadge(item.klaster)}`}
                      >
                        {item.klaster}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 pb-4">
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            itemLabel="produk"
            onPageChange={onPageChange}
          />
        </div>
      </div>
    </div>
  );
}
