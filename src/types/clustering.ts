import type { InsightItem } from '@/types/common';

export type FsnClusterLabel = 'Fast-Moving' | 'Slow-Moving' | 'Non-Moving';

export interface ClusterEvaluationMetrics {
  tahun: number;
  silhouetteScore: number | null;
  daviesBouldinIndex: number | null;
  wcss: number | null;
  nInit: number;
  isValid: boolean;
  fastMovingCount: number;
  slowMovingCount: number;
  nonMovingCount: number;
  totalClustered: number;
  evaluatedAt: string | null;
}

export interface CentroidCoordinates {
  klaster: FsnClusterLabel;
  stokBuka: number;
  stokMasuk: number;
  stokKeluar: number;
  stokTutup: number;
  stockoutDays: number;
}

export interface StockItemClusterRow {
  idSegmentasi: number;
  idProduk: number;
  kodeProduk: string;
  namaProduk: string;
  kategori: string;
  satuan: string;
  tahun: number;
  stokBuka: number;
  stokMasuk: number;
  stokKeluar: number;
  stokTutup: number;
  stockoutDays: number;
  klaster: FsnClusterLabel;
}

export interface ScatterClusterPoint {
  idProduk: number;
  namaProduk: string;
  kategori: string;
  stokKeluar: number;
  stokTutup: number;
  stockoutDays: number;
  klaster: FsnClusterLabel;
}

export interface StockHistoryTransactionRow {
  idMutasi: string;
  tanggal: string;
  noReferensi: string;
  kodeProduk: string;
  namaProduk: string;
  kategori: string;
  kodeTransaksi: string;
  jenisPergerakan: 'Buka' | 'Masuk' | 'Keluar' | 'Penyesuaian' | 'Rekonsiliasi';
  kuantitas: number;
  hargaSatuan: number;
  sisaStok: number;
  klaster: FsnClusterLabel | null;
  void: boolean;
}

export interface StockActionableCounts {
  allScopedItems: number;
  fastStockoutCount: number;
  nonOverstockCount: number;
  clusterCounts: {
    fastMoving: number;
    slowMoving: number;
    nonMoving: number;
  };
}

export interface FsnActionRecommendation {
  klaster: FsnClusterLabel;
  headline: string;
  guidance: string;
}

export interface ClusteringStockResponse {
  success: boolean;
  hasData: boolean;
  periode: {
    bulan: number;
    tahun: number;
  };
  availableYears: number[];
  categories: string[];
  evaluasi: ClusterEvaluationMetrics | null;
  actionableCounts: StockActionableCounts;
  fsnRecommendations: FsnActionRecommendation[];
  insights: InsightItem[];
  sentroidNormalized: CentroidCoordinates[];
  sentroidOriginal: CentroidCoordinates[];
  top5FastMoving: StockItemClusterRow[];
  top5SlowMoving: StockItemClusterRow[];
  top5NonMoving: StockItemClusterRow[];
  scatterPoints: ScatterClusterPoint[];
  detailKlaster: {
    data: StockItemClusterRow[];
    total: number;
    page: number;
    pageSize: number;
  };
  riwayatMutasi: {
    data: StockHistoryTransactionRow[];
    total: number;
    page: number;
    pageSize: number;
  };
}
