export type SortDirection = 'asc' | 'desc';

export type SalesSortKey =
  | 'noReferensi'
  | 'tanggal'
  | 'namaProduk'
  | 'kategori'
  | 'hargaJualSatuan'
  | 'hargaBeliSatuan'
  | 'jumlahTerjual'
  | 'totalHargaJual'
  | 'labaKotor';

export type StockHistorySortKey =
  | 'noReferensi'
  | 'tanggal'
  | 'namaProduk'
  | 'kodeTransaksi'
  | 'stokSebelum'
  | 'kuantitas'
  | 'sisaStok';

export type ClusterDetailSortKey =
  | 'kodeProduk'
  | 'namaProduk'
  | 'kategori'
  | 'stokBuka'
  | 'stokMasuk'
  | 'stokKeluar'
  | 'stokTutup'
  | 'stockoutDays'
  | 'klaster';

export type UploadHistorySortKey =
  | 'namaFile'
  | 'tanggalUnggah'
  | 'cakupanKategori'
  | 'status';

export type InsightTone = 'info' | 'positive' | 'warning' | 'danger';

export type ClusterDetailPreset = 'all' | 'fast_stockout' | 'non_overstock';

export interface InsightItem {
  id: string;
  tone: InsightTone;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  actionPreset?: Exclude<ClusterDetailPreset, 'all'>;
}
