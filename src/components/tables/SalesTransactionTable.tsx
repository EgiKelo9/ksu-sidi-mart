'use client';

import { Info, Search } from 'lucide-react';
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
  sortBy: SalesSortKey;
  sortDir: SortDirection;
  onSearchChange: (val: string) => void;
  onSort: (columnKey: SalesSortKey) => void;
  onPageChange: (nextPage: number) => void;
  loading?: boolean;
}

export function SalesTransactionTable({
  rows,
  total,
  page,
  pageSize,
  searchValue,
  sortBy,
  sortDir,
  onSearchChange,
  onSort,
  onPageChange,
  loading = false,
}: SalesTransactionTableProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <h2 className="text-[16px] font-bold text-slate-900">
          Data Transaksi Penjualan
        </h2>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="sales-search"
            name="sales-search"
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama produk atau nota..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[920px]">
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
                label="KATEGORI"
                columnKey="kategori"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="HARGA JUAL"
                columnKey="hargaJualSatuan"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="HARGA BELI"
                columnKey="hargaBeliSatuan"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="QTY"
                columnKey="jumlahTerjual"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="HARGA TOTAL"
                columnKey="totalHargaJual"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="KEUNTUNGAN"
                columnKey="labaKotor"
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
                  Memuat data transaksi penjualan...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-slate-400 text-sm">
                  Tidak ada transaksi penjualan yang sesuai filter atau kata kunci pencarian.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isFallbackCost =
                  row.labaKotor === 0 && row.hargaBeliSatuan === row.hargaJualSatuan;
                return (
                  <tr key={row.idPenjualan} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pr-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {row.noReferensi || '-'}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {formatDate(row.tanggal)}
                    </td>
                    <td
                      className="py-3 px-3 font-semibold text-slate-900 max-w-[240px] truncate"
                      title={row.namaProduk}
                    >
                      {row.namaProduk}
                    </td>
                    <td className="py-3 px-3">
                      <CategoryBadge category={row.kategori} />
                    </td>
                    <td className="py-3 px-3 text-right text-slate-700 whitespace-nowrap">
                      {formatRupiah(row.hargaJualSatuan)}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-600 whitespace-nowrap">
                      {formatRupiah(row.hargaBeliSatuan)}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-700 whitespace-nowrap">
                      {formatNumber(row.jumlahTerjual)} {(row.satuan || 'pcs').toLowerCase()}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.totalHargaJual)}
                    </td>
                    <td
                      title={
                        isFallbackCost
                          ? 'Harga beli sama dengan harga jual (indikasi fallback last cost karena belum ada riwayat modal TRF+/OPN/ADJ+)'
                          : undefined
                      }
                      className={`py-3 pl-3 text-right whitespace-nowrap ${
                        row.labaKotor < 0
                          ? 'font-bold text-[#DC2626]'
                          : isFallbackCost
                            ? 'font-medium text-slate-500'
                            : 'font-bold text-[#16A34A]'
                      }`}
                    >
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>{formatRupiah(row.labaKotor)}</span>
                        {isFallbackCost && (
                          <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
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
