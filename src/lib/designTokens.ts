import type { FsnClusterLabel } from '@/types/clustering';

export interface CategoryToken {
  color: string;
  text: string;
  bg: string;
  border: string;
}

export const CATEGORY_TOKENS: Record<string, CategoryToken> = {
  Pangan: {
    color: '#1D4ED8',
    text: '#1E3A8A',
    bg: '#EFF6FF',
    border: '#BFDBFE',
  },
  'Rupa-rupa': {
    color: '#0F766E',
    text: '#115E59',
    bg: '#F0FDFA',
    border: '#99F6E4',
  },
  'Air Mineral': {
    color: '#0369A1',
    text: '#0C4A6E',
    bg: '#F0F9FF',
    border: '#BAE6FD',
  },
  Rokok: {
    color: '#475569',
    text: '#1E293B',
    bg: '#F1F5F9',
    border: '#CBD5E1',
  },
  Beras: {
    color: '#A16207',
    text: '#713F12',
    bg: '#FEFCE8',
    border: '#FEF08A',
  },
  'Minyak Goreng': {
    color: '#B45309',
    text: '#78350F',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
  'Susu Bubuk': {
    color: '#0E7490',
    text: '#164E63',
    bg: '#ECFEFF',
    border: '#A5F3FC',
  },
  'Es Krim': {
    color: '#BE185D',
    text: '#831843',
    bg: '#FDF2F8',
    border: '#FBCFE8',
  },
  'Obat-obatan': {
    color: '#047857',
    text: '#064E3B',
    bg: '#ECFDF5',
    border: '#A7F3D0',
  },
  'Alat Rumah Tangga': {
    color: '#C2410C',
    text: '#7C2D12',
    bg: '#FFF7ED',
    border: '#FED7AA',
  },
  Sandang: {
    color: '#7E22CE',
    text: '#581C87',
    bg: '#FAF5FF',
    border: '#E9D5FF',
  },
  'Alat Tulis': {
    color: '#4338CA',
    text: '#312E81',
    bg: '#EEF2FF',
    border: '#C7D2FE',
  },
  'Alat Listrik': {
    color: '#4D7C0F',
    text: '#365314',
    bg: '#F7FEE7',
    border: '#D9F99D',
  },
};

export const FALLBACK_CATEGORY_TOKEN: CategoryToken = {
  color: '#475569',
  text: '#1E293B',
  bg: '#F1F5F9',
  border: '#CBD5E1',
};

export function getCategoryToken(category: string): CategoryToken {
  return CATEGORY_TOKENS[category] ?? FALLBACK_CATEGORY_TOKEN;
}

export interface ClusterToken {
  label: FsnClusterLabel;
  shortLabel: string;
  shape: 'circle' | 'triangle' | 'square';
  color: string;
  text: string;
  bg: string;
  border: string;
}

export const CLUSTER_TOKENS: Record<FsnClusterLabel, ClusterToken> = {
  'Fast-Moving': {
    label: 'Fast-Moving',
    shortLabel: 'Cepat',
    shape: 'circle',
    color: '#0D9488',
    text: '#115E59',
    bg: '#F0FDFA',
    border: '#99F6E4',
  },
  'Slow-Moving': {
    label: 'Slow-Moving',
    shortLabel: 'Sedang',
    shape: 'triangle',
    color: '#D97706',
    text: '#92400E',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
  'Non-Moving': {
    label: 'Non-Moving',
    shortLabel: 'Lambat/Diam',
    shape: 'square',
    color: '#7C3AED',
    text: '#5B21B6',
    bg: '#F5F3FF',
    border: '#DDD6FE',
  },
};

export type GlossaryContext = 'fsn' | 'sales' | 'stock' | 'upload';

export interface GlossaryEntry {
  term: string;
  definition: string;
  contexts: GlossaryContext[];
}

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    term: 'Stok Awal',
    definition: 'Jumlah persediaan barang di awal periode atau saldo sebelum satu transaksi terjadi.',
    contexts: ['fsn', 'stock', 'upload'],
  },
  {
    term: 'Stok Masuk',
    definition: 'Total penambahan persediaan dari transaksi transfer masuk (TRF+) dan penyesuaian tambah (ADJ+).',
    contexts: ['fsn', 'stock', 'upload'],
  },
  {
    term: 'Stok Keluar',
    definition: 'Total pengurangan persediaan dari penjualan (SALE), transfer keluar (TRF-), dan penyesuaian kurang (ADJ-).',
    contexts: ['fsn', 'stock', 'upload'],
  },
  {
    term: 'Stok Akhir',
    definition: 'Sisa persediaan berjalan setelah transaksi. Nilai < 0 menandakan stok negatif yang perlu rekonsiliasi.',
    contexts: ['fsn', 'stock', 'upload'],
  },
  {
    term: 'Hari Kosong',
    definition: 'Jumlah hari kalender dalam setahun ketika posisi Stok Akhir produk bernilai <= 0 (stockout).',
    contexts: ['fsn', 'stock'],
  },
  {
    term: 'Segmentasi FSN (K-Means)',
    definition:
      'Klasifikasi perputaran stok hasil klasterisasi K-Means (k=3) berbasis 5 fitur tahunan: Fast-Moving (Teal ●), Slow-Moving (Amber ▲), dan Non-Moving (Violet ■).',
    contexts: ['fsn', 'stock'],
  },
  {
    term: 'OLAP (Roll-up, Drill-down, Slice, Dice)',
    definition:
      'Analisis transaksi penjualan multidimensi lintas dimensi Waktu (Tahun/Bulan/Tanggal) dan Produk (13 Kategori/Nama Produk).',
    contexts: ['sales'],
  },
  {
    term: 'Fallback Harga Beli (Laba Rp0)',
    definition:
      'Transaksi penjualan yang belum memiliki riwayat harga modal TRF+/OPN/ADJ+ sebelumnya sehingga harga beli disamakan dengan harga jual.',
    contexts: ['sales'],
  },
  {
    term: 'Kode Transaksi PDF',
    definition:
      'OPN = Saldo Stok Awal · SALE = Penjualan keluar · TRF+ = Transfer stok masuk · TRF- = Transfer stok keluar · ADJ+/ADJ- = Penyesuaian stok.',
    contexts: ['sales', 'stock', 'upload'],
  },
  {
    term: 'Transaksi Void (3 Baris REF#)',
    definition:
      'Pola 3 baris berurutan dengan nomor REF# yang sama menandakan pembatalan transaksi; ditandai dan dikecualikan dari analitik.',
    contexts: ['upload'],
  },
];
