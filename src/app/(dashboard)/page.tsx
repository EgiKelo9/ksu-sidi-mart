'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Loader2 } from 'lucide-react';
import { NegativeStockBanner } from '@/components/alerts/NegativeStockBanner';
import { InsightPanel } from '@/components/cards/InsightPanel';
import { KpiStatCard } from '@/components/cards/KpiStatCard';
import { CategorySalesBarChart } from '@/components/charts/CategorySalesBarChart';
import { StockSegmentDonutChart } from '@/components/charts/StockSegmentDonutChart';
import { EmptyDataState } from '@/components/layout/EmptyDataState';
import {
  formatNumber,
  formatPercent,
  formatRupiahCompact,
  MONTH_NAMES_ID,
} from '@/lib/formatters';
import type { DashboardSummaryResponse } from '@/types/olap';

export default function BerandaPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardSummaryResponse | null>(null);
  const [bulan, setBulan] = useState<number | null>(null);
  const [tahun, setTahun] = useState<number | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const requestKey = `${tahun ?? 'default'}-${bulan ?? 'default'}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const params = new URLSearchParams();
        if (bulan !== null) params.set('bulan', String(bulan));
        if (tahun !== null) params.set('tahun', String(tahun));
        const qs = params.toString();

        const res = await fetch(`/api/dashboard/summary${qs ? `?${qs}` : ''}`, {
          cache: 'no-store',
        });

        if (!active) return;
        if (res.status === 401) {
          const errJson = (await res.json().catch(() => ({}))) as { code?: string };
          router.replace(errJson.code === 'SESSION_EXPIRED' ? '/login?expired=1' : '/login');
          return;
        }

        const json = (await res.json()) as DashboardSummaryResponse & { error?: string };
        if (!active) return;

        if (!res.ok || !json.success) {
          setError(json.error || 'Gagal memuat ringkasan Beranda.');
        } else {
          setError(null);
          setData(json);
        }
      } catch {
        if (active) setError('Gagal terhubung ke server.');
      } finally {
        if (active) setLoadedKey(requestKey);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [bulan, tahun, requestKey, router]);

  const activeBulan = bulan ?? data?.periode?.bulan ?? 12;
  const activeTahun = tahun ?? data?.periode?.tahun ?? 2024;
  const years = data?.availableYears?.length ? data.availableYears : [2024];

  const salesMarginPct =
    data && data.kpi.penjualanBulanIni.totalPendapatan > 0
      ? (data.kpi.penjualanBulanIni.totalLabaKotor /
          data.kpi.penjualanBulanIni.totalPendapatan) *
        100
      : null;

  const salesDeltaLabel =
    data && data.mom.penjualanTransaksiPct !== null
      ? `${formatPercent(data.mom.penjualanTransaksiPct, { withSign: true })} vs bln lalu`
      : null;
  const stockInDeltaLabel =
    data && data.mom.stokMasukPct !== null
      ? `${formatPercent(data.mom.stokMasukPct, { withSign: true })} vs bln lalu`
      : null;
  const stockOutDeltaLabel =
    data && data.mom.stokKeluarPct !== null
      ? `${formatPercent(data.mom.stokKeluarPct, { withSign: true })} vs bln lalu`
      : null;

  return (
    <div className="space-y-5">
      {/* Header + Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-400">Beranda</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Beranda
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ringkasan kinerja penjualan dan status persediaan KSU SIDI Mart (Periode {activeTahun})
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-2xs self-start sm:self-auto">
          <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            id="beranda-bulan"
            name="beranda-bulan"
            aria-label="Pilih Bulan"
            value={activeBulan}
            onChange={(e) => setBulan(Number(e.target.value))}
            className="text-sm font-semibold text-slate-700 bg-transparent focus:outline-none cursor-pointer pr-1"
          >
            {Object.entries(MONTH_NAMES_ID).map(([num, name]) => (
              <option key={num} value={num}>
                {name}
              </option>
            ))}
          </select>
          <select
            id="beranda-tahun"
            name="beranda-tahun"
            aria-label="Pilih Tahun"
            value={activeTahun}
            onChange={(e) => setTahun(Number(e.target.value))}
            className="text-sm font-semibold text-slate-700 bg-transparent focus:outline-none cursor-pointer border-l border-slate-200 pl-2"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center py-24 text-slate-500 gap-2.5">
          <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
          <span className="text-sm">Memuat ringkasan dashboard...</span>
        </div>
      ) : data && !data.hasData ? (
        <EmptyDataState />
      ) : data ? (
        <>
          <NegativeStockBanner
            totalCount={data.negativeStock.totalCount}
            items={data.negativeStock.items}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiStatCard
              label="PENJUALAN BULAN INI"
              value={formatNumber(data.kpi.penjualanBulanIni.totalTransaksi)}
              deltaLabel={salesDeltaLabel}
              deltaTone={
                data.mom.penjualanTransaksiPct !== null &&
                data.mom.penjualanTransaksiPct < 0
                  ? 'negative'
                  : 'positive'
              }
              secondaryText={`${formatRupiahCompact(data.kpi.penjualanBulanIni.totalPendapatan)}${
                salesMarginPct !== null ? ` · Margin ${formatPercent(salesMarginPct)}` : ''
              }`}
              subtext="Transaksi SALE valid (non-void)"
              tone="default"
            />
            <KpiStatCard
              label="STOK MASUK BULAN INI"
              value={formatNumber(data.kpi.stokMasukBulanIni.totalTransaksi)}
              deltaLabel={stockInDeltaLabel}
              deltaTone={
                data.mom.stokMasukPct !== null && data.mom.stokMasukPct < 0
                  ? 'negative'
                  : 'positive'
              }
              subtext="Transaksi transfer masuk (TRF+) & ADJ+"
              tone="green"
            />
            <KpiStatCard
              label="STOK KELUAR BULAN INI"
              value={formatNumber(data.kpi.stokKeluarBulanIni.totalTransaksi)}
              deltaLabel={stockOutDeltaLabel}
              deltaTone="neutral"
              subtext="Transaksi SALE, TRF-, dan ADJ-"
              tone="red"
            />
            <KpiStatCard
              label="PRODUK TERLARIS BULAN INI"
              value={data.kpi.produkTerlarisBulanIni?.namaProduk || '-'}
              subtext={
                data.kpi.produkTerlarisBulanIni
                  ? `${formatNumber(data.kpi.produkTerlarisBulanIni.totalQtyTerjual)} ${(
                      data.kpi.produkTerlarisBulanIni.satuan || 'pcs'
                    ).toLowerCase()} terjual bulan ini`
                  : 'Belum ada transaksi bulan ini'
              }
              tone="blue"
              compactValue
            />
          </div>

          <InsightPanel
            title="Ringkasan Insight Utama"
            subtitle="Analisis otomatis berbasis aturan dari data transaksi dan klasterisasi periode aktif"
            items={data.insights}
            columns={2}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <CategorySalesBarChart
                data={data.penjualanPerKategori}
                tahun={data.periode.tahun}
              />
            </div>
            <div className="lg:col-span-5">
              <StockSegmentDonutChart
                totalItemAktif={data.segmentasiStok.totalItemAktif}
                items={data.segmentasiStok.items}
              />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
