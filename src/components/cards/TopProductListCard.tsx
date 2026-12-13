'use client';

import type { ReactNode } from 'react';

export interface RankedProductRow {
  key: string | number;
  name: string;
  metric: string;
}

interface TopProductListCardProps {
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  items: RankedProductRow[];
  accentColor: 'blue' | 'red' | 'green' | 'amber';
  dotColor?: 'green' | 'amber' | 'red';
  emptyText?: string;
  footerNote?: {
    label?: string;
    text: string;
    tone: 'green' | 'amber' | 'red';
  };
}

const FOOTER_TONE_CLASSES: Record<'green' | 'amber' | 'red', string> = {
  green: 'bg-emerald-50/80 border-emerald-200/80 text-emerald-900',
  amber: 'bg-amber-50/80 border-amber-200/80 text-amber-900',
  red: 'bg-red-50/80 border-red-200/80 text-red-900',
};

export function TopProductListCard({
  title,
  subtitle,
  headerAction,
  items,
  accentColor,
  dotColor,
  emptyText = 'Belum ada data untuk filter ini.',
  footerNote,
}: TopProductListCardProps) {
  const metricClass =
    accentColor === 'blue'
      ? 'text-[#2563EB]'
      : accentColor === 'red'
        ? 'text-[#DC2626]'
        : accentColor === 'green'
          ? 'text-[#16A34A]'
          : 'text-[#D97706]';

  const dotClass =
    dotColor === 'green'
      ? 'bg-[#16A34A]'
      : dotColor === 'amber'
        ? 'bg-[#D97706]'
        : dotColor === 'red'
          ? 'bg-[#DC2626]'
          : '';

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {dotColor && <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotClass}`} />}
              <h3 className="text-[15px] font-bold text-slate-900 truncate">{title}</h3>
            </div>
            {subtitle && (
              <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>

        {items.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">{emptyText}</p>
        ) : (
          <ol className="divide-y divide-slate-100">
            {items.map((item, idx) => (
              <li
                key={item.key}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0 text-[13px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-4 text-xs font-medium text-slate-400 shrink-0">
                    {idx + 1}
                  </span>
                  <span
                    title={item.name}
                    className="font-medium text-slate-800 truncate"
                  >
                    {item.name}
                  </span>
                </div>
                <span className={`font-semibold whitespace-nowrap shrink-0 ${metricClass}`}>
                  {item.metric}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>

      {footerNote && (
        <div
          className={`mt-4 rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed ${FOOTER_TONE_CLASSES[footerNote.tone]}`}
        >
          {footerNote.label && <span className="font-bold">{footerNote.label}: </span>}
          <span>{footerNote.text}</span>
        </div>
      )}
    </div>
  );
}
