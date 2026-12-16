import type { InsightItem } from '@/types/common';

export interface DimensionFilter {
  tahun?: number;
  bulan?: number;
  kategori?: string[];
  search?: string;
}

export interface NegativeStockItem {
  idProduk: number;
  kodeProduk: string;
  namaProduk: string;
  kategori: string;
  saldoTerkini: number;
  tanggalTerakhir: string;
}

export interface CategorySalesMetric {
  kategori: string;
  totalTransaksi: number;
  totalQtyTerjual: number;
  totalPendapatan: number;
  totalLabaKotor: number;
}

export interface TopCategoryProductRow {
  kategori: string;
  idProduk: number | null;
  namaProduk: string | null;
  satuan: string | null;
  totalQtyTerjual: number | null;
  totalPendapatan: number | null;
}

export interface StockSegmentSummaryItem {
  klaster: 'Fast-Moving' | 'Slow-Moving' | 'Non-Moving';
  count: number;
  percentage: number;
}

export interface DashboardSummaryResponse {
  success: boolean;
  hasData: boolean;
  periode: {
    bulan: number;
    namaBulan: string;
    tahun: number;
  };
  availableYears: number[];
  negativeStock: {
    totalCount: number;
    items: NegativeStockItem[];
  };
  kpi: {
    penjualanBulanIni: {
      totalTransaksi: number;
      totalPendapatan: number;
      totalLabaKotor: number;
      totalQty: number;
    };
    stokMasukBulanIni: {
      totalTransaksi: number;
      totalQty: number;
    };
    stokKeluarBulanIni: {
      totalTransaksi: number;
      totalQty: number;
    };
    produkTerlarisBulanIni: {
      namaProduk: string;
      kategori: string;
      satuan: string;
      totalQtyTerjual: number;
    } | null;
  };
  mom: {
    previousPeriodLabel: string;
    penjualanTransaksiPct: number | null;
    pendapatanPct: number | null;
    stokMasukPct: number | null;
    stokKeluarPct: number | null;
  };
  insights: InsightItem[];
  top1PerKategori: TopCategoryProductRow[];
  penjualanPerKategori: CategorySalesMetric[];
  segmentasiStok: {
    totalItemAktif: number;
    items: StockSegmentSummaryItem[];
  };
}

export interface TopProductMetric {
  idProduk: number;
  kodeProduk: string;
  namaProduk: string;
  kategori: string;
  satuan: string;
  totalQtyTerjual: number;
  totalPendapatan: number;
  totalLabaKotor: number;
}

export interface SalesTrendDataPoint {
  bulan: number;
  namaBulan: string;
  shortBulan: string;
  tahun: number;
  totalPenjualan: number;
  totalTransaksi: number;
  totalQty: number;
  totalLabaKotor: number;
}

export interface CategoryComparisonMonthPoint {
  bulan: number;
  namaBulan: string;
  shortBulan: string;
  values: Record<string, number>;
}

export interface SalesTransactionRow {
  idPenjualan: number;
  tanggal: string;
  noReferensi: string;
  kodeProduk: string;
  namaProduk: string;
  kategori: string;
  satuan: string;
  jumlahTerjual: number;
  hargaJualSatuan: number;
  hargaBeliSatuan: number;
  totalHargaJual: number;
  labaKotor: number;
  saldoAkhir: number;
  void: boolean;
}

export interface SalesMarginSummary {
  totalBaris: number;
  totalPendapatan: number;
  totalLabaKotor: number;
  marginPct: number | null;
  fallbackZeroMarginCount: number;
  negativeMarginCount: number;
}

export interface OlapSalesResponse {
  success: boolean;
  hasData: boolean;
  periode: {
    bulan: number;
    namaBulan: string;
    tahun: number;
  };
  availableYears: number[];
  categories: string[];
  comparisonCategories: string[];
  leastMode: 'sold' | 'zero';
  marginSummary: SalesMarginSummary;
  insights: InsightItem[];
  top5Terlaris: TopProductMetric[];
  top5TidakLaku: TopProductMetric[];
  top5Teruntung: TopProductMetric[];
  trenPenjualan: SalesTrendDataPoint[];
  perbandinganKategori: CategoryComparisonMonthPoint[];
  transaksi: {
    data: SalesTransactionRow[];
    total: number;
    page: number;
    pageSize: number;
  };
}
