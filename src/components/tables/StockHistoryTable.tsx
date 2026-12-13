'use client';

import { Search } from 'lucide-react';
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
  searchValue: string;
  negativeOnly: boolean;
  sortBy: StockHistorySortKey;
  sortDir: SortDirection;
  onSearchChange: (val: string) => void;
  onToggleNegativeOnly: (next: boolean) => void;
  onSort: (columnKey: StockHistorySortKey) => void;
  onPageChange: (nextPage: number) => void;
  loading?: boolean;
}

function txTypeBadge(kode: string): { label: string; className: string } {
  switch (kode.toUpperCase()) {
    case 'TRF+':
      return {
        label: 'TRF+ Stok Masuk',
        className: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
      };
    case 'TRF-':
      return {
        label: 'TRF- Stok Keluar',
        className: 'bg-amber-50 text-[#D97706] border-amber-200',
      };
    case 'OPN':
      return {
        label: 'OPN Saldo Buka',
        className: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    case 'SALE':
      return {
        label: 'SALE Keluar',
        className: 'bg-red-50 text-[#DC2626] border-red-200',
      };
    case 'ADJ+':
      return {
        label: 'ADJ+ Penyesuaian',
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    case 'ADJ-':
      return {
        label: 'ADJ- Penyesuaian',
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    default:
      return {
        label: kode,
        className: 'bg-slate-100 text-slate-600 border-slate-200',
      };
  }
}

export function StockHistoryTable({
  rows,
  total,
  page,
  pageSize,
  searchValue,
  negativeOnly,
  sortBy,
  sortDir,
  onSearchChange,
  onToggleNegativeOnly,
  onSort,
  onPageChange,
  loading = false,
}: StockHistoryTableProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-[16px] font-bold text-slate-900">
            Data Transaksi Stok
          </h2>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl cursor-pointer select-none">
            <input
              id="stock-negative-only"
              name="stock-negative-only"
              type="checkbox"
              checked={negativeOnly}
              onChange={(e) => onToggleNegativeOnly(e.target.checked)}
              className="rounded border-slate-300 text-[#DC2626] focus:ring-red-200"
            />
            <span>Hanya Sisa Stok Negatif (QTY &lt; 0)</span>
          </label>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="stock-search"
            name="stock-search"
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari produk atau nota..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[860px]">
          <thead>
            <tr className="border-b border-slate-200">
              <SortableHeader
                label="NOTA"
                columnKey="noReferensi"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="py-2.5 pr-3"
              />
              <SortableHeader
                label="TANGGAL"
                columnKey="tanggal"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="py-2.5 px-3"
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
                label="KATEGORI TRANSAKSI"
                columnKey="kodeTransaksi"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="STOK SEBELUM"
                columnKey="stokSebelum"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="KUANTITAS"
                columnKey="kuantitas"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="SISA STOK"
                columnKey="sisaStok"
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
                <td colSpan={7} className="py-10 text-center text-slate-400 text-sm">
                  Memuat riwayat transaksi stok...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400 text-sm">
                  Tidak ada riwayat mutasi stok yang sesuai filter atau pencarian.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isNeg = row.sisaStok < 0;
                const isOpening = row.kodeTransaksi.toUpperCase() === 'OPN';
                const stokSebelum = isOpening ? null : row.sisaStok - row.kuantitas;
                const qtyPrefix = row.kuantitas > 0 && !isOpening ? '+' : '';
                const badge = txTypeBadge(row.kodeTransaksi);
                return (
                  <tr
                    key={row.idMutasi}
                    className={
                      isNeg
                        ? 'bg-[#FEF2F2] hover:bg-red-100/60 transition-colors'
                        : 'hover:bg-slate-50/70 transition-colors'
                    }
                  >
                    <td className="py-3 pr-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {row.noReferensi || '-'}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {formatDate(row.tanggal)}
                    </td>
                    <td
                      className="py-3 px-3 font-semibold text-slate-900 max-w-[260px] truncate"
                      title={row.namaProduk}
                    >
                      {row.namaProduk}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td
                      className={`py-3 px-3 text-right whitespace-nowrap ${
                        stokSebelum === null
                          ? 'text-slate-400'
                          : stokSebelum < 0
                            ? 'font-semibold text-[#DC2626]'
                            : 'text-slate-600'
                      }`}
                    >
                      {stokSebelum === null ? '—' : formatNumber(stokSebelum)}
                    </td>
                    <td className="py-3 px-3 text-right font-medium text-slate-800 whitespace-nowrap">
                      {qtyPrefix}
                      {formatNumber(row.kuantitas)}
                    </td>
                    <td
                      className={`py-3 pl-3 text-right font-bold whitespace-nowrap ${
                        isNeg ? 'text-[#DC2626]' : 'text-slate-900'
                      }`}
                    >
                      {formatNumber(row.sisaStok)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        itemLabel="transaksi"
        onPageChange={onPageChange}
      />
    </div>
  );
}
