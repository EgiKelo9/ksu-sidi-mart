'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { ClusterMetricCard } from '@/components/cards/ClusterMetricCard';
import { InsightPanel } from '@/components/cards/InsightPanel';
import { TopProductListCard } from '@/components/cards/TopProductListCard';
import { CentroidBarChart } from '@/components/charts/CentroidBarChart';
import { KMeansScatterPlot } from '@/components/charts/KMeansScatterPlot';
import { EmptyDataState } from '@/components/layout/EmptyDataState';
import { ClusterDetailModal } from '@/components/tables/ClusterDetailModal';
import { StockHistoryTable } from '@/components/tables/StockHistoryTable';
import { formatNumber, MONTH_NAMES_ID } from '@/lib/formatters';
import { getNextSort } from '@/lib/sorting';
import type { ClusteringStockResponse } from '@/types/clustering';
import type {
  ClusterDetailPreset,
  ClusterDetailSortKey,
  SortDirection,
  StockHistorySortKey,
} from '@/types/common';

const VALID_KLASTER_PARAMS = new Set(['Fast-Moving', 'Slow-Moving', 'Non-Moving']);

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
  const parsedInitKlaster = VALID_KLASTER_PARAMS.has(rawInitKlaster) ? rawInitKlaster : 'all';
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
  const [sortBy, setSortBy] = useState<StockHistorySortKey>('tanggal');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const [detailModalOpen, setDetailModalOpen] = useState<boolean>(initialPreset !== 'all');
  const [detailSearchInput, setDetailSearchInput] = useState('');
  const [debouncedDetailSearch, setDebouncedDetailSearch] = useState('');
  const [detailPage, setDetailPage] = useState(1);
  const [detailSortBy, setDetailSortBy] = useState<ClusterDetailSortKey>('stokKeluar');
  const [detailSortDir, setDetailSortDir] = useState<SortDirection>('desc');
  const [detailPreset, setDetailPreset] = useState<ClusterDetailPreset>(initialPreset);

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

  const requestKey = `${tahun ?? 'default'}|${bulan}|${kategori}|${klaster}|${negativeOnly}|${debouncedSearch}|${page}|${sortBy}|${sortDir}|${detailPage}|${debouncedDetailSearch}|${detailSortBy}|${detailSortDir}|${detailPreset}`;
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
        params.set('pageSize', '10');
        params.set('sortBy', sortBy);
        params.set('sortDir', sortDir);
        params.set('detailPage', String(detailPage));
        params.set('detailPageSize', '15');
        params.set('detailSortBy', detailSortBy);
        params.set('detailSortDir', detailSortDir);
        if (detailPreset !== 'all') params.set('detailPreset', detailPreset);
        if (debouncedDetailSearch) params.set('detailSearch', debouncedDetailSearch);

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
    debouncedDetailSearch,
    debouncedSearch,
    detailPage,
    detailPreset,
    detailSortBy,
    detailSortDir,
    kategori,
    klaster,
    negativeOnly,
    page,
    requestKey,
    router,
    sortBy,
    sortDir,
    tahun,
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
    setDetailPage(1);
  }

  function handleOpenPreset(preset: Exclude<ClusterDetailPreset, 'all'>) {
    handlePresetChange(preset);
    setDetailModalOpen(true);
  }

  const activeTahun = tahun ?? data?.periode?.tahun ?? 2024;
  const availableYears = data?.availableYears?.length ? data.availableYears : [2024];
  const categories = data?.categories || [];

  const sil = data?.evaluasi?.silhouetteScore ?? null;
  const dbi = data?.evaluasi?.daviesBouldinIndex ?? null;

  const silBadge =
    sil === null
      ? { text: 'Belum Dievaluasi', tone: 'slate' as const }
      : sil > 0.7
        ? { text: 'Struktur Klaster: Kuat (> 0.70)', tone: 'green' as const }
        : sil >= 0.5
          ? { text: 'Struktur Klaster: Memadai (>= 0.50)', tone: 'green' as const }
          : { text: 'Perlu Evaluasi Ulang (< 0.50)', tone: 'amber' as const };

  const dbiBadge =
    dbi === null
      ? { text: 'Belum Dievaluasi', tone: 'slate' as const }
      : dbi <= 1.0
        ? { text: 'Separasi Klaster: Baik (mendekati 0)', tone: 'green' as const }
        : { text: 'Separasi Moderat', tone: 'amber' as const };

  const recByCluster = new Map(
    (data?.fsnRecommendations || []).map((rec) => [rec.klaster, rec])
  );
  const fastRec = recByCluster.get('Fast-Moving');
  const slowRec = recByCluster.get('Slow-Moving');
  const nonRec = recByCluster.get('Non-Moving');

  return (
    <div className="space-y-5">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Beranda <span className="mx-1">&gt;</span>{' '}
            <span className="text-slate-600 font-semibold">Stok Barang</span>
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Stok Barang
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Hasil segmentasi stok K-Means Clustering (kerangka FSN) dan riwayat mutasi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 shadow-2xs focus:outline-none focus:border-[#2563EB] cursor-pointer"
          >
            <option value="all">Semua Segmen</option>
            <option value="Fast-Moving">Fast-Moving</option>
            <option value="Slow-Moving">Slow-Moving</option>
            <option value="Non-Moving">Non-Moving</option>
          </select>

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
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 shadow-2xs focus:outline-none focus:border-[#2563EB] cursor-pointer"
          >
            <option value="all">Semua Kategori ({categories.length || 13})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            id="stok-bulan"
            name="stok-bulan"
            aria-label="Filter Bulan Riwayat Stok"
            value={bulan}
            onChange={(e) => {
              setBulan(Number(e.target.value));
              setPage(1);
            }}
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 shadow-2xs focus:outline-none focus:border-[#2563EB] cursor-pointer"
          >
            <option value={0}>Semua Bulan</option>
            {Object.entries(MONTH_NAMES_ID).map(([num, name]) => (
              <option key={num} value={num}>
                {name}
              </option>
            ))}
          </select>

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
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 shadow-2xs focus:outline-none focus:border-[#2563EB] cursor-pointer"
          >
            {availableYears.map((y) => (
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
          <span className="text-sm">Memuat segmentasi stok K-Means...</span>
        </div>
      ) : data && !data.hasData ? (
        <EmptyDataState />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <TopProductListCard
              title="5 Barang Fast-Moving"
              dotColor="green"
              accentColor="green"
              items={data.top5FastMoving.map((p) => ({
                key: p.idProduk,
                name: p.namaProduk,
                metric: `${formatNumber(p.stokKeluar)} ${(p.satuan || 'pcs').toLowerCase()}/thn`,
              }))}
              footerNote={
                fastRec
                  ? { label: fastRec.headline, text: fastRec.guidance, tone: 'green' }
                  : undefined
              }
            />
            <TopProductListCard
              title="5 Barang Slow-Moving"
              dotColor="amber"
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
              dotColor="red"
              accentColor="red"
              items={data.top5NonMoving.map((p) => ({
                key: p.idProduk,
                name: p.namaProduk,
                metric: `${formatNumber(p.stokKeluar)} ${(p.satuan || 'pcs').toLowerCase()}/thn`,
              }))}
              footerNote={
                nonRec
                  ? { label: nonRec.headline, text: nonRec.guidance, tone: 'red' }
                  : undefined
              }
            />
          </div>

          <InsightPanel
            title="Ringkasan Insight Stok"
            subtitle="Deteksi risiko stockout, potensi overstock, dan perbandingan perputaran antar klaster FSN"
            items={data.insights}
            columns={3}
            onActionPreset={handleOpenPreset}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ClusterMetricCard
              label="Silhouette Coefficient"
              value={sil}
              tooltip="Rentang [-1, +1]. Nilai >= 0,5 menunjukkan struktur klaster memadai dan > 0,7 menunjukkan struktur kuat."
              badgeText={silBadge.text}
              badgeTone={silBadge.tone}
            />
            <ClusterMetricCard
              label="Davies-Bouldin Index (DBI)"
              value={dbi}
              tooltip="Rentang [0, inf). Semakin rendah (mendekati 0), semakin padat dan terpisah baik antar klaster."
              badgeText={dbiBadge.text}
              badgeTone={dbiBadge.tone}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <KMeansScatterPlot
              points={data.scatterPoints}
              onOpenDetail={() => setDetailModalOpen(true)}
            />
            <CentroidBarChart
              sentroidNormalized={data.sentroidNormalized}
              sentroidOriginal={data.sentroidOriginal}
            />
          </div>

          <StockHistoryTable
            rows={data.riwayatMutasi.data}
            total={data.riwayatMutasi.total}
            page={data.riwayatMutasi.page}
            pageSize={data.riwayatMutasi.pageSize}
            searchValue={searchInput}
            negativeOnly={negativeOnly}
            sortBy={sortBy}
            sortDir={sortDir}
            onSearchChange={setSearchInput}
            onToggleNegativeOnly={(next) => {
              setNegativeOnly(next);
              setPage(1);
            }}
            onSort={handleHistorySort}
            onPageChange={setPage}
            loading={loading}
          />

          <ClusterDetailModal
            open={detailModalOpen}
            onClose={() => setDetailModalOpen(false)}
            rows={data.detailKlaster.data}
            total={data.detailKlaster.total}
            page={data.detailKlaster.page}
            pageSize={data.detailKlaster.pageSize}
            searchValue={detailSearchInput}
            sortBy={detailSortBy}
            sortDir={detailSortDir}
            preset={detailPreset}
            actionableCounts={data.actionableCounts}
            onSearchChange={setDetailSearchInput}
            onSort={handleDetailSort}
            onPresetChange={handlePresetChange}
            onPageChange={setDetailPage}
            loading={loading}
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
        <div className="flex items-center justify-center py-24 text-slate-500 gap-2.5">
          <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
          <span className="text-sm">Memuat halaman Stok Barang...</span>
        </div>
      }
    >
      <StokBarangContent />
    </Suspense>
  );
}
