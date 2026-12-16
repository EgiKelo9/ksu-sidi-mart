'use client';

import { Info, Search, SearchX, X } from 'lucide-react';
import { CategoryBadge } from '@/components/cards/CategoryBadge';
import { Pagination } from '@/components/layout/Pagination';
import { SortableHeader } from '@/components/tables/SortableHeader';
import { formatDate, formatNumber, formatRupiah } from '@/lib/formatters';
import type { SalesSortKey, SortDirection } from '@/types/common';
import type { SalesTransactionRow } from '@/types/olap';

interface SalesTransactionTableProps {
  rows: SalesTransactionRow[];
  total: number;
  page: number;
  pageSize: number;
  searchValue: string;
  periodeLabel: string;
  activeFilterLabel: string;
  tahun: number;
  fallbackOnly: boolean;
  sortBy: SalesSortKey;
  sortDir: SortDirection;
  onSearchChange: (val: string) => void;
  onClearFallbackOnly: () => void;
  onResetFilters: () => void;
  onViewAllMonths: () => void;
  onSort: (columnKey: SalesSortKey) => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  loading?: boolean;
}

const SORT_DESC: Record<SalesSortKey, { asc: string; desc: string }> = {
  noReferensi: { asc: 'Nota A–Z', desc: 'Nota Z–A' },
  tanggal: { asc: 'Tanggal terlama', desc: 'Tanggal terbaru' },
  namaProduk: { asc: 'Nama produk A–Z', desc: 'Nama produk Z–A' },
  kategori: { asc: 'Kategori A–Z', desc: 'Kategori Z–A' },
  hargaJualSatuan: { asc: 'Harga jual terendah', desc: 'Harga jual tertinggi' },
  hargaBeliSatuan: { asc: 'Harga beli terendah', desc: 'Harga beli tertinggi' },
  jumlahTerjual: { asc: 'Qty terendah', desc: 'Qty tertinggi' },
  totalHargaJual: { asc: 'Total terendah', desc: 'Total tertinggi' },
  labaKotor: { asc: 'Keuntungan terendah', desc: 'Keuntungan tertinggi' },
};

