'use client';

import { Database, Loader2 } from 'lucide-react';
import { formatNumber, formatRupiah } from '@/lib/formatters';
import type { PdfPreviewResponse, PdfPreviewRow } from '@/types/etl';

interface PdfPreviewTableProps {
  preview: PdfPreviewResponse;
  committing: boolean;
  onCancel: () => void;
  onCommit: () => void;
}

function toNumberOrNull(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isNaN(val) ? null : val;
  const cleaned = val.replace(/\./g, '').replace(',', '.').trim();
  const num = Number.parseFloat(cleaned);
  return Number.isNaN(num) ? null : num;
}

export function PdfPreviewTable({
  preview,
  committing,
  onCancel,
  onCommit,
}: PdfPreviewTableProps) {
  const rows: PdfPreviewRow[] = preview.previewRows || [];
  const canCommit = Boolean(preview.success && preview.batchId && !preview.isDuplicate && !committing);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
      <div className="mb-3.5">
        <h2 className="text-[16px] font-bold text-slate-900">
          Pratinjau Data Terekstrak
        </h2>
        <p className="text-[12px] text-slate-500 mt-0.5">
          Periksa validitas hasil ekstraksi dan penanda anomali sebelum menyimpan ke Data Warehouse
        </p>

        {/* Metadata & Anomaly Summary Pills */}
        <div className="flex flex-wrap items-center gap-2 mt-3">
          {preview.sampleItemLabel && (
            <span className="inline-flex items-center px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
              {preview.sampleItemLabel}
            </span>
          )}
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 text-[#2563EB] text-xs font-medium">
            {preview.isSampled
              ? `Sampel ${formatNumber(preview.sampledPages || 0)} dari ${formatNumber(preview.totalPages || 0)} halaman`
              : `${formatNumber(preview.totalPages || 0)} halaman`}
          </span>
          {(preview.voidCount || 0) > 0 && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium">
              {formatNumber(preview.voidCount || 0)} baris void terdeteksi
            </span>
          )}
          {(preview.negativeQtyCount || 0) > 0 && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-red-50 text-[#DC2626] border border-red-200 text-xs font-medium">
              {formatNumber(preview.negativeQtyCount || 0)} baris stok negatif
            </span>
          )}
        </div>
      </div>

      {/* 7 Mandatory Columns Preview Table */}
      <div className="overflow-x-auto max-h-[420px] overflow-y-auto border-t border-b border-slate-100">
        <table className="w-full text-left border-collapse min-w-[740px]">
          <thead className="sticky top-0 bg-white z-10 shadow-2xs">
            <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <th className="py-2.5 pr-3">TANGGAL</th>
              <th className="py-2.5 px-3">REF#</th>
              <th className="py-2.5 px-3">KODE</th>
              <th className="py-2.5 px-3 text-right">MASUK</th>
              <th className="py-2.5 px-3 text-right">KELUAR</th>
              <th className="py-2.5 px-3 text-right">HARGA</th>
              <th className="py-2.5 pl-3 text-right">QTY</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[13px]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400 text-sm">
                  Belum ada baris pratinjau.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => {
                const isVoid = Boolean(row.Void);
                const masukNum = toNumberOrNull(row.MASUK);
                const keluarNum = toNumberOrNull(row.KELUAR);
                const hargaNum = toNumberOrNull(row.HARGA);
                const qtyNum = toNumberOrNull(row.QTY);
                const isNeg = !isVoid && qtyNum !== null && qtyNum < 0;

                const rowClass = isVoid
                  ? 'bg-[#FEF9C3]/85 text-amber-950/90 line-through'
                  : isNeg
                    ? 'bg-[#FEF2F2] text-slate-800'
                    : 'bg-white hover:bg-slate-50/70 text-slate-800';

                return (
                  <tr key={`${row['REF#']}-${row.TANGGAL}-${idx}`} className={rowClass}>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                      {row.TANGGAL || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs whitespace-nowrap">
                      {row['REF#'] || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                      {row.KODE || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {masukNum !== null ? formatNumber(masukNum) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {keluarNum !== null ? formatNumber(keluarNum) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {hargaNum !== null ? formatRupiah(hargaNum) : '—'}
                    </td>
                    <td
                      className={`py-2.5 pl-3 text-right font-bold whitespace-nowrap ${
                        isNeg ? 'text-[#DC2626]' : ''
                      }`}
                    >
                      {qtyNum !== null ? formatNumber(qtyNum) : '—'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Legend & Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-4">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] shrink-0" />
            Stok negatif (QTY &lt; 0)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EAB308] shrink-0" />
            Transaksi void (3 baris REF# sama, dicoret)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0" />
            Transaksi normal
          </span>
        </div>

        <div className="flex items-center gap-2.5 self-end md:self-auto">
          <button
            type="button"
            onClick={onCancel}
            disabled={committing}
            className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onCommit}
            disabled={!canCommit}
            className="h-10 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold shadow-xs transition-colors inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {committing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menjalankan ETL &amp; K-Means...</span>
              </>
            ) : (
              <>
                <Database className="w-4 h-4" />
                <span>Simpan ke Database</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
