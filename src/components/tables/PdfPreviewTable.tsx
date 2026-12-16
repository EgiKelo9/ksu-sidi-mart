'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Loader2,
} from 'lucide-react';
import { formatDate, formatNumber, formatRupiah } from '@/lib/formatters';
import type { PdfPreviewResponse, PdfPreviewRow } from '@/types/etl';

interface PdfPreviewTableProps {
  preview: PdfPreviewResponse;
  committing: boolean;
  onCancel: () => void;
  onRequestCommit: () => void;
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
  onRequestCommit,
}: PdfPreviewTableProps) {
  const items = preview.previewItems || [];
  const anomalyRows = preview.anomalyRows || [];
  const hasGroupedItems = items.length > 0;

  const [selectedItemIdx, setSelectedItemIdx] = useState(0);
  const [showAnomaliesOnly, setShowAnomaliesOnly] = useState(false);

  const safeIdx = hasGroupedItems ? Math.min(selectedItemIdx, items.length - 1) : 0;
  const activeItem = hasGroupedItems ? items[safeIdx] : null;
  const displayedRows: PdfPreviewRow[] = showAnomaliesOnly
    ? anomalyRows
    : activeItem
      ? activeItem.rows
      : preview.previewRows || [];

  const totalRows = preview.totalRows ?? displayedRows.length;
  const voidCount = preview.voidCount ?? 0;
  const negativeQtyCount = preview.negativeQtyCount ?? 0;
  const failedCount = preview.failedCount ?? 0;
  const validRows = Math.max(0, totalRows - voidCount);
  const totalItems = preview.totalItems ?? items.length;
  const hasAnyAnomaly = voidCount > 0 || negativeQtyCount > 0;

  const canCommit = Boolean(
    preview.success && preview.batchId && !preview.isDuplicate && !committing
  );

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
      <div className="p-5 space-y-4">
        <div>
          <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
            Langkah 2 : Periksa Hasil Ekstraksi
          </h2>
          <p className="text-xs leading-4 text-[#475569] mt-0.5">
            Tinjau ringkasan seluruh berkas dan pratinjau baris per produk sebelum menyimpan data
          </p>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5 text-sm">
            <span className="font-semibold text-[#0F172A] tabular-nums">
              {preview.isSampled
                ? `${formatNumber(preview.sampledPages || 0)}/${formatNumber(
                    preview.totalPages || 0
                  )} halaman sampel`
                : `${formatNumber(preview.totalPages || 0)} halaman`}{' '}
              · {formatNumber(totalRows)} baris
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-semibold tabular-nums">
              <Ban className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{formatNumber(voidCount)} void</span>
            </span>
            <span className="inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold tabular-nums">
              <AlertTriangle className="w-3 h-3 shrink-0 text-[#DC2626]" aria-hidden="true" />
              <span>{formatNumber(negativeQtyCount)} stok negatif</span>
            </span>
            <span className="inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-xs font-semibold tabular-nums">
              <CheckCircle2 className="w-3 h-3 shrink-0 text-[#16A34A]" aria-hidden="true" />
              <span>{formatNumber(failedCount)} gagal dibaca</span>
            </span>
          </div>

          {hasAnyAnomaly && (
            <button
              type="button"
              onClick={() => setShowAnomaliesOnly((v) => !v)}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xs"
            >
              {showAnomaliesOnly ? (
                <>
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kembali ke tampilan per item</span>
                </>
              ) : (
                <>
                  <span>Lihat semua anomali</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          )}
        </div>

        {/* Item Selector Bar */}
        {hasGroupedItems && !showAnomaliesOnly && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-[#64748B] bg-white text-sm text-[#475569] min-w-0 max-w-full md:max-w-[540px]">
              <span className="shrink-0">Item:</span>
              <select
                aria-label="Pilih item pratinjau"
                value={safeIdx}
                onChange={(e) => setSelectedItemIdx(Number(e.target.value))}
                className="font-semibold text-[#0F172A] bg-transparent truncate focus:outline-none cursor-pointer min-w-0 flex-1"
              >
                {items.map((item, idx) => (
                  <option key={`${item.key}-${idx}`} value={idx}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
              <span className="text-xs font-medium text-[#475569] tabular-nums mr-1">
                Item {formatNumber(safeIdx + 1)} dari {formatNumber(totalItems)}
              </span>
              <button
                type="button"
                disabled={safeIdx <= 0}
                onClick={() => setSelectedItemIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 h-10 px-3 rounded-lg border border-[#64748B] bg-white text-sm font-medium text-[#0F172A] hover:bg-slate-50 disabled:border-[#E2E8F0] disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={safeIdx >= items.length - 1}
                onClick={() => setSelectedItemIdx((i) => Math.min(items.length - 1, i + 1))}
                className="inline-flex items-center gap-1 h-10 px-3 rounded-lg border border-[#64748B] bg-white text-sm font-medium text-[#0F172A] hover:bg-slate-50 disabled:border-[#E2E8F0] disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {!hasGroupedItems && preview.sampleItemLabel && !showAnomaliesOnly && (
          <div>
            <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#F1F5F9] text-[#0F172A] text-xs font-semibold">
              {preview.sampleItemLabel}
            </span>
          </div>
        )}

        {/* Legenda */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#475569]">
            <span className="w-3 h-3 rounded-xs border border-slate-300 bg-white shrink-0" />
            <span>Transaksi normal</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#92400E]">
            <span className="w-3 h-3 rounded-xs border border-[#F59E0B] bg-[#FEF9C3] shrink-0" />
            <span>Void (3 baris REF# sama, ditandai saat simpan)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#991B1B]">
            <span className="w-3 h-3 rounded-xs border border-[#EF4444] bg-[#FEF2F2] shrink-0" />
            <span>Stok negatif (Stok Akhir &lt; 0)</span>
          </span>
        </div>
      </div>

      {/* 7 Mandatory Columns Preview Table (non-sortable per BBT-06) */}
      <div className="overflow-x-auto max-h-[420px] overflow-y-auto border-t border-b border-[#E2E8F0]">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead className="sticky top-0 bg-[#F1F5F9] z-10 border-b border-[#E2E8F0]">
            <tr className="h-11 text-xs font-semibold uppercase tracking-wide text-[#475569]">
              <th className="pl-5 pr-3">TANGGAL</th>
              <th className="px-3">REF#</th>
              <th className="px-3">KODE</th>
              <th className="px-3 text-right">MASUK</th>
              <th className="px-3 text-right">KELUAR</th>
              <th className="px-3 text-right">HARGA</th>
              <th className="pl-3 pr-5 text-right">QTY</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] text-sm">
            {displayedRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#475569] text-sm">
                  {showAnomaliesOnly
                    ? 'Tidak ada baris anomali (void / stok negatif) pada sampel berkas ini.'
                    : 'Belum ada baris pratinjau.'}
                </td>
              </tr>
            ) : (
              displayedRows.map((row, idx) => {
                const isVoid = Boolean(row.Void);
                const masukNum = toNumberOrNull(row.MASUK);
                const keluarNum = toNumberOrNull(row.KELUAR);
                const hargaNum = toNumberOrNull(row.HARGA);
                const qtyNum = toNumberOrNull(row.QTY);
                const isNeg = !isVoid && qtyNum !== null && qtyNum < 0;

                const rowClass = isVoid
                  ? 'bg-[#FEF9C3]/85 text-[#92400E]'
                  : isNeg
                    ? 'bg-[#FEF2F2] text-[#0F172A]'
                    : 'bg-white hover:bg-[#F8FAFC] text-[#0F172A]';

                return (
                  <tr
                    key={`${row['REF#']}-${row.TANGGAL}-${idx}`}
                    className={`h-12 ${rowClass}`}
                  >
                    <td
                      className={`pl-5 pr-3 whitespace-nowrap tabular-nums ${
                        isVoid ? 'line-through' : 'text-[#475569]'
                      }`}
                    >
                      {row.TANGGAL ? formatDate(row.TANGGAL) : '—'}
                    </td>
                    <td
                      className={`px-3 font-mono text-xs whitespace-nowrap ${
                        isVoid ? 'line-through' : 'text-[#475569]'
                      }`}
                    >
                      {row['REF#'] || '—'}
                    </td>
                    <td
                      className={`px-3 font-semibold whitespace-nowrap ${
                        isVoid ? 'line-through' : ''
                      }`}
                    >
                      {row.KODE || '—'}
                    </td>
                    <td
                      className={`px-3 text-right tabular-nums whitespace-nowrap ${
                        isVoid ? 'line-through' : ''
                      }`}
                    >
                      {masukNum !== null ? formatNumber(masukNum) : '—'}
                    </td>
                    <td
                      className={`px-3 text-right tabular-nums whitespace-nowrap ${
                        isVoid ? 'line-through' : ''
                      }`}
                    >
                      {keluarNum !== null ? formatNumber(keluarNum) : '—'}
                    </td>
                    <td
                      className={`px-3 text-right tabular-nums whitespace-nowrap ${
                        isVoid ? 'line-through' : ''
                      }`}
                    >
                      {hargaNum !== null ? formatRupiah(hargaNum) : '—'}
                    </td>
                    <td className="pl-3 pr-5 text-right tabular-nums whitespace-nowrap">
                      {isVoid ? (
                        <span className="inline-flex items-center justify-end gap-2">
                          <span className="line-through font-medium">
                            {qtyNum !== null ? formatNumber(qtyNum) : '—'}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 border border-[#F59E0B] text-[#92400E] text-xs font-semibold no-underline">
                            <Ban className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Void</span>
                          </span>
                        </span>
                      ) : isNeg ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#FECACA] text-[#DC2626] text-xs font-semibold">
                          <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{formatNumber(qtyNum)} · Stok negatif</span>
                        </span>
                      ) : (
                        <span className="font-semibold text-[#0F172A]">
                          {qtyNum !== null ? formatNumber(qtyNum) : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Summary & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4 bg-white">
        <p className="text-xs text-[#475569] tabular-nums">
          <span className="font-semibold text-[#0F172A]">{formatNumber(validRows)}</span> baris
          transaksi valid siap disimpan ·{' '}
          <span className="font-semibold text-[#0F172A]">{formatNumber(voidCount)}</span> baris
          void ditandai (dikecualikan saat analitik)
        </p>

        <div className="flex items-center gap-2.5 self-end md:self-auto">
          <button
            type="button"
            onClick={onCancel}
            disabled={committing}
            className="h-10 px-4 rounded-lg border border-[#64748B] bg-white text-[#0F172A] hover:bg-slate-50 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onRequestCommit}
            disabled={!canCommit}
            className="h-10 px-5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {committing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Menjalankan ETL &amp; K-Means...</span>
              </>
            ) : (
              <>
                <Database className="w-4 h-4" aria-hidden="true" />
                <span>Simpan ke Database</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
