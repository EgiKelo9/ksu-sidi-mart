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
  fastStockoutCount: number;
  fastStockoutAvgDays: number;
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
      title: `Konsentrasi ${top3.length} Kategori Teratas (${formatPercent(sharePct)})`,
      description: `${formatListId(top3.map((r) => r.kategori))} menyumbang ${formatPercent(
        sharePct
      )} (${formatRupiahCompact(top3Revenue)} dari ${formatRupiahCompact(
        totalYearRevenue
      )}) total penjualan tahun ${input.activeTahun}.`,
      actionLabel: 'Lihat Penjualan',
      actionHref: '/penjualan',
      actionType: 'href',
    });
  }

  // 3. Risiko stockout > 30 hari pada segmen Fast-Moving (selaras dengan Figma & Stok Barang)
  if (input.fastStockoutCount > 0) {
    items.push({
      id: 'home-fast-stockout',
      tone: 'warning',
      title: `${formatNumber(input.fastStockoutCount)} Produk Fast-Moving Stockout > 30 Hari`,
      description: `Klaster Fast-Moving mencatat rata-rata ${formatNumber(
        Math.round(input.fastStockoutAvgDays)
      )} Hari Kosong sepanjang ${input.activeTahun} sehingga berisiko kehilangan penjualan.`,
      actionLabel: 'Periksa Stok',
      actionHref: '/stok-barang?preset=fast_stockout',
      actionPreset: 'fast_stockout',
      actionType: 'preset',
    });
  } else if (input.totalClustered > 0) {
    items.push({
      id: 'home-fast-stockout',
      tone: 'positive',
      title: 'Ketersediaan Fast-Moving Terkendali',
      description: `Tidak ditemukan produk segmen Fast-Moving dengan Hari Kosong melebihi 30 hari pada tahun ${input.activeTahun}.`,
    });
  }

  // 4. Potensi overstock pada segmen Non-Moving (warna violet klaster Non-Moving)
  if (input.nonOverstockCount > 0) {
    items.push({
      id: 'home-non-overstock',
      tone: 'violet',
      title: `${formatNumber(input.nonOverstockCount)} Produk Non-Moving Mengendap`,
      description: `Tersisa ${formatNumber(
        input.nonOverstockUnits
      )} unit dengan Stok Akhir > 0 pada klaster Non-Moving yang berpotensi memicu penumpukan stok.`,
      actionLabel: 'Lihat Daftar',
      actionHref: '/stok-barang?preset=non_overstock',
      actionPreset: 'non_overstock',
      actionType: 'preset',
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
      description: `Penjualan tertinggi terjadi pada ${peak.namaBulan} (${formatRupiahCompact(
        peak.totalPenjualan
      )}, ${formatPercent(peakVsAvgPct, {
        withSign: true,
      })} di atas rata-rata) dan terendah pada ${trough.namaBulan} (${formatRupiahCompact(
        trough.totalPenjualan
      )}).`,
      actionLabel: 'Sorot di grafik tren',
      actionType: 'scrollTrend',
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
          title: `Pertumbuhan Kategori (${input.perbandinganKategori.length} Bulan)`,
          description: hasDecline
            ? `${best.kategori} mencatat kenaikan tertinggi (${formatPercent(best.pct, {
                withSign: true,
              })}), sedangkan ${worst.kategori} turun terdalam (${formatPercent(worst.pct, {
                withSign: true,
              })}) pada periode ${rangeLabel}.`
            : `${best.kategori} mencatat kenaikan tertinggi (${formatPercent(best.pct, {
                withSign: true,
              })}) sepanjang periode ${rangeLabel}.`,
          actionLabel: `Filter kategori ${best.kategori}`,
          actionType: 'filterCategory',
          actionPayload: best.kategori,
        });
      } else {
        items.push({
          id: 'sales-cat-growth',
          tone: 'warning',
          title: `Kontraksi Kategori (${input.perbandinganKategori.length} Bulan)`,
          description: `Seluruh kategori terpantau menurun pada ${rangeLabel}, dengan penurunan terdalam pada ${worst.kategori} (${formatPercent(
            worst.pct,
            { withSign: true }
          )}).`,
          actionLabel: `Filter kategori ${worst.kategori}`,
          actionType: 'filterCategory',
          actionPayload: worst.kategori,
        });
      }
    }
  }

  // 3. Audit margin laba kotor & transaksi fallback last cost
  const { marginSummary } = input;
  if (marginSummary.totalBaris > 0 && marginSummary.totalPendapatan > 0) {
    const marginPct = (marginSummary.totalLabaKotor / marginSummary.totalPendapatan) * 100;
    const hasFallback = marginSummary.fallbackZeroMarginCount > 0;
    const hasNegMargin = marginSummary.negativeMarginCount > 0;

    if (hasFallback) {
      items.push({
        id: 'sales-margin-audit',
        tone: 'warning',
        title: `${formatNumber(marginSummary.fallbackZeroMarginCount)} transaksi tanpa harga beli`,
        description: `Riwayat modal masuk (TRF+/OPN) belum tercatat sehingga keuntungan otomatis Rp0 (margin bersih periode ${formatPercent(
          marginPct
        )})${
          hasNegMargin
            ? `, dengan ${formatNumber(marginSummary.negativeMarginCount)} transaksi margin negatif`
            : ''
        }.`,
        actionLabel: 'Lihat transaksi',
        actionType: 'fallbackSales',
      });
    } else {
      items.push({
        id: 'sales-margin-audit',
        tone: hasNegMargin ? 'warning' : 'positive',
        title: hasNegMargin
          ? `${formatNumber(marginSummary.negativeMarginCount)} transaksi margin negatif`
          : 'Kelengkapan Harga Beli Terjaga',
        description: hasNegMargin
          ? `Margin bersih periode ${formatPercent(marginPct)}, namun ditemukan transaksi dengan harga jual lebih rendah dari modal.`
          : `Seluruh transaksi memiliki riwayat modal tercatat dengan margin laba kotor ${formatPercent(
              marginPct
            )}.`,
      });
    }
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
      title: `${formatNumber(input.fastStockoutCount)} produk laris kehabisan stok > 30 hari`,
      description: `Rata-rata ${formatNumber(
        Math.round(input.fastStockoutAvgDays)
      )} Hari Kosong sepanjang ${input.activeTahun} pada segmen Fast-Moving, berisiko kehilangan penjualan akibat jeda restock.`,
      actionLabel: 'Lihat daftar',
      actionPreset: 'fast_stockout',
      actionType: 'preset',
    });
  } else if (input.totalScopedItems > 0) {
    items.push({
      id: 'stock-fast-stockout',
      tone: 'positive',
      title: 'Risiko stockout Fast-Moving terkendali',
      description: `Tidak ada produk Fast-Moving pada cakupan filter tahun ${input.activeTahun} yang mencatat Hari Kosong melebihi 30 hari.`,
    });
  }

  // 2. Potensi overstock pada segmen Non-Moving
  if (input.nonOverstockCount > 0) {
    items.push({
      id: 'stock-non-overstock',
      tone: 'warning',
      title: `${formatNumber(input.nonOverstockCount)} produk tidak laku masih bertumpuk`,
      description: `Tersisa ${formatNumber(
        input.nonOverstockUnits
      )} unit Non-Moving dengan Stok Akhir > 0 yang memicu penumpukan modal. Evaluasi stop order atau bundling.`,
      actionLabel: 'Lihat daftar',
      actionPreset: 'non_overstock',
      actionType: 'preset',
    });
  }

  // 3. Perbandingan sentroid kecepatan perputaran antar klaster
  const fastCentroid = input.sentroidOriginal.find((c) => c.klaster === 'Fast-Moving');
  const slowCentroid = input.sentroidOriginal.find((c) => c.klaster === 'Slow-Moving');
  const nonCentroid = input.sentroidOriginal.find((c) => c.klaster === 'Non-Moving');
  const comparator = slowCentroid ?? nonCentroid;

  if (fastCentroid && comparator) {
    let title: string;
    let description: string;
    if (comparator.stokKeluar > 0) {
      const ratio = fastCentroid.stokKeluar / comparator.stokKeluar;
      const ratioText = new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(ratio);
      title = `Perputaran produk laris ${ratioText}× lebih cepat dari yang lambat`;
      description = `Rata-rata Stok Keluar Fast-Moving ${formatNumber(
        Math.round(fastCentroid.stokKeluar)
      )} unit/thn dibanding ${formatNumber(
        Math.round(comparator.stokKeluar)
      )} unit/thn pada ${comparator.klaster} berdasarkan sentroid asli.`;
    } else {
      title = 'Perputaran produk laris jauh melampaui segmen lain';
      description = `Rata-rata Stok Keluar Fast-Moving mencapai ${formatNumber(
        Math.round(fastCentroid.stokKeluar)
      )} unit/thn, sementara sentroid ${comparator.klaster} tercatat 0 unit/thn.`;
    }

    items.push({
      id: 'stock-centroid-gap',
      tone: 'info',
      title,
      description,
      actionLabel: 'Lihat daftar',
      actionPreset: 'all',
      actionType: 'preset',
    });
  }

  return items;
}

export function getFsnRecommendations(): FsnActionRecommendation[] {
  return [
    {
      klaster: 'Fast-Moving',
      headline: 'Aksi',
      guidance: 'Prioritaskan restock rutin, pantau jeda kirim TRF+, dan jaga stok pengaman.',
    },
    {
      klaster: 'Slow-Moving',
      headline: 'Aksi',
      guidance: 'Pesan ulang bertahap sesuai tren bulanan tanpa menaikkan batas stok maksimum.',
    },
    {
      klaster: 'Non-Moving',
      headline: 'Aksi',
      guidance: 'Evaluasi stop order, peninjauan harga, diskon, atau paket bundling stok mengendap.',
    },
  ];
}
