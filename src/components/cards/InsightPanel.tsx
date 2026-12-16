'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  TrendingUp,
} from 'lucide-react';
import type { ClusterDetailPreset, InsightItem, InsightTone } from '@/types/common';

interface InsightPanelProps {
  title?: string;
  subtitle?: string;
  items: InsightItem[];
  columns?: 2 | 3;
  onActionPreset?: (preset: ClusterDetailPreset) => void;
  onAction?: (item: InsightItem) => void;
}

const TONE_STYLES: Record<
  InsightTone,
  {
    card: string;
    title: string;
    icon: string;
  }
> = {
  info: {
    card: 'bg-[#EFF6FF] border-[#BFDBFE]',
    title: 'text-[#1E40AF]',
    icon: 'text-[#2563EB]',
  },
  positive: {
    card: 'bg-[#F0FDF4] border-[#BBF7D0]',
    title: 'text-[#166534]',
    icon: 'text-[#16A34A]',
  },
  warning: {
    card: 'bg-[#FFFBEB] border-[#FDE68A]',
    title: 'text-[#92400E]',
    icon: 'text-[#D97706]',
  },
  danger: {
    card: 'bg-[#FEF2F2] border-[#FECACA]',
    title: 'text-[#991B1B]',
    icon: 'text-[#DC2626]',
  },
  violet: {
    card: 'bg-[#F5F3FF] border-[#DDD6FE]',
    title: 'text-[#5B21B6]',
    icon: 'text-[#7C3AED]',
  },
};

function ToneIcon({ item, className }: { item: InsightItem; className: string }) {
  if (item.tone === 'violet') {
    return <span className="w-2.5 h-2.5 rounded-[2px] bg-[#7C3AED]" aria-hidden="true" />;
  }
  if (item.tone === 'positive') {
    if (item.id === 'sales-cat-growth') {
      return <TrendingUp className={className} aria-hidden="true" />;
    }
    return <CheckCircle2 className={className} aria-hidden="true" />;
  }
  if (item.tone === 'warning' || item.tone === 'danger') {
    return <AlertTriangle className={className} aria-hidden="true" />;
  }
  return <Info className={className} aria-hidden="true" />;
}

export function InsightPanel({
  title = 'Ringkasan Insight Utama',
  subtitle,
  items,
  columns = 2,
  onActionPreset,
  onAction,
}: InsightPanelProps) {
  if (items.length === 0) return null;

  const gridClass =
    columns === 3 ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1 md:grid-cols-2';

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-xl p-5">
      <div className="mb-4">
        <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">{title}</h2>
        {subtitle && (
          <p className="text-xs leading-4 text-[#475569] mt-0.5">{subtitle}</p>
        )}
      </div>

      <div className={`grid ${gridClass} gap-4`}>
        {items.map((item) => {
          const style = TONE_STYLES[item.tone];
          const useCustomAction = Boolean(onAction && item.actionType && item.actionType !== 'href');
          const usePresetButton = Boolean(
            !useCustomAction && item.actionPreset && onActionPreset
          );

          return (
            <div
              key={item.id}
              className={`rounded-xl border px-4 py-3.5 flex items-start gap-3 ${style.card}`}
            >
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white shrink-0 mt-0.5">
                <ToneIcon item={item} className={`w-4 h-4 ${style.icon}`} />
              </span>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                <div className="space-y-1">
                  <h3 className={`text-sm leading-5 font-semibold ${style.title}`}>
                    {item.title}
                  </h3>
                  <p className="text-sm leading-5 text-[#0F172A]">{item.description}</p>
                </div>

                {item.actionLabel && useCustomAction && onAction && (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={() => onAction(item)}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xs"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {item.actionLabel && usePresetButton && onActionPreset && item.actionPreset && (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={() => onActionPreset(item.actionPreset!)}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xs"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {item.actionLabel && !useCustomAction && !usePresetButton && item.actionHref && (
                  <div className="pt-0.5">
                    <Link
                      href={item.actionHref}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xs"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
