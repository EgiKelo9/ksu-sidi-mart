'use client';

import { useMemo, useState } from 'react';
import { CategoryBadge } from '@/components/cards/CategoryBadge';
import { SortableHeader } from '@/components/tables/SortableHeader';
import { formatNumber, formatRupiah } from '@/lib/formatters';
import { getNextSort } from '@/lib/sorting';
import type { SortDirection } from '@/types/common';
import type { TopCategoryProductRow } from '@/types/olap';

type TopCatSortKey = 'kategori' | 'namaProduk' | 'totalQtyTerjual' | 'totalPendapatan';

interface TopCategoryProductsTableProps {
  rows: TopCategoryProductRow[];
  periodeLabel: string;
}

const SORT_LABELS: Record<TopCatSortKey, { asc: string; desc: string }> = {
  kategori: { asc: 'Kategori A–Z', desc: 'Kategori Z–A' },
  namaProduk: { asc: 'Nama produk A–Z', desc: 'Nama produk Z–A' },
  totalQtyTerjual: { asc: 'Qty terjual terendah', desc: 'Qty terjual tertinggi' },
  totalPendapatan: { asc: 'Pendapatan terendah', desc: 'Pendapatan tertinggi' },
};

export function TopCategoryProductsTable({
  rows,
  periodeLabel,
}: TopCategoryProductsTableProps) {
  const [sortBy, setSortBy] = useState<TopCatSortKey>('totalPendapatan');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  function handleSort(columnKey: TopCatSortKey) {
    const next = getNextSort(sortBy, sortDir, columnKey);
    setSortBy(next.sortBy);
    setSortDir(next.sortDir);
  }

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      if (sortBy === 'kategori') {
        const cmp = a.kategori.localeCompare(b.kategori, 'id-ID');
        return sortDir === 'asc' ? cmp : -cmp;
      }

      const aEmpty = a.idProduk === null;
      const bEmpty = b.idProduk === null;
      if (aEmpty && bEmpty) return a.kategori.localeCompare(b.kategori, 'id-ID');
      if (aEmpty) return 1; // NULLS LAST
      if (bEmpty) return -1;

      if (sortBy === 'namaProduk') {
        const cmp = (a.namaProduk || '').localeCompare(b.namaProduk || '', 'id-ID');
        return sortDir === 'asc' ? cmp : -cmp;
      }

      const aVal = sortBy === 'totalQtyTerjual' ? (a.totalQtyTerjual ?? 0) : (a.totalPendapatan ?? 0);
      const bVal = sortBy === 'totalQtyTerjual' ? (b.totalQtyTerjual ?? 0) : (b.totalPendapatan ?? 0);
      if (aVal !== bVal) {
        return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      return a.kategori.localeCompare(b.kategori, 'id-ID');
    });
    return copy;
  }, [rows, sortBy, sortDir]);

  const totalCount = rows.length;
  const activeCount = rows.filter((r) => r.idProduk !== null).length;
  const emptyCount = totalCount - activeCount;

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-5 border-b border-[#E2E8F0]">
        <div>
          <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
            Top 1 Produk Terlaris per Kategori
          </h2>
          <p className="text-xs leading-4 text-[#475569] mt-0.5">
            Produk dengan penjualan tertinggi pada tiap {totalCount || 13} kategori berdasarkan filter
            bulan &amp; tahun aktif
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-semibold whitespace-nowrap">
            {periodeLabel}
          </span>
          <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#F1F5F9] text-[#475569] text-xs font-semibold whitespace-nowrap">
            {totalCount} Kategori
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead className="bg-[#F1F5F9] border-b border-[#E2E8F0]">
            <tr>
              <SortableHeader
                label="KATEGORI"
                columnKey="kategori"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={handleSort}
                className="pl-5 pr-3 w-[230px]"
              />
              <SortableHeader
                label="NAMA PRODUK"
                columnKey="namaProduk"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={handleSort}
                className="px-3"
              />
              <SortableHeader
                label="QTY TERJUAL"
                columnKey="totalQtyTerjual"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={handleSort}
                align="right"
                className="px-3 w-[170px]"
              />
              <SortableHeader
                label="PENDAPATAN"
                columnKey="totalPendapatan"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={handleSort}
                align="right"
                className="pl-3 pr-5 w-[190px]"
              />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] text-sm">
            {sortedRows.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-10 text-center text-sm text-[#475569]">
                  Belum ada kategori aktif yang tersedia.
                </td>
              </tr>
            ) : (
              sortedRows.map((row) => {
                const hasTx = row.idProduk !== null;
                return (
                  <tr
                    key={row.kategori}
                    className="h-11 hover:bg-[#F8FAFC] transition-colors"
                  >
                    <td className="pl-5 pr-3 whitespace-nowrap">
                      <CategoryBadge category={row.kategori} />
                    </td>
                    <td className="px-3">
                      {hasTx ? (
                        <span
                          title={row.namaProduk || ''}
                          className="font-semibold text-[#0F172A] block truncate max-w-[440px]"
                        >
                          {row.namaProduk}
                        </span>
                      ) : (
                        <span className="text-[#475569]">—</span>
                      )}
                    </td>
                    <td className="px-3 text-right tabular-nums whitespace-nowrap text-[#475569]">
                      {hasTx && row.totalQtyTerjual !== null
                        ? `${formatNumber(row.totalQtyTerjual)} ${(row.satuan || 'pcs').toLowerCase()}`
                        : '—'}
                    </td>
                    <td className="pl-3 pr-5 text-right tabular-nums whitespace-nowrap font-semibold text-[#0F172A]">
                      {hasTx && row.totalPendapatan !== null
                        ? formatRupiah(row.totalPendapatan)
                        : '—'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] text-xs text-[#475569]">
        <span>
          Menampilkan seluruh {totalCount} kategori: {activeCount} kategori bertransaksi,{' '}
          {emptyCount} kategori tanpa transaksi (—)
        </span>
        <span className="font-medium text-[#475569]">
          Urutan: {SORT_LABELS[sortBy][sortDir]}
        </span>
      </div>
    </section>
  );
}
