import { formatNumber, formatPercent, formatRupiahCompact } from '@/lib/formatters';
import type { CentroidCoordinates, FsnActionRecommendation } from '@/types/clustering';
import type { InsightItem } from '@/types/common';
import type {
  CategoryComparisonMonthPoint,
  CategorySalesMetric,
  SalesMarginSummary,
  SalesTrendDataPoint,
} from '@/types/olap';

function formatListId(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} dan ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, dan ${items[items.length - 1]}`;
}

export interface DashboardInsightsInput {
  activePeriodLabel: string;
  previousPeriodLabel: string;
  activeTahun: number;
  totalPendapatan: number;
  totalLabaKotor: number;
  pendapatanPct: number | null;
  penjualanPerKategori: CategorySalesMetric[];
  fastNegCount: number;
  fastNegSampleNames: string[];
  nonOverstockCount: number;
  nonOverstockUnits: number;
  totalClustered: number;
}

export function buildDashboardInsights(input: DashboardInsightsInput): InsightItem[] {
  const items: InsightItem[] = [];
  const marginPct =
    input.totalPendapatan > 0 ? (input.totalLabaKotor / input.totalPendapatan) * 100 : null;

  // 1. Performa pendapatan MoM (atau ringkasan omzet bila tidak ada bulan pembanding)
  if (input.pendapatanPct !== null) {
    const isUp = input.pendapatanPct >= 0;
    const pctLabel = formatPercent(input.pendapatanPct, { withSign: true });
    items.push({
      id: 'home-mom-sales',
      tone: isUp ? 'positive' : 'warning',
      title: isUp ? `Pendapatan Tumbuh ${pctLabel} MoM` : `Pendapatan Turun ${pctLabel} MoM`,
      description: `Omzet ${input.activePeriodLabel} mencapai ${formatRupiahCompact(input.totalPendapatan)}${
        marginPct !== null ? ` dengan margin laba kotor ${formatPercent(marginPct)}` : ''
      }, ${isUp ? 'meningkat' : 'menurun'} dibanding ${input.previousPeriodLabel}.`,
    });
  } else {
    items.push({
      id: 'home-mom-sales',
      tone: 'info',
      title: `Ringkasan Omzet ${input.activePeriodLabel}`,
      description:
        input.totalPendapatan > 0
          ? `Omzet tercatat sebesar ${formatRupiahCompact(input.totalPendapatan)} dengan margin laba kotor ${
              marginPct !== null ? formatPercent(marginPct) : '0%'
            } (belum tersedia pembanding ${input.previousPeriodLabel}).`
          : `Belum terdapat transaksi penjualan valid pada ${input.activePeriodLabel}.`,
    });
  }

  // 2. Konsentrasi 3 kategori teratas tahun berjalan (Pareto)
  const totalYearRevenue = input.penjualanPerKategori.reduce(
    (acc, row) => acc + row.totalPendapatan,
    0
  );
  if (totalYearRevenue > 0 && input.penjualanPerKategori.length > 0) {
    const top3 = input.penjualanPerKategori.slice(0, 3);
    const top3Revenue = top3.reduce((acc, row) => acc + row.totalPendapatan, 0);
    const sharePct = (top3Revenue / totalYearRevenue) * 100;
    items.push({
      id: 'home-pareto-top3',
      tone: 'info',
      title: `Konsentrasi ${top3.length} Kategori Teratas`,
      description: `${formatListId(top3.map((r) => r.kategori))} menyumbang ${formatPercent(
        sharePct
      )} dari total nilai penjualan tahun ${input.activeTahun}.`,
      actionLabel: 'Lihat Penjualan',
      actionHref: '/penjualan',
    });
  }

  // 3. Risiko stok negatif pada segmen Fast-Moving
  if (input.fastNegCount > 0) {
    const samples = formatListId(input.fastNegSampleNames.slice(0, 2));
    items.push({
      id: 'home-fast-negative',
      tone: 'danger',
      title: `${formatNumber(input.fastNegCount)} Produk Fast-Moving Stok Negatif`,
      description: `${
        samples ? `Termasuk ${samples}. ` : ''
      }Prioritaskan pengecekan penerimaan TRF+ dan rekonsiliasi stok fisik.`,
      actionLabel: 'Periksa Stok',
      actionHref: '/stok-barang?negativeOnly=true&klaster=Fast-Moving',
    });
  } else if (input.totalClustered > 0) {
    items.push({
      id: 'home-fast-negative',
      tone: 'positive',
      title: 'Stok Fast-Moving Dalam Kondisi Aman',
      description:
        'Tidak ditemukan produk segmen Fast-Moving dengan saldo stok negatif pada pemantauan terkini.',
    });
  }

  // 4. Potensi overstock pada segmen Non-Moving
  if (input.nonOverstockCount > 0) {
    items.push({
      id: 'home-non-overstock',
      tone: 'warning',
      title: `${formatNumber(input.nonOverstockCount)} Produk Non-Moving Mengendap`,
      description: `Tersisa ${formatNumber(
        input.nonOverstockUnits
      )} unit dengan StokTutup > 0 yang berpotensi memicu penumpukan stok (overstock).`,
      actionLabel: 'Lihat Daftar',
      actionHref: '/stok-barang?preset=non_overstock',
    });
  }

  return items;
}

export interface SalesInsightsInput {
  activeTahun: number;
  trenPenjualan: SalesTrendDataPoint[];
  perbandinganKategori: CategoryComparisonMonthPoint[];
  comparisonCategories: string[];
  marginSummary: SalesMarginSummary;
}

export function buildSalesInsights(input: SalesInsightsInput): InsightItem[] {
  const items: InsightItem[] = [];

  // 1. Puncak & titik terendah bulanan
  const activeMonths = input.trenPenjualan.filter((m) => m.totalPenjualan > 0);
  if (activeMonths.length >= 2) {
    let peak = activeMonths[0];
    let trough = activeMonths[0];
    let sumSales = 0;

    for (const m of activeMonths) {
      sumSales += m.totalPenjualan;
      if (m.totalPenjualan > peak.totalPenjualan) peak = m;
      if (m.totalPenjualan < trough.totalPenjualan) trough = m;
    }

    const avgMonthly = sumSales / activeMonths.length;
    const peakVsAvgPct = avgMonthly > 0 ? ((peak.totalPenjualan - avgMonthly) / avgMonthly) * 100 : 0;

    items.push({
      id: 'sales-peak-trough',
      tone: 'info',
      title: `Puncak & Titik Terendah ${input.activeTahun}`,
      description: `Penjualan tertinggi terjadi pada ${peak.namaBulan} (${formatPercent(
        peakVsAvgPct,
        { withSign: true }
      )} di atas rata-rata bulanan aktif) dan terendah pada ${trough.namaBulan}.`,
    });
  }

  // 2. Dinamika pertumbuhan kategori dalam jendela 3 bulan terakhir
  if (input.perbandinganKategori.length >= 2 && input.comparisonCategories.length > 0) {
    const first = input.perbandinganKategori[0];
    const last = input.perbandinganKategori[input.perbandinganKategori.length - 1];
    const rangeLabel = `${first.shortBulan}–${last.shortBulan} ${input.activeTahun}`;

    const changes: Array<{ kategori: string; pct: number }> = [];
    for (const cat of input.comparisonCategories) {
      const startVal = first.values[cat] ?? 0;
      const endVal = last.values[cat] ?? 0;
      if (startVal > 0) {
        changes.push({
          kategori: cat,
          pct: ((endVal - startVal) / startVal) * 100,
        });
      }
    }

    if (changes.length > 0) {
      changes.sort((a, b) => b.pct - a.pct);
      const best = changes[0];
      const worst = changes[changes.length - 1];

      if (best.pct >= 0) {
        const hasDecline = worst.kategori !== best.kategori && worst.pct < 0;
        items.push({
          id: 'sales-cat-growth',
          tone: hasDecline && Math.abs(worst.pct) > best.pct ? 'warning' : 'positive',
          title: `Pertumbuhan Kategori (${input.perbandinganKategori.length} Bln)`,
          description: hasDecline
            ? `${best.kategori} mencatat kenaikan tertinggi (${formatPercent(best.pct, {
                withSign: true,
              })}), sedangkan ${worst.kategori} turun terdalam (${formatPercent(worst.pct, {
                withSign: true,
              })}) pada ${rangeLabel}.`
            : `${best.kategori} mencatat kenaikan tertinggi (${formatPercent(best.pct, {
                withSign: true,
              })}) sepanjang periode ${rangeLabel}.`,
        });
      } else {
        items.push({
          id: 'sales-cat-growth',
          tone: 'warning',
          title: `Kontraksi Kategori (${input.perbandinganKategori.length} Bln)`,
          description: `Seluruh kategori terpantau menurun pada ${rangeLabel}, dengan penurunan terdalam pada ${worst.kategori} (${formatPercent(
            worst.pct,
            { withSign: true }
          )}).`,
        });
      }
    }
  }

  // 3. Audit margin laba kotor & transaksi fallback last cost
  const { marginSummary } = input;
  if (marginSummary.totalBaris > 0 && marginSummary.totalPendapatan > 0) {
    const marginPct = (marginSummary.totalLabaKotor / marginSummary.totalPendapatan) * 100;
    const fallbackRatio = marginSummary.fallbackZeroMarginCount / marginSummary.totalBaris;
    const needsAttention = marginSummary.negativeMarginCount > 0 || fallbackRatio > 0.2;

    const notes: string[] = [];
    if (marginSummary.fallbackZeroMarginCount > 0) {
      notes.push(
        `Terdapat ${formatNumber(
          marginSummary.fallbackZeroMarginCount
        )} transaksi laba Rp0 (indikasi fallback harga jual tanpa riwayat modal TRF+)`
      );
    }
    if (marginSummary.negativeMarginCount > 0) {
      notes.push(
        `${formatNumber(marginSummary.negativeMarginCount)} transaksi mencatat margin negatif`
      );
    }

    const detailNote =
      notes.length > 0
        ? ` ${notes.join(' serta ')}.`
        : ' Seluruh transaksi memiliki riwayat modal dengan margin positif.';

    items.push({
      id: 'sales-margin-audit',
      tone: needsAttention ? 'warning' : 'positive',
      title: 'Audit Margin & Fallback Modal',
      description: `Margin laba kotor periode ini ${formatPercent(marginPct)}.${detailNote}`,
    });
  }

  return items;
}

export interface StockInsightsInput {
  activeTahun: number;
  fastStockoutCount: number;
  fastStockoutAvgDays: number;
  nonOverstockCount: number;
  nonOverstockUnits: number;
  totalScopedItems: number;
  sentroidOriginal: CentroidCoordinates[];
}

export function buildStockInsights(input: StockInsightsInput): InsightItem[] {
  const items: InsightItem[] = [];

  // 1. Risiko stockout > 30 hari pada segmen Fast-Moving
  if (input.fastStockoutCount > 0) {
    items.push({
      id: 'stock-fast-stockout',
      tone: 'danger',
      title: `${formatNumber(input.fastStockoutCount)} Fast-Moving Stockout > 30 Hari`,
      description: `Rata-rata kekosongan ${formatNumber(
        Math.round(input.fastStockoutAvgDays)
      )} hari sepanjang ${input.activeTahun}. Berisiko kehilangan penjualan akibat jeda restock.`,
      actionLabel: 'Lihat Daftar',
      actionPreset: 'fast_stockout',
    });
  } else if (input.totalScopedItems > 0) {
    items.push({
      id: 'stock-fast-stockout',
      tone: 'positive',
      title: 'Risiko Stockout Fast-Moving Terkendali',
      description: `Tidak ada item Fast-Moving pada cakupan filter tahun ${input.activeTahun} yang mengalami kekosongan melebihi 30 hari.`,
    });
  }

  // 2. Potensi overstock pada segmen Non-Moving
  if (input.nonOverstockCount > 0) {
    items.push({
      id: 'stock-non-overstock',
      tone: 'warning',
      title: `${formatNumber(input.nonOverstockCount)} Non-Moving Stok Mengendap`,
      description: `Total ${formatNumber(
        input.nonOverstockUnits
      )} unit memiliki StokTutup > 0. Pertimbangkan penghentian order atau promo bundling.`,
      actionLabel: 'Lihat Daftar',
      actionPreset: 'non_overstock',
    });
  }

  // 3. Perbandingan sentroid kecepatan perputaran antar klaster
  const fastCentroid = input.sentroidOriginal.find((c) => c.klaster === 'Fast-Moving');
  const slowCentroid = input.sentroidOriginal.find((c) => c.klaster === 'Slow-Moving');
  const nonCentroid = input.sentroidOriginal.find((c) => c.klaster === 'Non-Moving');
  const comparator = slowCentroid ?? nonCentroid;

  if (fastCentroid && comparator) {
    let description: string;
    if (comparator.stokKeluar > 0) {
      const ratio = fastCentroid.stokKeluar / comparator.stokKeluar;
      const ratioText = new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(ratio);
      description = `Rata-rata StokKeluar Fast-Moving ${ratioText}× lebih tinggi dibanding ${comparator.klaster} (${formatNumber(
        Math.round(fastCentroid.stokKeluar)
      )} vs ${formatNumber(Math.round(comparator.stokKeluar))} unit/thn berdasarkan sentroid asli).`;
    } else {
      description = `Rata-rata StokKeluar Fast-Moving mencapai ${formatNumber(
        Math.round(fastCentroid.stokKeluar)
      )} unit/thn, sementara sentroid ${comparator.klaster} tercatat 0 unit/thn.`;
    }

    items.push({
      id: 'stock-centroid-gap',
      tone: 'info',
      title: 'Gap Perputaran Antar Klaster',
      description,
    });
  }

  return items;
}

export function getFsnRecommendations(): FsnActionRecommendation[] {
  return [
    {
      klaster: 'Fast-Moving',
      headline: 'Aksi',
      guidance: 'Prioritaskan restock rutin, pantau lead time TRF+, dan jaga safety stock.',
    },
    {
      klaster: 'Slow-Moving',
      headline: 'Aksi',
      guidance: 'Pesan ulang bertahap sesuai tren bulanan tanpa menaikkan stok maksimum.',
    },
    {
      klaster: 'Non-Moving',
      headline: 'Aksi',
      guidance: 'Evaluasi stop order, peninjauan harga, diskon, atau bundling stok mengendap.',
    },
  ];
}
