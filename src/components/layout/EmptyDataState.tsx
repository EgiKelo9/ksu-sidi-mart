'use client';

import Link from 'next/link';
import { Database, Upload } from 'lucide-react';

interface EmptyDataStateProps {
  title?: string;
  description?: string;
}

export function EmptyDataState({
  title = 'Belum Ada Data Transaksi pada Data Warehouse',
  description = 'Unggah berkas PDF laporan stock control KSU SIDI Mart melalui menu Tambah Data untuk memulai analisis penjualan OLAP dan segmentasi stok K-Means.',
}: EmptyDataStateProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto my-8 shadow-xs">
      <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto mb-4">
        <Database className="w-7 h-7" />
      </div>
      <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      <p className="text-sm text-slate-500 mt-2 leading-relaxed">{description}</p>
      <Link
        href="/tambah-data"
        className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors"
      >
        <Upload className="w-4 h-4" />
        <span>Buka Menu Tambah Data</span>
      </Link>
    </div>
  );
}
