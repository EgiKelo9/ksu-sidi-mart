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
import { ClusterDetailModal } from '@/components/tables/ClusterDetailModal';
import { TopCategoryProductsTable } from '@/components/tables/TopCategoryProductsTable';
import {
  formatNumber,
  formatPercent,
  formatRupiahCompact,
  MONTH_NAMES_ID,
} from '@/lib/formatters';
import { getNextSort } from '@/lib/sorting';
import type { ClusteringStockResponse, FsnClusterLabel } from '@/types/clustering';
import type {
  ClusterDetailPreset,
  ClusterDetailSortKey,
  SortDirection,
} from '@/types/common';
import type { DashboardSummaryResponse } from '@/types/olap';

export default function BerandaPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardSummaryResponse | null>(null);
  const [bulan, setBulan] = useState<number | null>(null);
  const [tahun, setTahun] = useState<number | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Modal Detail Segmentasi Stok (dibuka dari Donat FSN / Insight Beranda)
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailKlaster, setDetailKlaster] = useState<FsnClusterLabel | null>(null);
  const [detailPreset, setDetailPreset] = useState<ClusterDetailPreset>('all');
  const [detailSearchInput, setDetailSearchInput] = useState('');
  const [debouncedDetailSearch, setDebouncedDetailSearch] = useState('');
  const [detailPage, setDetailPage] = useState(1);
  const [detailPageSize, setDetailPageSize] = useState(25);
  const [detailSortBy, setDetailSortBy] = useState<ClusterDetailSortKey>('stokKeluar');
  const [detailSortDir, setDetailSortDir] = useState<SortDirection>('desc');
  const [detailData, setDetailData] = useState<ClusteringStockResponse | null>(null);
  const [detailLoadedKey, setDetailLoadedKey] = useState('');

  const requestKey = `${tahun ?? 'default'}-${bulan ?? 'default'}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedDetailSearch(detailSearchInput.trim());
      setDetailPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [detailSearchInput]);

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
  const activeNamaBulan = MONTH_NAMES_ID[activeBulan] || data?.periode?.namaBulan || 'Desember';
  const activePeriodLabel = `${activeNamaBulan} ${activeTahun}`;
  const activePeriodUpper = activePeriodLabel.toUpperCase();
  const years = data?.availableYears?.length ? data.availableYears : [2024];

  const detailRequestKey = `${activeTahun}|${detailKlaster ?? 'all'}|${detailPreset}|${debouncedDetailSearch}|${detailPage}|${detailPageSize}|${detailSortBy}|${detailSortDir}`;
  const detailLoading = detailModalOpen && detailLoadedKey !== detailRequestKey;

  useEffect(() => {
    if (!detailModalOpen) return;
    let active = true;

    async function loadDetail() {
      try {
        const params = new URLSearchParams({
          onlyDetail: 'true',
          tahun: String(activeTahun),
          detailPage: String(detailPage),
          detailPageSize: String(detailPageSize),
          detailSortBy,
          detailSortDir,
        });
        if (detailPreset !== 'all') {
          params.set('detailPreset', detailPreset);
        } else if (detailKlaster) {
          params.set('klaster', detailKlaster);
        }
        if (debouncedDetailSearch) {
          params.set('detailSearch', debouncedDetailSearch);
        }

        const res = await fetch(`/api/clustering/stock?${params.toString()}`, {
          cache: 'no-store',
        });
        if (!active) return;
        if (res.status === 401) {
          const errJson = (await res.json().catch(() => ({}))) as { code?: string };
          router.replace(errJson.code === 'SESSION_EXPIRED' ? '/login?expired=1' : '/login');
          return;
        }
        const json = (await res.json()) as ClusteringStockResponse;
        if (active && res.ok && json.success) {
          setDetailData(json);
        }
      } catch {
        // Biarkan modal menampilkan state sebelumnya jika jaringan gagal sesaat
      } finally {
        if (active) setDetailLoadedKey(detailRequestKey);
      }
    }

    void loadDetail();
    return () => {
      active = false;
    };
  }, [
    activeTahun,
    debouncedDetailSearch,
    detailKlaster,
    detailModalOpen,
    detailPage,
    detailPageSize,
    detailPreset,
    detailRequestKey,
    detailSortBy,
    detailSortDir,
    router,
  ]);

  function openModalForSegment(klaster: FsnClusterLabel) {
    setDetailKlaster(klaster);
    setDetailPreset('all');
    setDetailSortBy(klaster === 'Non-Moving' ? 'stokTutup' : 'stokKeluar');
    setDetailSortDir('desc');
    setDetailSearchInput('');
    setDetailPage(1);
    setDetailModalOpen(true);
  }

  function openModalForPreset(preset: ClusterDetailPreset) {
    setDetailKlaster(null);
    setDetailPreset(preset);
    setDetailSortBy(preset === 'non_overstock' ? 'stokTutup' : 'stokKeluar');
    setDetailSortDir('desc');
    setDetailSearchInput('');
    setDetailPage(1);
    setDetailModalOpen(true);
  }

  function handleDetailSort(columnKey: ClusterDetailSortKey) {
    const next = getNextSort(detailSortBy, detailSortDir, columnKey);
    setDetailSortBy(next.sortBy);
    setDetailSortDir(next.sortDir);
    setDetailPage(1);
  }

  const salesMarginPct =
    data && data.kpi.penjualanBulanIni.totalPendapatan > 0
      ? (data.kpi.penjualanBulanIni.totalLabaKotor /
          data.kpi.penjualanBulanIni.totalPendapatan) *
        100
      : null;

  const salesMomPct = data?.mom.pendapatanPct ?? null;
  const stockInMomPct = data?.mom.stokMasukPct ?? null;
  const stockOutMomPct = data?.mom.stokKeluarPct ?? null;

  return (
    <div className="space-y-5">
      {/* Header + Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#475569]">Beranda</p>
          <h1 className="text-[28px] leading-[36px] font-semibold text-[#0F172A] tracking-tight mt-0.5">
            Beranda
          </h1>
          <p className="text-sm leading-5 text-[#475569] mt-0.5">
            Ringkasan {activePeriodLabel}
          </p>
        </div>

        <div className="inline-flex items-center gap-2.5 h-[42px] bg-white border border-[#64748B] rounded-lg px-3.5 self-start sm:self-auto">
          <Calendar className="w-[18px] h-[18px] text-[#475569] shrink-0" aria-hidden="true" />
          <select
            id="beranda-bulan"
            name="beranda-bulan"
            aria-label="Pilih Bulan"
            value={activeBulan}
            onChange={(e) => setBulan(Number(e.target.value))}
            className="text-sm font-medium text-[#0F172A] bg-transparent focus:outline-none cursor-pointer pr-1"
          >
            {Object.entries(MONTH_NAMES_ID).map(([num, name]) => (
              <option key={num} value={num}>
                {name}
              </option>
            ))}
          </select>
          <span className="h-5 w-px bg-[#E2E8F0]" aria-hidden="true" />
          <select
            id="beranda-tahun"
            name="beranda-tahun"
            aria-label="Pilih Tahun"
            value={activeTahun}
            onChange={(e) => setTahun(Number(e.target.value))}
            className="text-sm font-medium text-[#0F172A] bg-transparent focus:outline-none cursor-pointer tabular-nums"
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
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center py-24 text-[#475569] gap-2.5">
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

          {/* 3 Kartu KPI Bulanan */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <KpiStatCard
              label={`PENJUALAN ${activePeriodUpper}`}
              value={formatRupiahCompact(data.kpi.penjualanBulanIni.totalPendapatan)}
              deltaLabel={
                salesMomPct !== null ? formatPercent(salesMomPct, { withSign: true }) : null
              }
              deltaTone={
                salesMomPct !== null && salesMomPct < 0 ? 'negative' : 'positive'
              }
              deltaDirection={
                salesMomPct === null ? null : salesMomPct < 0 ? 'down' : 'up'
              }
              secondaryText={`${formatNumber(data.kpi.penjualanBulanIni.totalTransaksi)} transaksi${
                salesMarginPct !== null ? ` · Margin ${formatPercent(salesMarginPct)}` : ''
              }`}
              secondaryEmphasized
              subtext="Transaksi SALE valid (non-void)"
            />
            <KpiStatCard
              label={`STOK MASUK ${activePeriodUpper}`}
              value={formatNumber(data.kpi.stokMasukBulanIni.totalTransaksi)}
              deltaLabel={
                stockInMomPct !== null ? formatPercent(stockInMomPct, { withSign: true }) : null
              }
              deltaTone={
                stockInMomPct !== null && stockInMomPct < 0 ? 'negative' : 'positive'
              }
              deltaDirection={
                stockInMomPct === null ? null : stockInMomPct < 0 ? 'down' : 'up'
              }
              secondaryText="Jumlah transaksi masuk periode ini"
              subtext="Transfer masuk (TRF+) & ADJ+"
            />
            <KpiStatCard
              label={`STOK KELUAR ${activePeriodUpper}`}
              value={formatNumber(data.kpi.stokKeluarBulanIni.totalTransaksi)}
              deltaLabel={
                stockOutMomPct !== null ? formatPercent(stockOutMomPct, { withSign: true }) : null
              }
              deltaTone={
                stockOutMomPct !== null && stockOutMomPct < 0 ? 'negative' : 'positive'
              }
              deltaDirection={
                stockOutMomPct === null ? null : stockOutMomPct < 0 ? 'down' : 'up'
              }
              secondaryText="Jumlah transaksi keluar periode ini"
              subtext="Transaksi SALE, TRF-, dan ADJ-"
            />
          </div>

          {/* Ringkasan Insight Utama (2×2) */}
          <InsightPanel
            title="Ringkasan Insight Utama"
            subtitle="Analisis otomatis berbasis aturan dari transaksi dan klasterisasi periode aktif"
            items={data.insights}
            columns={2}
            onActionPreset={openModalForPreset}
          />

          {/* Top 1 Produk Terlaris per Kategori (13 Kategori) */}
          <TopCategoryProductsTable
            rows={data.top1PerKategori || []}
            periodeLabel={activePeriodLabel}
          />

          {/* Panel Visualisasi Bawah (7 + 5) */}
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
                onSelectSegment={openModalForSegment}
              />
            </div>
          </div>

          <ClusterDetailModal
            open={detailModalOpen}
            onClose={() => setDetailModalOpen(false)}
            rows={detailData?.detailKlaster.data || []}
            total={detailData?.detailKlaster.total || 0}
            page={detailData?.detailKlaster.page || detailPage}
            pageSize={detailPageSize}
            searchValue={detailSearchInput}
            sortBy={detailSortBy}
            sortDir={detailSortDir}
            preset={detailPreset}
            activeSingleCluster={detailPreset === 'all' ? detailKlaster : null}
            actionableCounts={detailData?.actionableCounts}
            onSearchChange={setDetailSearchInput}
            onSort={handleDetailSort}
            onPresetChange={(nextPreset) => {
              setDetailKlaster(null);
              setDetailPreset(nextPreset);
              setDetailSortBy(nextPreset === 'non_overstock' ? 'stokTutup' : 'stokKeluar');
              setDetailSortDir('desc');
              setDetailPage(1);
            }}
            onPageChange={setDetailPage}
            onPageSizeChange={(nextSize) => {
              setDetailPageSize(nextSize);
              setDetailPage(1);
            }}
            loading={detailLoading}
          />
        </>
      ) : null}
    </div>
  );
}
