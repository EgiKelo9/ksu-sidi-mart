'use client';

import { AlertTriangle, Search, SearchX, X } from 'lucide-react';
import { Pagination } from '@/components/layout/Pagination';
import { SortableHeader } from '@/components/tables/SortableHeader';
import { formatDate, formatNumber } from '@/lib/formatters';
import type { StockHistoryTransactionRow } from '@/types/clustering';
import type { SortDirection, StockHistorySortKey } from '@/types/common';

interface StockHistoryTableProps {
  rows: StockHistoryTransactionRow[];
  total: number;
  page: number;
  pageSize: number;
  periodeLabel: string;
  searchValue: string;
  negativeOnly: boolean;
  sortBy: StockHistorySortKey;
  sortDir: SortDirection;
  onSearchChange: (val: string) => void;
  onToggleNegativeOnly: (next: boolean) => void;
  onResetFilters?: () => void;
  onSort: (columnKey: StockHistorySortKey) => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  loading?: boolean;
}

const SORT_LABELS: Record<StockHistorySortKey, { asc: string; desc: string }> = {
  noReferensi: { asc: 'Nota A–Z', desc: 'Nota Z–A' },
  tanggal: { asc: 'Tanggal terlama', desc: 'Tanggal terbaru' },
  namaProduk: { asc: 'Nama produk A–Z', desc: 'Nama produk Z–A' },
  kodeTransaksi: { asc: 'Kategori A–Z', desc: 'Kategori Z–A' },
  stokSebelum: { asc: 'Stok Awal terendah', desc: 'Stok Awal tertinggi' },
  kuantitas: { asc: 'Kuantitas terendah', desc: 'Kuantitas tertinggi' },
  sisaStok: { asc: 'Stok Akhir terendah', desc: 'Stok Akhir tertinggi' },
};

function txTypeBadge(kode: string): { label: string; className: string } {
  switch (kode.toUpperCase()) {
    case 'TRF+':
      return {
        label: 'TRF+ Stok Masuk',
        className: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
      };
    case 'TRF-':
      return {
        label: 'TRF- Stok Keluar',
        className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
      };
    case 'OPN':
      return {
        label: 'OPN Saldo Awal',
        className: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
      };
    case 'SALE':
      return {
        label: 'SALE Keluar',
        className: 'bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]',
      };
    case 'ADJ+':
      return {
        label: 'ADJ+ Penyesuaian',
        className: 'bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]',
      };
    case 'ADJ-':
      return {
        label: 'ADJ- Penyesuaian',
        className: 'bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]',
      };
    default:
      return {
        label: kode,
        className: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
      };
  }
}

