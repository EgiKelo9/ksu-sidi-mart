'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Calendar, Filter, Info, Layers, Loader2, RotateCcw } from 'lucide-react';
import { CollapsibleModelQualityCard } from '@/components/cards/CollapsibleModelQualityCard';
import { InsightPanel } from '@/components/cards/InsightPanel';
import { TopProductListCard } from '@/components/cards/TopProductListCard';
import { CentroidHeatmapCard } from '@/components/charts/CentroidHeatmapCard';
import { KMeansScatterPlot } from '@/components/charts/KMeansScatterPlot';
import { EmptyDataState } from '@/components/layout/EmptyDataState';
import { ClusterDetailModal } from '@/components/tables/ClusterDetailModal';
import { StockHistoryTable } from '@/components/tables/StockHistoryTable';
import { GlossaryPopover } from '@/components/ui/GlossaryPopover';
import { formatNumber, MONTH_NAMES_ID } from '@/lib/formatters';
import { getNextSort } from '@/lib/sorting';
import type { ClusteringStockResponse, FsnClusterLabel } from '@/types/clustering';
import type {
  ClusterDetailPreset,
  ClusterDetailSortKey,
  SortDirection,
  StockHistorySortKey,
} from '@/types/common';

const VALID_KLASTER_PARAMS = new Set<FsnClusterLabel>(['Fast-Moving', 'Slow-Moving', 'Non-Moving']);

function StokBarangContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialNegativeOnly = searchParams.get('negativeOnly') === 'true';
  const rawInitKlaster = searchParams.get('klaster') || '';
  const rawInitPreset = searchParams.get('preset') || '';

  const initialPreset: ClusterDetailPreset =
    rawInitPreset === 'fast_stockout' || rawInitPreset === 'non_overstock'
      ? rawInitPreset
      : 'all';
  const parsedInitKlaster = VALID_KLASTER_PARAMS.has(rawInitKlaster as FsnClusterLabel)
    ? rawInitKlaster
    : 'all';
  const initialKlaster =
    initialPreset === 'fast_stockout' && parsedInitKlaster !== 'Fast-Moving'
      ? 'all'
      : initialPreset === 'non_overstock' && parsedInitKlaster !== 'Non-Moving'
        ? 'all'
        : parsedInitKlaster;

  const [data, setData] = useState<ClusteringStockResponse | null>(null);
  const [tahun, setTahun] = useState<number | null>(null);
  const [bulan, setBulan] = useState<number>(0);
  const [kategori, setKategori] = useState<string>('all');
  const [klaster, setKlaster] = useState<string>(initialKlaster);
  const [negativeOnly, setNegativeOnly] = useState<boolean>(initialNegativeOnly);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortBy, setSortBy] = useState<StockHistorySortKey>('tanggal');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  // State terpisah untuk Modal Detail agar pencarian/paginasi di modal pakai fast path onlyDetail=true
  const [detailModalOpen, setDetailModalOpen] = useState<boolean>(initialPreset !== 'all');
  const [detailSearchInput, setDetailSearchInput] = useState('');
  const [debouncedDetailSearch, setDebouncedDetailSearch] = useState('');
  const [detailPage, setDetailPage] = useState(1);
  const [detailPageSize, setDetailPageSize] = useState(25);
  const [detailSortBy, setDetailSortBy] = useState<ClusterDetailSortKey>(
    initialPreset === 'non_overstock' ? 'stokTutup' : 'stokKeluar'
  );
  const [detailSortDir, setDetailSortDir] = useState<SortDirection>('desc');
  const [detailPreset, setDetailPreset] = useState<ClusterDetailPreset>(initialPreset);
  const [detailData, setDetailData] = useState<ClusteringStockResponse | null>(null);
  const [detailLoadedKey, setDetailLoadedKey] = useState<string>('');

  const [loadedKey, setLoadedKey] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedDetailSearch(detailSearchInput.trim());
      setDetailPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [detailSearchInput]);

  const requestKey = `${tahun ?? 'default'}|${bulan}|${kategori}|${klaster}|${negativeOnly}|${debouncedSearch}|${page}|${pageSize}|${sortBy}|${sortDir}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const params = new URLSearchParams();
        if (tahun !== null) params.set('tahun', String(tahun));
        params.set('bulan', String(bulan));
        if (kategori !== 'all') params.set('kategori', kategori);
        if (klaster !== 'all') params.set('klaster', klaster);
        if (negativeOnly) params.set('negativeOnly', 'true');
        if (debouncedSearch) params.set('search', debouncedSearch);
        params.set('page', String(page));
        params.set('pageSize', String(pageSize));
        params.set('sortBy', sortBy);
        params.set('sortDir', sortDir);
        params.set('detailPage', '1');
        params.set('detailPageSize', '1');

        const res = await fetch(`/api/clustering/stock?${params.toString()}`, {
          cache: 'no-store',
        });

        if (!active) return;
        if (res.status === 401) {
          const errJson = (await res.json().catch(() => ({}))) as { code?: string };
          router.replace(errJson.code === 'SESSION_EXPIRED' ? '/login?expired=1' : '/login');
          return;
        }

        const json = (await res.json()) as ClusteringStockResponse & { error?: string };
        if (!active) return;

        if (!res.ok || !json.success) {
          setError(json.error || 'Gagal memuat data segmentasi stok.');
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
  }, [
    bulan,
    debouncedSearch,
    kategori,
    klaster,
    negativeOnly,
    page,
    pageSize,
    requestKey,
    router,
    sortBy,
    sortDir,
    tahun,
  ]);

  const activeTahun = tahun ?? data?.periode?.tahun ?? 2024;
  const detailRequestKey = `${activeTahun}|${kategori}|${klaster}|${detailPreset}|${debouncedDetailSearch}|${detailPage}|${detailPageSize}|${detailSortBy}|${detailSortDir}`;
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
        if (kategori !== 'all') params.set('kategori', kategori);
        if (detailPreset !== 'all') {
          params.set('detailPreset', detailPreset);
        } else if (klaster !== 'all') {
          params.set('klaster', klaster);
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
        // Abaikan error sementara pada modal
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
    detailModalOpen,
    detailPage,
    detailPageSize,
    detailPreset,
    detailRequestKey,
    detailSortBy,
    detailSortDir,
    kategori,
    klaster,
    router,
  ]);

  function handleHistorySort(columnKey: StockHistorySortKey) {
    const next = getNextSort(sortBy, sortDir, columnKey);
    setSortBy(next.sortBy);
    setSortDir(next.sortDir);
    setPage(1);
  }

  function handleDetailSort(columnKey: ClusterDetailSortKey) {
    const next = getNextSort(detailSortBy, detailSortDir, columnKey);
    setDetailSortBy(next.sortBy);
    setDetailSortDir(next.sortDir);
    setDetailPage(1);
  }

  function handlePresetChange(nextPreset: ClusterDetailPreset) {
    setDetailPreset(nextPreset);
    if (nextPreset === 'fast_stockout' && klaster !== 'all' && klaster !== 'Fast-Moving') {
      setKlaster('all');
    } else if (nextPreset === 'non_overstock' && klaster !== 'all' && klaster !== 'Non-Moving') {
      setKlaster('all');
    }
    setDetailSortBy(nextPreset === 'non_overstock' ? 'stokTutup' : 'stokKeluar');
    setDetailSortDir('desc');
    setDetailPage(1);
  }

  function handleOpenPreset(preset: ClusterDetailPreset) {
    handlePresetChange(preset);
    setDetailModalOpen(true);
  }

  function handleResetAll() {
    setKlaster('all');
    setKategori('all');
    setBulan(0);
    setTahun(null);
    setNegativeOnly(false);
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  }

  const availableYears = data?.availableYears?.length ? data.availableYears : [2024];
  const categories = data?.categories || [];
  const activePeriodeLabel =
    bulan === 0 ? String(activeTahun) : `${MONTH_NAMES_ID[bulan] || 'Bulan'} ${activeTahun}`;

  const recByCluster = new Map(
    (data?.fsnRecommendations || []).map((rec) => [rec.klaster, rec])
  );
  const fastRec = recByCluster.get('Fast-Moving');
  const slowRec = recByCluster.get('Slow-Moving');
  const nonRec = recByCluster.get('Non-Moving');

  const fastCount = data?.actionableCounts?.clusterCounts?.fastMoving ?? data?.evaluasi?.fastMovingCount ?? 0;
  const slowCount = data?.actionableCounts?.clusterCounts?.slowMoving ?? data?.evaluasi?.slowMovingCount ?? 0;
  const nonCount = data?.actionableCounts?.clusterCounts?.nonMoving ?? data?.evaluasi?.nonMovingCount ?? 0;

  const activeSingleCluster: FsnClusterLabel | null =
    detailPreset === 'all' && VALID_KLASTER_PARAMS.has(klaster as FsnClusterLabel)
      ? (klaster as FsnClusterLabel)
      : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <nav aria-label="Breadcrumb" className="text-xs font-medium text-[#475569]">
          <Link href="/" className="text-[#2563EB] hover:underline">
            Beranda
          </Link>
          <span className="mx-1.5 text-slate-400">&gt;</span>
          <span className="text-[#0F172A] font-semibold">Stok Barang</span>
        </nav>
        <h1 className="text-[28px] leading-[36px] font-semibold text-[#0F172A] tracking-tight mt-0.5">
          Stok Barang
        </h1>
        <p className="text-sm leading-5 text-[#475569] mt-0.5">
          Segmentasi stok K-Means (kerangka FSN) dan riwayat mutasi persediaan
        </p>
      </div>

      {/* Bar Filter Terpadu */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Segmen */}
            <label className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#64748B] bg-white text-sm text-[#475569]">
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Segmen:</span>
              <select
                id="stok-segmen"
                name="stok-segmen"
                aria-label="Filter Segmen Klaster FSN"
                value={klaster}
                onChange={(e) => {
                  const nextKlaster = e.target.value;
                  setKlaster(nextKlaster);
                  if (
                    (detailPreset === 'fast_stockout' &&
                      nextKlaster !== 'all' &&
                      nextKlaster !== 'Fast-Moving') ||
                    (detailPreset === 'non_overstock' &&
                      nextKlaster !== 'all' &&
                      nextKlaster !== 'Non-Moving')
                  ) {
                    setDetailPreset('all');
                  }
                  setPage(1);
                  setDetailPage(1);
                }}
                className="font-semibold text-[#0F172A] bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Segmen</option>
                <option value="Fast-Moving">Fast-Moving</option>
                <option value="Slow-Moving">Slow-Moving</option>
                <option value="Non-Moving">Non-Moving</option>
              </select>
            </label>

            {/* Kategori */}
            <label className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#64748B] bg-white text-sm text-[#475569]">
              <Filter className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kategori:</span>
              <select
                id="stok-kategori"
                name="stok-kategori"
                aria-label="Filter Kategori Produk"
                value={kategori}
                onChange={(e) => {
                  setKategori(e.target.value);
                  setPage(1);
                  setDetailPage(1);
                }}
                className="font-semibold text-[#0F172A] bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Kategori ({categories.length || 13})</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            {/* Bulan */}
            <label className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#64748B] bg-white text-sm text-[#475569]">
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Bulan:</span>
              <select
                id="stok-bulan"
                name="stok-bulan"
                aria-label="Filter Bulan Riwayat Stok"
                value={bulan}
                onChange={(e) => {
                  setBulan(Number(e.target.value));
                  setPage(1);
                }}
                className="font-semibold text-[#0F172A] bg-transparent focus:outline-none cursor-pointer"
              >
                <option value={0}>Semua Bulan</option>
                {Object.entries(MONTH_NAMES_ID).map(([num, name]) => (
                  <option key={num} value={num}>
                    {name}
                  </option>
                ))}
              </select>
            </label>

            {/* Tahun */}
            <label className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#64748B] bg-white text-sm text-[#475569]">
              <span>Tahun:</span>
              <select
                id="stok-tahun"
                name="stok-tahun"
                aria-label="Filter Tahun Stok"
                value={activeTahun}
                onChange={(e) => {
                  setTahun(Number(e.target.value));
                  setPage(1);
                  setDetailPage(1);
                }}
                className="font-semibold text-[#0F172A] bg-transparent tabular-nums focus:outline-none cursor-pointer"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border border-[#64748B] bg-white hover:bg-slate-50 text-sm font-medium text-[#0F172A] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <RotateCcw className="w-4 h-4 text-[#475569]" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <GlossaryPopover
              context="stock"
              variant="icon"
              ariaLabel="Glosarium istilah stok & FSN"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs text-[#1E40AF]">
          <Info className="w-4 h-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
          <span>
            Filter Segmen, Kategori, dan Tahun berlaku untuk kartu Top-5, insight, scatter, heatmap
            sentroid, dan tabel. Filter Bulan khusus menyaring tabel transaksi stok.
          </span>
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
          <span className="text-sm">Memuat segmentasi stok K-Means...</span>
        </div>
      ) : data && !data.hasData ? (
        <EmptyDataState />
      ) : data ? (
        <>
          {/* Baris 1: 3 Kartu Top-5 Segmen FSN (Teal ● / Amber ▲ / Violet ■) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <TopProductListCard
              title="5 Barang Fast-Moving"
              subtitle={`Stok Keluar tertinggi · ${activeTahun}`}
              indicator="fast"
              metricBadge={{
                text: `${formatNumber(fastCount)} item`,
                tone: 'teal',
                clusterShape: 'Fast-Moving',
              }}
              accentColor="teal"
              items={data.top5FastMoving.map((p) => ({
                key: p.idProduk,
                name: p.namaProduk,
                metric: `${formatNumber(p.stokKeluar)} ${(p.satuan || 'pcs').toLowerCase()}/thn`,
              }))}
              footerNote={
                fastRec
                  ? { label: fastRec.headline, text: fastRec.guidance, tone: 'teal' }
                  : undefined
              }
            />
            <TopProductListCard
              title="5 Barang Slow-Moving"
              subtitle={`Perputaran menengah · ${activeTahun}`}
              indicator="slow"
              metricBadge={{
                text: `${formatNumber(slowCount)} item`,
                tone: 'amber',
                clusterShape: 'Slow-Moving',
              }}
              accentColor="amber"
              items={data.top5SlowMoving.map((p) => ({
                key: p.idProduk,
                name: p.namaProduk,
                metric: `${formatNumber(p.stokKeluar)} ${(p.satuan || 'pcs').toLowerCase()}/thn`,
              }))}
              footerNote={
                slowRec
                  ? { label: slowRec.headline, text: slowRec.guidance, tone: 'amber' }
                  : undefined
              }
            />
            <TopProductListCard
              title="5 Barang Non-Moving"
              subtitle={`Perputaran terendah · ${activeTahun}`}
              indicator="non"
              metricBadge={{
                text: `${formatNumber(nonCount)} item`,
                tone: 'violet',
                clusterShape: 'Non-Moving',
              }}
              accentColor="violet"
              items={data.top5NonMoving.map((p) => ({
                key: p.idProduk,
                name: p.namaProduk,
                metric: `${formatNumber(p.stokKeluar)} ${(p.satuan || 'pcs').toLowerCase()}/thn`,
              }))}
              footerNote={
                nonRec
                  ? { label: nonRec.headline, text: nonRec.guidance, tone: 'violet' }
                  : undefined
              }
            />
          </div>

          {/* Baris 2: Ringkasan Insight Stok (3 Kolom) */}
          <InsightPanel
            title="Ringkasan Insight Stok"
            subtitle="Temuan risiko kehabisan stok, penumpukan barang tidak laku, dan kecepatan perputaran antar segmen"
            items={data.insights}
            columns={3}
            onActionPreset={handleOpenPreset}
          />

          {/* Baris 3: Scatter Plot + Heatmap Sentroid 3×5 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <KMeansScatterPlot
              points={data.scatterPoints}
              onOpenDetail={() => setDetailModalOpen(true)}
            />
            <CentroidHeatmapCard
              sentroidNormalized={data.sentroidNormalized}
              sentroidOriginal={data.sentroidOriginal}
            />
          </div>

          {/* Baris 4: Kartu Lipat Kualitas Model Klaster (4 desimal) */}
          <CollapsibleModelQualityCard
            silhouetteScore={data.evaluasi?.silhouetteScore ?? null}
            daviesBouldinIndex={data.evaluasi?.daviesBouldinIndex ?? null}
            nInit={data.evaluasi?.nInit ?? 10}
            tahun={activeTahun}
          />

          {/* Baris 5: Tabel Data Transaksi Stok */}
          <StockHistoryTable
            rows={data.riwayatMutasi.data}
            total={data.riwayatMutasi.total}
            page={data.riwayatMutasi.page}
            pageSize={data.riwayatMutasi.pageSize}
            periodeLabel={activePeriodeLabel}
            searchValue={searchInput}
            negativeOnly={negativeOnly}
            sortBy={sortBy}
            sortDir={sortDir}
            onSearchChange={setSearchInput}
            onToggleNegativeOnly={(next) => {
              setNegativeOnly(next);
              setPage(1);
            }}
            onResetFilters={handleResetAll}
            onSort={handleHistorySort}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            loading={loading}
          />

          {/* Modal Detail Segmentasi Stok (5 Varian) */}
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
            activeSingleCluster={activeSingleCluster}
            actionableCounts={detailData?.actionableCounts || data.actionableCounts}
            onSearchChange={setDetailSearchInput}
            onSort={handleDetailSort}
            onPresetChange={handlePresetChange}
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

export default function StokBarangPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24 text-[#475569] gap-2.5">
          <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
          <span className="text-sm">Memuat halaman Stok Barang...</span>
        </div>
      }
    >
      <StokBarangContent />
    </Suspense>
  );
}
