'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { NegativeStockItem } from '@/types/olap';

const DISMISS_STORAGE_KEY = 'ksu_dismiss_neg_stock_banner';

interface NegativeStockBannerProps {
  totalCount: number;
  items: NegativeStockItem[];
}

export function NegativeStockBanner({ totalCount, items }: NegativeStockBannerProps) {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (totalCount <= 0 || dismissed) return null;

  const sampleNames = items
    .slice(0, 2)
    .map((item) => item.namaProduk)
    .join(' dan ');

  function handleDismiss() {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Abaikan bila sessionStorage dibatasi
    }
  }

  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-5 py-4 text-[#991B1B]"
    >
      <div className="flex items-start gap-3 min-w-0">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#DC2626]" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-5 text-[#991B1B]">
            Peringatan Produk Stok Negatif
          </p>
          <p className="text-sm leading-5 text-[#991B1B] mt-0.5">
            {totalCount} produk saat ini memiliki Stok Akhir di bawah nol (&lt; 0)
            {sampleNames ? `, termasuk ${sampleNames}.` : '.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <Link
          href="/stok-barang?negativeOnly=true"
          className="inline-flex items-center justify-center h-10 px-4 rounded-lg border border-[#FECACA] bg-white hover:bg-red-50 text-sm font-semibold text-[#991B1B] transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
        >
          Lihat Detail
        </Link>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup untuk sesi ini"
          title="Tutup untuk sesi ini"
          className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#991B1B] hover:bg-red-100/80 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
        >
          <X className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