export function SalesTransactionTable({
  rows,
  total,
  page,
  pageSize,
  searchValue,
  periodeLabel,
  activeFilterLabel,
  tahun,
  fallbackOnly,
  sortBy,
  sortDir,
  onSearchChange,
  onClearFallbackOnly,
  onResetFilters,
  onViewAllMonths,
  onSort,
  onPageChange,
  onPageSizeChange,
  loading = false,
}: SalesTransactionTableProps) {
  const hasSearch = searchValue.trim().length > 0;
  const isInitialOrRefetchSkeleton = loading && rows.length === 0;

  const subtitleText = isInitialOrRefetchSkeleton
    ? `Memuat data transaksi penjualan ${periodeLabel}...`
    : hasSearch && rows.length === 0
      ? `0 transaksi cocok · Pencarian aktif: "${searchValue.trim()}"`
      : `Menampilkan transaksi SALE valid · ${periodeLabel} · Urutan: ${SORT_DESC[sortBy][sortDir]}`;

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
              Data Transaksi Penjualan
            </h2>
            {fallbackOnly && (
              <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-semibold">
                <span>Filter: Tanpa harga beli (fallback)</span>
                <button
                  type="button"
                  onClick={onClearFallbackOnly}
                  aria-label="Hapus filter tanpa harga beli"
                  className="hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </span>
            )}
          </div>
          <p className="text-xs leading-4 text-[#475569] mt-0.5">{subtitleText}</p>
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="sales-search"
            name="sales-search"
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama produk atau nota..."
            className={`w-full h-10 pl-9 rounded-lg border text-sm text-[#0F172A] placeholder:text-[#475569] bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-colors ${
              hasSearch ? 'pr-9 border-[#2563EB]' : 'pr-3 border-[#64748B]'
            }`}
          />
          {hasSearch && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus kata kunci pencarian"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-[#475569] hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[960px]">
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
                label="KATEGORI"
                columnKey="kategori"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="px-3"
              />
              <SortableHeader
                label="HARGA JUAL"
                columnKey="hargaJualSatuan"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="px-3"
              />
              <SortableHeader
                label="HARGA BELI"
                columnKey="hargaBeliSatuan"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="px-3"
              />
              <SortableHeader
                label="QTY"
                columnKey="jumlahTerjual"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="px-3"
              />
              <SortableHeader
                label="HARGA TOTAL"
                columnKey="totalHargaJual"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="px-3"
              />
              <SortableHeader
                label="KEUNTUNGAN"
                columnKey="labaKotor"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="pl-3 pr-5"
              />
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E2E8F0] text-sm">
            {isInitialOrRefetchSkeleton ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={`skel-${i}`} className="h-12">
                  <td className="pl-5 pr-3">
                    <div className="h-3.5 w-24 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-20 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-44 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-5 w-20 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-16 rounded-full bg-slate-200 animate-pulse ml-auto" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-16 rounded-full bg-slate-200 animate-pulse ml-auto" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-14 rounded-full bg-slate-200 animate-pulse ml-auto" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-20 rounded-full bg-slate-200 animate-pulse ml-auto" />
                  </td>
                  <td className="pl-3 pr-5">
                    <div className="h-3.5 w-16 rounded-full bg-slate-200 animate-pulse ml-auto" />
                  </td>
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-14 px-6 text-center">
                  <div className="max-w-md mx-auto flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#475569]">
                      <SearchX className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold text-[#0F172A]">
                      Tidak ada transaksi yang cocok
                    </h3>
                    <p className="text-sm text-[#475569] leading-5">
                      {hasSearch
                        ? `Tidak ditemukan transaksi penjualan untuk kata kunci "${searchValue.trim()}" pada filter ${activeFilterLabel}. Periksa ejaan nama produk atau reset filter aktif.`
                        : `Tidak ditemukan transaksi penjualan untuk filter ${activeFilterLabel}. Coba reset filter atau tampilkan seluruh bulan ${tahun}.`}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={onResetFilters}
                        className="h-10 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                      >
                        Reset pencarian &amp; filter
                      </button>
                      <button
                        type="button"
                        onClick={onViewAllMonths}
                        className="h-10 px-4 rounded-lg border border-[#64748B] bg-white hover:bg-slate-50 text-[#0F172A] text-sm font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                      >
                        Lihat Semua Bulan {tahun}
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isFallbackCost =
                  row.labaKotor === 0 && row.hargaBeliSatuan === row.hargaJualSatuan;
                return (
                  <tr
                    key={row.idPenjualan}
                    className={`h-12 transition-colors ${
                      loading ? 'opacity-60' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <td className="pl-5 pr-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                      {row.noReferensi || '—'}
                    </td>
                    <td className="px-3 text-[#475569] tabular-nums whitespace-nowrap">
                      {formatDate(row.tanggal)}
                    </td>
                    <td
                      className="px-3 font-semibold text-[#0F172A] max-w-[240px] truncate"
                      title={row.namaProduk}
                    >
                      {row.namaProduk}
                    </td>
                    <td className="px-3">
                      <CategoryBadge category={row.kategori} />
                    </td>
                    <td className="px-3 text-right text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatRupiah(row.hargaJualSatuan)}
                    </td>
                    <td className="px-3 text-right text-[#475569] tabular-nums whitespace-nowrap">
                      {formatRupiah(row.hargaBeliSatuan)}
                    </td>
                    <td className="px-3 text-right text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatNumber(row.jumlahTerjual)} {(row.satuan || 'pcs').toLowerCase()}
                    </td>
                    <td className="px-3 text-right font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatRupiah(row.totalHargaJual)}
                    </td>
                    <td
                      className={`pl-3 pr-5 text-right tabular-nums whitespace-nowrap ${
                        row.labaKotor < 0
                          ? 'font-semibold text-[#DC2626]'
                          : isFallbackCost
                            ? 'font-medium text-[#475569]'
                            : 'font-semibold text-[#16A34A]'
                      }`}
                    >
                      <span className="relative group inline-flex items-center justify-end gap-1">
                        <span>{formatRupiah(row.labaKotor)}</span>
                        {isFallbackCost && (
                          <>
                            <Info
                              className="w-3.5 h-3.5 text-[#475569] shrink-0 cursor-help"
                              aria-label="Harga beli tidak tercatat (fallback)"
                            />
                            <span
                              role="tooltip"
                              className="pointer-events-none absolute bottom-full right-0 mb-1.5 z-20 whitespace-nowrap rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-xs font-medium text-white shadow-md opacity-0 transition-opacity group-hover:opacity-100"
                            >
                              Harga beli tidak tercatat (fallback)
                            </span>
                          </>
                        )}
                      </span>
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
            itemLabel="transaksi"
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        </div>
      )}
    </div>
  );
}