export function StockHistoryTable({
  rows,
  total,
  page,
  pageSize,
  periodeLabel,
  searchValue,
  negativeOnly,
  sortBy,
  sortDir,
  onSearchChange,
  onToggleNegativeOnly,
  onResetFilters,
  onSort,
  onPageChange,
  onPageSizeChange,
  loading = false,
}: StockHistoryTableProps) {
  const hasSearch = searchValue.trim().length > 0;
  const showSkeleton = loading && rows.length === 0;

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
        <div>
          <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
            Data Transaksi Stok
          </h2>
          <p className="text-xs leading-4 text-[#475569] mt-0.5">
            Riwayat mutasi persediaan · {periodeLabel} · Urutan: {SORT_LABELS[sortBy][sortDir]}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 h-10 px-3.5 rounded-lg border border-[#64748B] bg-white text-sm font-medium text-[#0F172A] cursor-pointer select-none hover:bg-slate-50">
            <input
              id="stock-negative-only"
              name="stock-negative-only"
              type="checkbox"
              checked={negativeOnly}
              onChange={(e) => onToggleNegativeOnly(e.target.checked)}
              className="w-4 h-4 rounded border-[#64748B] text-[#DC2626] focus:ring-[#DC2626]"
            />
            <span>Hanya Stok Negatif (&lt; 0)</span>
          </label>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="stock-search"
              name="stock-search"
              type="text"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari produk atau nota..."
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
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[880px]">
          <thead className="sticky top-0 z-10 bg-[#F1F5F9] border-b border-[#E2E8F0]">
            <tr>
              <SortableHeader
                label="NOTA"
                columnKey="noReferensi"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="pl-5 pr-3"
              />
              <SortableHeader
                label="TANGGAL"
                columnKey="tanggal"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="px-3"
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
                label="KATEGORI TRANSAKSI"
                columnKey="kodeTransaksi"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="px-3"
              />
              <SortableHeader
                label="STOK AWAL"
                columnKey="stokSebelum"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="px-3"
              />
              <SortableHeader
                label="KUANTITAS"
                columnKey="kuantitas"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="px-3"
              />
              <SortableHeader
                label="STOK AKHIR"
                columnKey="sisaStok"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="pl-3 pr-5"
              />
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E2E8F0] text-sm">
            {showSkeleton ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={`skel-${i}`} className="h-12">
                  <td className="pl-5 pr-3">
                    <div className="h-3.5 w-24 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-20 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-48 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-5 w-28 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-12 rounded-full bg-slate-200 animate-pulse ml-auto" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-12 rounded-full bg-slate-200 animate-pulse ml-auto" />
                  </td>
                  <td className="pl-3 pr-5">
                    <div className="h-3.5 w-16 rounded-full bg-slate-200 animate-pulse ml-auto" />
                  </td>
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-14 px-6 text-center">
                  <div className="max-w-md mx-auto flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#475569]">
                      <SearchX className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold text-[#0F172A]">
                      Tidak ada mutasi stok yang cocok
                    </h3>
                    <p className="text-sm text-[#475569]">
                      Tidak ditemukan riwayat mutasi untuk filter atau kata kunci pencarian saat
                      ini.
                    </p>
                    {onResetFilters && (
                      <button
                        type="button"
                        onClick={onResetFilters}
                        className="h-10 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer transition-colors"
                      >
                        Reset pencarian &amp; filter
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isNeg = row.sisaStok < 0;
                const isOpening = row.kodeTransaksi.toUpperCase() === 'OPN';
                const stokAwal = isOpening ? null : row.sisaStok - row.kuantitas;
                const qtyPrefix = row.kuantitas > 0 && !isOpening ? '+' : '';
                const badge = txTypeBadge(row.kodeTransaksi);

                return (
                  <tr
                    key={row.idMutasi}
                    className={`h-12 transition-colors ${
                      loading ? 'opacity-60' : ''
                    } ${isNeg ? 'bg-[#FEF2F2] hover:bg-red-100/60' : 'hover:bg-[#F8FAFC]'}`}
                  >
                    <td className="pl-5 pr-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                      {row.noReferensi || '—'}
                    </td>
                    <td className="px-3 text-[#475569] tabular-nums whitespace-nowrap">
                      {formatDate(row.tanggal)}
                    </td>
                    <td
                      className="px-3 font-semibold text-[#0F172A] max-w-[260px] truncate"
                      title={row.namaProduk}
                    >
                      {row.namaProduk}
                    </td>
                    <td className="px-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td
                      className={`px-3 text-right tabular-nums whitespace-nowrap ${
                        stokAwal === null
                          ? 'text-[#475569]'
                          : stokAwal < 0
                            ? 'font-semibold text-[#DC2626]'
                            : 'text-[#475569]'
                      }`}
                    >
                      {stokAwal === null ? '—' : formatNumber(stokAwal)}
                    </td>
                    <td className="px-3 text-right font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {qtyPrefix}
                      {formatNumber(row.kuantitas)}
                    </td>
                    <td className="pl-3 pr-5 text-right tabular-nums whitespace-nowrap">
                      {isNeg ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#FECACA] text-[#DC2626] text-xs font-semibold">
                          <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{formatNumber(row.sisaStok)} · Stok negatif</span>
                        </span>
                      ) : (
                        <span className="font-semibold text-[#0F172A]">
                          {formatNumber(row.sisaStok)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {rows.length > 0 && (
        <div className="px-5 pb-4">
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            itemLabel="mutasi"
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        </div>
      )}
    </div>
  );
}
