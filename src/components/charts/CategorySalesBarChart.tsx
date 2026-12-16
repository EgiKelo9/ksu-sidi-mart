'use client';

import { useRouter } from 'next/navigation';
import { getCategoryToken } from '@/lib/designTokens';
import { formatNumber, formatRupiah, formatRupiahCompact } from '@/lib/formatters';
import type { CategorySalesMetric } from '@/types/olap';

interface CategorySalesBarChartProps {
  data: CategorySalesMetric[];
  tahun: number;
}

export function CategorySalesBarChart({ data, tahun }: CategorySalesBarChartProps) {
  const router = useRouter();

  const totalRevenue = data.reduce((acc, item) => acc + item.totalPendapatan, 0);
  const maxRevenue = data.reduce((max, item) => Math.max(max, item.totalPendapatan), 0);

  function handleSelectCategory(kategori: string) {
    const params = new URLSearchParams({
      kategori,
      tahun: String(tahun),
    });
    router.push(`/penjualan?${params.toString()}`);
  }

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
            Penjualan per Kategori ({data.length} Kategori)
          </h2>
          <p className="text-xs leading-4 text-[#475569] mt-0.5">
            Total {formatRupiahCompact(totalRevenue)} · Klik bar untuk membuka halaman Penjualan
            terfilter kategori
          </p>
        </div>
        <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#F1F5F9] text-[#475569] text-xs font-semibold shrink-0">
          Tahun {tahun}
        </span>
      </div>

      {data.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-[#475569] py-16">
          Belum ada data penjualan kategori.
        </div>
      ) : (
        <div className="space-y-2 my-auto" role="list" aria-label="Grafik penjualan per kategori">
          {data.map((row, idx) => {
            const token = getCategoryToken(row.kategori);
            const widthPct =
              maxRevenue > 0
                ? Math.max(4, Math.min(100, (row.totalPendapatan / maxRevenue) * 100))
                : 0;
            const isTop = idx === 0;

            return (
              <button
                key={row.kategori}
                type="button"
                role="listitem"
                onClick={() => handleSelectCategory(row.kategori)}
                title={`${row.kategori}: ${formatRupiah(row.totalPendapatan)} (${formatNumber(
                  row.totalTransaksi
                )} transaksi · ${formatNumber(row.totalQtyTerjual)} unit) — Klik untuk filter Penjualan`}
                className="group w-full flex items-center gap-3 py-1 px-1.5 -mx-1.5 rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <div className="w-[148px] sm:w-[162px] shrink-0 flex items-center gap-1.5 min-w-0">
                  {isTop && (
                    <span className="inline-flex items-center justify-center h-5 px-1.5 rounded-md bg-[#2563EB] text-white text-xs font-semibold shrink-0 tabular-nums">
                      #1
                    </span>
                  )}
                  <span
                    className={`text-xs truncate transition-colors ${
                      isTop
                        ? 'font-semibold text-[#0F172A]'
                        : 'font-medium text-[#475569] group-hover:text-[#0F172A]'
                    }`}
                  >
                    {row.kategori}
                  </span>
                </div>

                <div className="flex-1 flex items-center gap-2.5 min-w-0">
                  <div className="flex-1 h-3 bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-opacity group-hover:opacity-85"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: token.color,
                      }}
                    />
                  </div>
                  <span
                    className={`w-[72px] shrink-0 text-right text-xs tabular-nums whitespace-nowrap ${
                      isTop ? 'font-semibold text-[#0F172A]' : 'font-medium text-[#475569]'
                    }`}
                  >
                    {formatRupiahCompact(row.totalPendapatan)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
