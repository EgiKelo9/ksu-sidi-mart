'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, Loader2 } from 'lucide-react';
import { InsightPanel } from '@/components/cards/InsightPanel';
import { TopProductListCard } from '@/components/cards/TopProductListCard';
import { CategoryComparisonChart } from '@/components/charts/CategoryComparisonChart';
import { SalesTrendLineChart } from '@/components/charts/SalesTrendLineChart';
import { EmptyDataState } from '@/components/layout/EmptyDataState';
import { SalesTransactionTable } from '@/components/tables/SalesTransactionTable';
import { formatNumber, formatRupiah, MONTH_NAMES_ID } from '@/lib/formatters';
import { getNextSort } from '@/lib/sorting';
import type { SalesSortKey, SortDirection } from '@/types/common';
import type { OlapSalesResponse } from '@/types/olap';

export default function PenjualanPage() {
  const router = useRouter();
  const [data, setData] = useState<OlapSalesResponse | null>(null);
  const [tahun, setTahun] = useState<number | null>(null);
  const [bulan, setBulan] = useState<number | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<SalesSortKey>('tanggal');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [leastMode, setLeastMode] = useState<'sold' | 'zero'>('sold');
  const [loadedKey, setLoadedKey] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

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
  const requestKey = `${tahun ?? 'default'}|${bulan ?? 'default'}|${categoriesKey}|${debouncedSearch}|${page}|${sortBy}|${sortDir}|${leastMode}`;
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
        params.set('page', String(page));
        params.set('pageSize', '10');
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
    leastMode,
    page,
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

  const activeTahun = tahun ?? data?.periode?.tahun ?? 2024;
  const activeBulan = bulan ?? data?.periode?.bulan ?? 12;
  const allCategories = data?.categories || [];
  const availableYears = data?.availableYears?.length ? data.availableYears : [2024];
  const categoryLabel =
    selectedCategories.length === 0
      ? `Semua Kategori (${allCategories.length || 13})`
      : selectedCategories.length === 1
        ? selectedCategories[0]
        : `${selectedCategories.length} Kategori dipilih`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Beranda <span className="mx-1">&gt;</span>{' '}
            <span className="text-slate-600 font-semibold">Penjualan</span>
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Penjualan
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Analisis transaksi penjualan multidimensi berbasis OLAP
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setCatDropdownOpen((v) => !v)}
              className="inline-flex items-center justify-between gap-2 min-w-[180px] h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
            >
              <span className="truncate">{categoryLabel}</span>
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {catDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-xl shadow-lg z-30 p-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategories([]);
                    setPage(1);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    selectedCategories.length === 0
                      ? 'bg-blue-50 text-[#2563EB]'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span>Semua Kategori ({allCategories.length || 13})</span>
                  {selectedCategories.length === 0 && <Check className="w-3.5 h-3.5" />}
                </button>
                <div className="my-1 border-t border-slate-100" />
                <div className="max-h-60 overflow-y-auto space-y-0.5">
                  {allCategories.map((cat) => {
                    const checked = selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                          checked
                            ? 'bg-blue-50 text-[#2563EB] font-semibold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{cat}</span>
                        {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <select
            id="penjualan-bulan"
            name="penjualan-bulan"
            aria-label="Filter Bulan Penjualan"
            value={activeBulan}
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
            id="penjualan-tahun"
            name="penjualan-tahun"
            aria-label="Filter Tahun Penjualan"
            value={activeTahun}
            onChange={(e) => {
              setTahun(Number(e.target.value));
              setPage(1);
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
          <span className="text-sm">Menjalankan kueri OLAP penjualan...</span>
        </div>
      ) : data && !data.hasData ? (
        <EmptyDataState />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <TopProductListCard
              title="5 Barang Terlaris"
              accentColor="blue"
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
                  : 'Penjualan terendah (min. 1 unit)'
              }
              headerAction={
                <div
                  role="group"
                  aria-label="Mode filter barang tidak laku"
                  className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold"
                >
                  <button
                    type="button"
                    onClick={() => setLeastMode('sold')}
                    className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                      leastMode === 'sold'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Terendah
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeastMode('zero')}
                    className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                      leastMode === 'zero'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    0 Terjual
                  </button>
                </div>
              }
              accentColor="red"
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
              title="5 Barang Teruntung"
              accentColor="green"
              items={data.top5Teruntung.map((p) => ({
                key: p.idProduk,
                name: p.namaProduk,
                metric: formatRupiah(p.totalLabaKotor),
              }))}
            />
          </div>

          <InsightPanel
            title="Ringkasan Insight Penjualan"
            subtitle="Sorotan tren bulanan, dinamika kategori 3 bulan terakhir, dan kualitas margin periode aktif"
            items={data.insights}
            columns={3}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <SalesTrendLineChart data={data.trenPenjualan} tahun={data.periode.tahun} />
            <CategoryComparisonChart
              data={data.perbandinganKategori}
              categories={data.comparisonCategories}
            />
          </div>

          <SalesTransactionTable
            rows={data.transaksi.data}
            total={data.transaksi.total}
            page={data.transaksi.page}
            pageSize={data.transaksi.pageSize}
            searchValue={searchInput}
            sortBy={sortBy}
            sortDir={sortDir}
            onSearchChange={setSearchInput}
            onSort={handleSort}
            onPageChange={setPage}
            loading={loading}
          />
        </>
      ) : null}
    </div>
  );
}
