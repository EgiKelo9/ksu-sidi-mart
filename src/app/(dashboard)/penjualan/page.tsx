'use client';

import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Calendar, Check, ChevronDown, Filter, Info, Loader2, RotateCcw } from 'lucide-react';
import { InsightPanel } from '@/components/cards/InsightPanel';
import { TopProductListCard } from '@/components/cards/TopProductListCard';
import { CategoryComparisonChart } from '@/components/charts/CategoryComparisonChart';
import { SalesTrendLineChart } from '@/components/charts/SalesTrendLineChart';
import { EmptyDataState } from '@/components/layout/EmptyDataState';
import { SalesTransactionTable } from '@/components/tables/SalesTransactionTable';
import { GlossaryPopover } from '@/components/ui/GlossaryPopover';
import { getCategoryToken } from '@/lib/designTokens';
import { formatNumber, formatRupiah, MONTH_NAMES_ID } from '@/lib/formatters';
import { getNextSort } from '@/lib/sorting';
import type { InsightItem, SalesSortKey, SortDirection } from '@/types/common';
import type { OlapSalesResponse } from '@/types/olap';

function PenjualanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initKatRaw = (searchParams.get('kategori') || '').trim();
  const initCategories =
    initKatRaw && initKatRaw.toLowerCase() !== 'all'
      ? initKatRaw
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean)
      : [];
  const initTahunRaw = Number.parseInt(searchParams.get('tahun') || '', 10);
  const initBulanRaw = Number.parseInt(searchParams.get('bulan') || '', 10);

  const [data, setData] = useState<OlapSalesResponse | null>(null);
  const [tahun, setTahun] = useState<number | null>(
    !Number.isNaN(initTahunRaw) ? initTahunRaw : null
  );
  const [bulan, setBulan] = useState<number | null>(
    !Number.isNaN(initBulanRaw) && initBulanRaw >= 0 && initBulanRaw <= 12
      ? initBulanRaw
      : null
  );
  const [selectedCategories, setSelectedCategories] = useState<string[]>(initCategories);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [fallbackOnly, setFallbackOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortBy, setSortBy] = useState<SalesSortKey>('tanggal');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [leastMode, setLeastMode] = useState<'sold' | 'zero'>('sold');
  const [loadedKey, setLoadedKey] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [trendHighlighted, setTrendHighlighted] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const trendSectionRef = useRef<HTMLDivElement>(null);
  const tableSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    function handleOutside(ev: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(ev.target as Node)) {
        setCatDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const categoriesKey = selectedCategories.join(',');
  const requestKey = `${tahun ?? 'default'}|${bulan ?? 'default'}|${categoriesKey}|${debouncedSearch}|${fallbackOnly}|${page}|${pageSize}|${sortBy}|${sortDir}|${leastMode}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const params = new URLSearchParams();
        if (tahun !== null) params.set('tahun', String(tahun));
        if (bulan !== null) params.set('bulan', String(bulan));
        if (categoriesKey) params.set('kategori', categoriesKey);
        if (debouncedSearch) params.set('search', debouncedSearch);
        if (fallbackOnly) params.set('fallbackOnly', 'true');
        params.set('page', String(page));
        params.set('pageSize', String(pageSize));
        params.set('sortBy', sortBy);
        params.set('sortDir', sortDir);
        params.set('leastMode', leastMode);

        const res = await fetch(`/api/olap/sales?${params.toString()}`, {
          cache: 'no-store',
        });

        if (!active) return;
        if (res.status === 401) {
          const errJson = (await res.json().catch(() => ({}))) as { code?: string };
          router.replace(errJson.code === 'SESSION_EXPIRED' ? '/login?expired=1' : '/login');
          return;
        }

        const json = (await res.json()) as OlapSalesResponse & { error?: string };
        if (!active) return;

        if (!res.ok || !json.success) {
          setError(json.error || 'Gagal memuat analisis penjualan OLAP.');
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
    categoriesKey,
    debouncedSearch,
    fallbackOnly,
    leastMode,
    page,
    pageSize,
    requestKey,
    router,
    sortBy,
    sortDir,
    tahun,
  ]);

  function toggleCategory(cat: string) {
    setPage(1);
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  }

  function handleSort(columnKey: SalesSortKey) {
    const next = getNextSort(sortBy, sortDir, columnKey);
    setSortBy(next.sortBy);
    setSortDir(next.sortDir);
    setPage(1);
  }

  function handleResetAll() {
    setSelectedCategories([]);
    setBulan(null);
    setTahun(null);
    setSearchInput('');
    setDebouncedSearch('');
    setFallbackOnly(false);
    setPage(1);
  }

  function handleInsightAction(item: InsightItem) {
    if (item.actionType === 'scrollTrend') {
      trendSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTrendHighlighted(true);
      window.setTimeout(() => setTrendHighlighted(false), 2000);
      return;
    }
    if (item.actionType === 'filterCategory' && item.actionPayload) {
      setSelectedCategories([item.actionPayload]);
      setPage(1);
      return;
    }
    if (item.actionType === 'fallbackSales') {
      setFallbackOnly(true);
      setPage(1);
      tableSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  const activeTahun = tahun ?? data?.periode?.tahun ?? 2024;
  const activeBulan = bulan ?? data?.periode?.bulan ?? 12;
  const activePeriodeLabel =
    activeBulan === 0
      ? `Semua Bulan ${activeTahun}`
      : `${MONTH_NAMES_ID[activeBulan] || 'Desember'} ${activeTahun}`;
  const allCategories = data?.categories || [];
  const availableYears = data?.availableYears?.length ? data.availableYears : [2024];
  const categoryLabel =
    selectedCategories.length === 0
      ? `Semua Kategori (${allCategories.length || 13})`
      : selectedCategories.length === 1
        ? selectedCategories[0]
        : `${selectedCategories.length} Kategori dipilih`;
  const activeFilterSummary = `${categoryLabel} · ${activePeriodeLabel}`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <nav aria-label="Breadcrumb" className="text-xs font-medium text-[#475569]">
          <Link href="/" className="text-[#2563EB] hover:underline">
            Beranda
          </Link>
          <span className="mx-1.5 text-slate-400">&gt;</span>
          <span className="text-[#0F172A] font-semibold">Penjualan</span>
        </nav>
        <h1 className="text-[28px] leading-[36px] font-semibold text-[#0F172A] tracking-tight mt-0.5">
          Penjualan
        </h1>
        <p className="text-sm leading-5 text-[#475569] mt-0.5">
          Analisis transaksi penjualan multidimensi berbasis OLAP
        </p>
      </div>

      {/* Bar Filter Terpadu */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Multi-select Kategori */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setCatDropdownOpen((v) => !v)}
                aria-expanded={catDropdownOpen}
                className="inline-flex items-center justify-between gap-2 min-w-[215px] h-10 px-3.5 rounded-lg border border-[#64748B] bg-white text-sm text-[#0F172A] hover:bg-slate-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Filter className="w-4 h-4 text-[#475569] shrink-0" aria-hidden="true" />
                  <span className="text-[#475569]">Kategori:</span>
                  <span className="font-semibold text-[#0F172A] truncate">{categoryLabel}</span>
                </span>
                <ChevronDown className="w-4 h-4 text-[#475569] shrink-0" aria-hidden="true" />
              </button>

              {catDropdownOpen && (
                <div className="absolute left-0 mt-1.5 w-64 bg-white border border-[#E2E8F0] rounded-xl shadow-lg z-30 p-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategories([]);
                      setPage(1);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      selectedCategories.length === 0
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'text-[#475569] hover:bg-slate-50'
                    }`}
                  >
                    <span>Semua Kategori ({allCategories.length || 13})</span>
                    {selectedCategories.length === 0 && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div className="my-1 border-t border-[#E2E8F0]" />
                  <div className="max-h-60 overflow-y-auto space-y-0.5">
                    {allCategories.map((cat) => {
                      const checked = selectedCategories.includes(cat);
                      const color = getCategoryToken(cat).color;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                            checked
                              ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                              : 'text-[#0F172A] hover:bg-slate-50'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 truncate">
                            <span
                              className="w-2 h-2 rounded-[2px] shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <span className="truncate">{cat}</span>
                          </span>
                          {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Bulan */}
            <label className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#64748B] bg-white text-sm text-[#475569]">
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Bulan:</span>
              <select
                id="penjualan-bulan"
                name="penjualan-bulan"
                aria-label="Filter Bulan Penjualan"
                value={activeBulan}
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
                id="penjualan-tahun"
                name="penjualan-tahun"
                aria-label="Filter Tahun Penjualan"
                value={activeTahun}
                onChange={(e) => {
                  setTahun(Number(e.target.value));
                  setPage(1);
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
              context="sales"
              variant="icon"
              ariaLabel="Glosarium istilah penjualan & OLAP"
            />
          </div>
        </div>

        {/* Info Cakupan Filter */}
        <div className="flex items-center gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs text-[#1E40AF]">
          <Info className="w-4 h-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
          <span>
            Filter berlaku untuk: kartu Top-5, insight, grafik tren, dan tabel. Grafik tren
            menampilkan seluruh tahun, bulan terpilih disorot.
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
          <span className="text-sm">Menjalankan kueri OLAP penjualan...</span>
        </div>
      ) : data && !data.hasData ? (
        <EmptyDataState />
      ) : data ? (
        <>
          {/* 3 Kartu Top-5 Produk */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <TopProductListCard
              title="5 Barang Terlaris"
              subtitle="Volume terjual tertinggi"
              indicator="fast"
              metricBadge={{ text: 'Qty terjual', tone: 'slate' }}
              accentColor="default"
              items={data.top5Terlaris.map((p) => ({
                key: p.idProduk,
                name: p.namaProduk,
                metric: `${formatNumber(p.totalQtyTerjual)} ${(p.satuan || 'pcs').toLowerCase()}`,
              }))}
            />
            <TopProductListCard
              title="5 Barang Tidak Laku"
              subtitle={
                leastMode === 'zero'
                  ? 'Produk aktif tanpa penjualan pada periode ini'
                  : 'Penjualan min. 1 unit'
              }
              indicator="non"
              headerAction={
                <div
                  role="group"
                  aria-label="Mode filter barang tidak laku"
                  className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-0.5 text-xs font-semibold"
                >
                  <button
                    type="button"
                    onClick={() => setLeastMode('sold')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                      leastMode === 'sold'
                        ? 'bg-white text-[#0F172A] shadow-2xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Terendah
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeastMode('zero')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                      leastMode === 'zero'
                        ? 'bg-white text-[#0F172A] shadow-2xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    0 Terjual
                  </button>
                </div>
              }
              accentColor="default"
              emptyText={
                leastMode === 'zero'
                  ? 'Tidak ada produk dengan 0 penjualan pada filter ini.'
                  : 'Belum ada data untuk filter ini.'
              }
              items={data.top5TidakLaku.map((p) => ({
                key: p.idProduk,
                name: p.namaProduk,
                metric: `${formatNumber(p.totalQtyTerjual)} ${(p.satuan || 'pcs').toLowerCase()}`,
              }))}
            />
            <TopProductListCard
              title="5 Barang Laba Tertinggi"
              subtitle="Akumulasi margin periode"
              indicator="trend"
              metricBadge={{ text: 'Laba kotor', tone: 'green' }}
              accentColor="green"
              items={data.top5Teruntung.map((p) => ({
                key: p.idProduk,
                name: p.namaProduk,
                metric: formatRupiah(p.totalLabaKotor),
              }))}
            />
          </div>

          {/* Ringkasan Insight Penjualan */}
          <InsightPanel
            title="Ringkasan Insight Penjualan"
            subtitle="Sorotan tren tahunan, dinamika kategori 3 bulan terakhir, dan kelengkapan data harga beli"
            items={data.insights}
            columns={3}
            onAction={handleInsightAction}
          />

          {/* 2 Grafik Analitik OLAP */}
          <div ref={trendSectionRef} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <SalesTrendLineChart
              data={data.trenPenjualan}
              tahun={data.periode.tahun}
              selectedBulan={activeBulan}
              highlighted={trendHighlighted}
            />
            <CategoryComparisonChart
              data={data.perbandinganKategori}
              categories={data.comparisonCategories}
              tahun={data.periode.tahun}
              isCustomFilter={selectedCategories.length > 0}
            />
          </div>

          {/* Tabel Transaksi Penjualan */}
          <div ref={tableSectionRef}>
            <SalesTransactionTable
              rows={data.transaksi.data}
              total={data.transaksi.total}
              page={data.transaksi.page}
              pageSize={data.transaksi.pageSize}
              searchValue={searchInput}
              periodeLabel={activePeriodeLabel}
              activeFilterLabel={activeFilterSummary}
              tahun={activeTahun}
              fallbackOnly={fallbackOnly}
              sortBy={sortBy}
              sortDir={sortDir}
              onSearchChange={setSearchInput}
              onClearFallbackOnly={() => {
                setFallbackOnly(false);
                setPage(1);
              }}
              onResetFilters={handleResetAll}
              onViewAllMonths={() => {
                setBulan(0);
                setPage(1);
              }}
              onSort={handleSort}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              loading={loading}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function PenjualanPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24 text-[#475569] gap-2.5">
          <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
          <span className="text-sm">Memuat halaman Penjualan...</span>
        </div>
      }
    >
      <PenjualanContent />
    </Suspense>
  );
}
