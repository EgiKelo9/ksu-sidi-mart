'use client';

import { useEffect, useRef } from 'react';
import { Database, Loader2, X } from 'lucide-react';
import { formatNumber } from '@/lib/formatters';

interface ConfirmCommitModalProps {
  open: boolean;
  validRowCount: number;
  voidCount: number;
  isSampled?: boolean;
  committing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ConfirmCommitModal({
  open,
  validRowCount,
  voidCount,
  isSampled = false,
  committing,
  onCancel,
  onConfirm,
}: ConfirmCommitModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    window.setTimeout(() => {
      confirmBtnRef.current?.focus();
    }, 0);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !committing) {
        e.preventDefault();
        onCancel();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const items = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        );
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      prevFocused?.focus?.();
    };
  }, [open, committing, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-commit-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !committing) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-[460px] bg-white border border-[#E2E8F0] rounded-xl p-6 shadow-[0_12px_24px_-4px_rgba(15,23,42,0.16),0_4px_8px_-2px_rgba(15,23,42,0.08)] space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" aria-hidden="true" />
            </span>
            <h3
              id="confirm-commit-title"
              className="text-lg leading-7 font-semibold text-[#0F172A]"
            >
              Konfirmasi Simpan Data
            </h3>
          </div>

          <button
            type="button"
            disabled={committing}
            onClick={onCancel}
            aria-label="Tutup dialog konfirmasi"
            className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#475569] disabled:opacity-50 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Esc</span>
          </button>
        </div>

        <p className="text-sm leading-6 text-[#0F172A]">
          {isSampled
            ? 'Seluruh berkas PDF dalam batch akan diekstrak penuh dan dimuat ke Data Warehouse untuk memperbarui laporan OLAP dan segmentasi stok K-Means.'
            : `Sebanyak ${formatNumber(
                validRowCount
              )} baris transaksi valid akan disimpan untuk memperbarui laporan OLAP dan segmentasi stok K-Means.`}{' '}
          {voidCount > 0
            ? `Sebanyak ${formatNumber(
                voidCount
              )} baris void terdeteksi pada sampel akan diabaikan secara otomatis.`
            : 'Seluruh transaksi void yang terdeteksi akan diabaikan secara otomatis.'}
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={committing}
            className="h-10 px-4 rounded-lg border border-[#64748B] bg-white hover:bg-slate-50 text-sm font-semibold text-[#0F172A] disabled:opacity-50 cursor-pointer transition-colors"
          >
            Batal
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={onConfirm}
            disabled={committing}
            className="h-10 px-5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer transition-colors"
          >
            {committing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Menyimpan &amp; K-Means...</span>
              </>
            ) : (
              <span>Simpan Data</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
