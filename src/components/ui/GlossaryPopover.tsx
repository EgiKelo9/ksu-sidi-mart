'use client';

import { useEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { GLOSSARY_ENTRIES, type GlossaryContext } from '@/lib/designTokens';

interface GlossaryPopoverProps {
  context: GlossaryContext;
  label?: string;
  variant?: 'icon' | 'button' | 'round';
  ariaLabel?: string;
}

const CONTEXT_TITLES: Record<GlossaryContext, string> = {
  fsn: 'Glosarium Segmentasi Stok (FSN)',
  sales: 'Glosarium Penjualan & OLAP',
  stock: 'Glosarium Istilah Stok & K-Means',
  upload: 'Glosarium Kode Transaksi PDF',
};

export function GlossaryPopover({
  context,
  label,
  variant = 'icon',
  ariaLabel = 'Glosarium istilah',
}: GlossaryPopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const entries = GLOSSARY_ENTRIES.filter((entry) => entry.contexts.includes(context));

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const triggerClass =
    variant === 'round'
      ? 'inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#64748B] bg-[#F1F5F9] text-[#0F172A] hover:bg-slate-200 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]'
      : variant === 'button'
        ? 'inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg border border-[#64748B] bg-white text-sm font-medium text-[#0F172A] hover:bg-slate-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]'
        : 'inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#64748B] bg-[#F1F5F9] text-[#0F172A] hover:bg-slate-200 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={ariaLabel}
        className={triggerClass}
      >
        <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        {variant === 'button' && <span>{label || 'Glosarium'}</span>}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={CONTEXT_TITLES[context]}
          className="absolute right-0 mt-2 w-[340px] sm:w-[420px] max-w-[calc(100vw-2rem)] bg-white border border-[#E2E8F0] rounded-xl shadow-lg z-40 p-4 text-left"
        >
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                {CONTEXT_TITLES[context]}
              </h3>
              <p className="text-xs text-[#475569] mt-0.5">
                Standar istilah seragam · Format tanggal DD/MM/YYYY
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup glosarium"
              className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <dl className="mt-3 space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
            {entries.map((entry) => (
              <div key={entry.term} className="text-xs leading-relaxed">
                <dt className="font-semibold text-[#0F172A]">{entry.term}</dt>
                <dd className="text-[#475569] mt-0.5">{entry.definition}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
