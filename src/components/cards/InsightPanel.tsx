'use client';

import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Info,
  Lightbulb,
  TrendingUp,
} from 'lucide-react';
import type { ClusterDetailPreset, InsightItem, InsightTone } from '@/types/common';

interface InsightPanelProps {
  title?: string;
  subtitle?: string;
  items: InsightItem[];
  columns?: 2 | 3;
  onActionPreset?: (preset: Exclude<ClusterDetailPreset, 'all'>) => void;
}

const TONE_STYLES: Record<
  InsightTone,
  {
    card: string;
    title: string;
    desc: string;
    icon: string;
    action: string;
  }
> = {
  info: {
    card: 'bg-blue-50/70 border-blue-200',
    title: 'text-blue-900',
    desc: 'text-blue-900/80',
    icon: 'text-[#2563EB]',
    action: 'text-[#2563EB] hover:text-[#1D4ED8]',
  },
  positive: {
    card: 'bg-emerald-50/70 border-emerald-200',
    title: 'text-emerald-900',
    desc: 'text-emerald-900/80',
    icon: 'text-[#16A34A]',
    action: 'text-[#16A34A] hover:text-emerald-800',
  },
  warning: {
    card: 'bg-amber-50/70 border-amber-200',
    title: 'text-amber-900',
    desc: 'text-amber-900/80',
    icon: 'text-[#D97706]',
    action: 'text-[#B45309] hover:text-amber-900',
  },
  danger: {
    card: 'bg-red-50/70 border-red-200',
    title: 'text-red-900',
    desc: 'text-red-900/80',
    icon: 'text-[#DC2626]',
    action: 'text-[#DC2626] hover:text-red-800',
  },
};

function ToneIcon({ tone, className }: { tone: InsightTone; className: string }) {
  switch (tone) {
    case 'positive':
      return <TrendingUp className={className} aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className={className} aria-hidden="true" />;
    case 'danger':
      return <AlertCircle className={className} aria-hidden="true" />;
    case 'info':
    default:
      return <Info className={className} aria-hidden="true" />;
  }
}

export function InsightPanel({
  title = 'Ringkasan Insight Utama',
  subtitle,
  items,
  columns = 2,
  onActionPreset,
}: InsightPanelProps) {
  if (items.length === 0) return null;

  const gridClass =
    columns === 3
      ? 'grid-cols-1 md:grid-cols-3'
      : 'grid-cols-1 md:grid-cols-2';

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
      <div className="flex items-start gap-3 mb-4">
        <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-blue-50 text-[#2563EB] shrink-0">
          <Lightbulb className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-slate-900 leading-snug">{title}</h2>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      <div className={`grid ${gridClass} gap-3`}>
        {items.map((item) => {
          const style = TONE_STYLES[item.tone];
          return (
            <div
              key={item.id}
              className={`rounded-xl border px-4 py-3.5 flex flex-col justify-between gap-2 ${style.card}`}
            >
              <div className="space-y-1">
                <div className="flex items-start gap-2">
                  <ToneIcon tone={item.tone} className={`w-4 h-4 shrink-0 mt-0.5 ${style.icon}`} />
                  <h3 className={`text-[13px] font-bold leading-snug ${style.title}`}>
                    {item.title}
                  </h3>
                </div>
                <p className={`text-xs leading-relaxed pl-6 ${style.desc}`}>
                  {item.description}
                </p>
              </div>

              {item.actionLabel && item.actionHref && (
                <div className="pl-6 pt-0.5">
                  <Link
                    href={item.actionHref}
                    className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors ${style.action}`}
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}

              {item.actionLabel && !item.actionHref && item.actionPreset && onActionPreset && (
                <div className="pl-6 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onActionPreset(item.actionPreset!)}
                    className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer transition-colors ${style.action}`}
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
