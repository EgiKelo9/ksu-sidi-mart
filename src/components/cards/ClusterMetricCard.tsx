'use client';

import { Info } from 'lucide-react';

interface ClusterMetricCardProps {
  label: string;
  value: number | null;
  tooltip: string;
  badgeText: string;
  badgeTone: 'green' | 'amber' | 'slate';
}

export function ClusterMetricCard({
  label,
  value,
  tooltip,
  badgeText,
  badgeTone,
}: ClusterMetricCardProps) {
  const badgeStyle =
    badgeTone === 'green'
      ? 'bg-emerald-50 text-[#16A34A] border-emerald-200'
      : badgeTone === 'amber'
        ? 'bg-amber-50 text-[#D97706] border-amber-200'
        : 'bg-slate-100 text-slate-600 border-slate-200';

  return (
    <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <span className="text-[14px] font-bold text-slate-900">{label}:</span>
        <span className="text-[20px] font-bold text-[#2563EB] tracking-tight">
          {value !== null ? value.toFixed(4) : '-'}
        </span>
        <span
          title={tooltip}
          className="inline-flex items-center text-slate-400 hover:text-slate-600 cursor-help"
          aria-label={tooltip}
        >
          <Info className="w-4 h-4" />
        </span>
      </div>

      <span
        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${badgeStyle}`}
      >
        {badgeText}
      </span>
    </div>
  );
}
