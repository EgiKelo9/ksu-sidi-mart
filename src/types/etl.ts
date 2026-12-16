export interface PdfPreviewRow {
  NO_URUT?: number | null;
  TANGGAL: string;
  'REF#': string;
  KODE: string;
  MASUK: string | number | null;
  KELUAR: string | number | null;
  HARGA: string | number | null;
  QTY: string | number | null;
  KODE_ITEM?: string | null;
  NAMA_PRODUK?: string | null;
  KATEGORI?: string | null;
  SATUAN?: string | null;
  STATUS_DIHAPUS?: boolean;
  Void?: boolean;
}

export interface PreviewItemGroup {
  key: string;
  label: string;
  kode_item: string;
  nama_produk: string;
  kategori: string;
  satuan: string;
  row_count: number;
  void_count: number;
  negative_qty_count: number;
  rows: PdfPreviewRow[];
}

export interface PreviewFileSummary {
  file_name: string;
  file_hash: string;
  size_bytes: number;
  total_pages: number;
  sampled_pages: number;
  rows_previewed: number;
  void_count: number;
  negative_qty_count: number;
  is_duplicate: boolean;
  duplicate_existing_name?: string | null;
  duplicate_uploaded_at?: string | null;
}

export interface PdfPreviewResponse {
  success: boolean;
  batchId?: string;
  fileHash?: string;
  isDuplicate?: boolean;
  duplicateFiles?: string[];
  files?: PreviewFileSummary[];
  totalPages?: number;
  sampledPages?: number;
  isSampled?: boolean;
  totalRows?: number;
  totalItems?: number;
  failedCount?: number;
  voidCount?: number;
  negativeQtyCount?: number;
  sampleItemLabel?: string;
  missingColumns?: string[];
  error?: string;
  previewRows?: PdfPreviewRow[];
  previewItems?: PreviewItemGroup[];
  anomalyRows?: PdfPreviewRow[];
}

export interface UploadCommitResponse {
  success: boolean;
  isDuplicate?: boolean;
  rowsExtracted?: number;
  saleRowsLoaded?: number;
  stockRowsLoaded?: number;
  yearsAffected?: number[];
  elapsedSeconds?: number;
  clusteringResults?: Array<{
    clustering_status: 'completed' | 'insufficient_data';
    year: number;
    total_items_clustered: number;
    message?: string;
    evaluation?: {
      silhouette_score: number | null;
      davies_bouldin_index: number | null;
      is_valid: boolean;
      cluster_counts: Record<string, number>;
    };
  }>;
  message?: string;
  error?: string;
}

export interface UploadHistoryRecord {
  idLog: number;
  namaFile: string;
  fileHash: string;
  ukuranBytes: number;
  jumlahBaris: number;
  cakupanKategori: string;
  tanggalUnggah: string;
  status: string;
  pesan?: string | null;
}

export interface UploadHistoryResponse {
  success: boolean;
  data: UploadHistoryRecord[];
  total: number;
  page: number;
  pageSize: number;
}
