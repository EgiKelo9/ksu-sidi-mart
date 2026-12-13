'use client';

import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import type { NegativeStockItem } from '@/types/olap';

interface NegativeStockBannerProps {
  totalCount: number;
  items: NegativeStockItem[];
}

export function NegativeStockBanner({ totalCount, items }: NegativeStockBannerProps) {
  if (totalCount <= 0) return null;

  const sampleNames = items
    .slice(0, 2)
    .map((item) => item.namaProduk)
    .join(' dan ');

  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-[#DC2626] px-5 py-4 text-white shadow-xs"
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-white" />
        <div className="min-w-0">
          <p className="text-[15px] font-bold leading-snug">
            Peringatan Produk Stok Negatif
          </p>
          <p className="text-[13px] text-red-50 mt-0.5 leading-relaxed">
            {totalCount} produk saat ini memiliki sisa stok di bawah nol (QTY &lt; 0)
            {sampleNames ? `, termasuk ${sampleNames}.` : '.'}
          </p>
        </div>
      </div>
      <Link
        href="/stok-barang?negativeOnly=true"
        className="inline-flex items-center justify-center shrink-0 rounded-xl border border-white/60 bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-semibold text-white transition-colors"
      >
        Lihat Detail
      </Link>
    </div>
  );
}
