'use client';

import type { ReactNode } from 'react';
import { TrendingUp } from 'lucide-react';
import { ClusterShapeIcon } from '@/components/cards/ClusterBadge';
import type { FsnClusterLabel } from '@/types/clustering';

export interface RankedProductRow {
  key: string | number;
  name: string;
  metric: string;
}

type CardTone = 'default' | 'blue' | 'red' | 'green' | 'amber' | 'teal' | 'violet';

interface TopProductListCardProps {
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  metricBadge?: {
    text: string;
    tone?: 'slate' | 'green' | 'teal' | 'amber' | 'violet';
    clusterShape?: FsnClusterLabel;
  };
  items: RankedProductRow[];
  accentColor: CardTone;
  dotColor?: 'green' | 'amber' | 'red';
  indicator?: 'fast' | 'slow' | 'non' | 'trend';
  emptyText?: string;
  footerNote?: {
    label?: string;
    text: string;
    tone: 'green' | 'amber' | 'red' | 'teal' | 'violet';
  };
}

const FOOTER_TONE_CLASSES: Record<'green' | 'amber' | 'red' | 'teal' | 'violet', string> = {
  green: 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]',
  teal: 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]',
  amber: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
  red: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
  violet: 'bg-[#F5F3FF] border-[#DDD6FE] text-[#5B21B6]',
};

const BADGE_TONE_CLASSES: Record<'slate' | 'green' | 'teal' | 'amber' | 'violet', string> = {
  slate: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
  green: 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]',
  teal: 'bg-[#F0FDFA] text-[#115E59] border-[#99F6E4]',
  amber: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  violet: 'bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]',
};

const METRIC_TONE_CLASSES: Record<CardTone, string> = {
  default: 'text-[#0F172A]',
  blue: 'text-[#2563EB]',
  red: 'text-[#DC2626]',
  green: 'text-[#16A34A]',
  amber: 'text-[#92400E]',
  teal: 'text-[#115E59]',
  violet: 'text-[#5B21B6]',
};

const TITLE_TONE_BY_INDICATOR: Record<'fast' | 'slow' | 'non' | 'trend', string> = {
  fast: 'text-[#115E59]',
  slow: 'text-[#92400E]',
  non: 'text-[#5B21B6]',
  trend: 'text-[#0F172A]',
};

export function TopProductListCard({
  title,
  subtitle,
  headerAction,
  metricBadge,
  items,
  accentColor,
  dotColor,
  indicator,
  emptyText = 'Belum ada data untuk filter ini.',
  footerNote,
}: TopProductListCardProps) {
  const metricClass = METRIC_TONE_CLASSES[accentColor];

  const legacyDotClass =
    dotColor === 'green'
      ? 'bg-[#0D9488]'
      : dotColor === 'amber'
        ? 'bg-[#D97706]'
        : dotColor === 'red'
          ? 'bg-[#7C3AED]'
          : '';

  const titleToneClass = indicator ? TITLE_TONE_BY_INDICATOR[indicator] : 'text-[#0F172A]';

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between min-w-0">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {indicator === 'fast' && <ClusterShapeIcon klaster="Fast-Moving" size={9} />}
              {indicator === 'slow' && <ClusterShapeIcon klaster="Slow-Moving" size={9} />}
              {indicator === 'non' && <ClusterShapeIcon klaster="Non-Moving" size={9} />}
              {indicator === 'trend' && (
                <TrendingUp className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
              )}
              {!indicator && dotColor && (
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${legacyDotClass}`} />
              )}
              <h3 className={`text-base font-semibold leading-6 truncate ${titleToneClass}`}>
                {title}
              </h3>
            </div>
            {subtitle && (
              <p className="text-xs leading-4 text-[#475569] mt-0.5">{subtitle}</p>
            )}
          </div>

          {headerAction ? (
            <div className="shrink-0">{headerAction}</div>
          ) : metricBadge ? (
            <span
              className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-xs font-semibold border whitespace-nowrap tabular-nums shrink-0 ${
                BADGE_TONE_CLASSES[metricBadge.tone ?? 'slate']
              }`}
            >
              {metricBadge.clusterShape && (
                <ClusterShapeIcon klaster={metricBadge.clusterShape} size={7} />
              )}
              <span>{metricBadge.text}</span>
            </span>
          ) : null}
        </div>

        {items.length === 0 ? (
          <p className="text-xs text-[#475569] py-6 text-center">{emptyText}</p>
        ) : (
          <ol className="divide-y divide-[#F1F5F9]">
            {items.map((item, idx) => (
              <li
                key={item.key}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0 text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 h-5 rounded-md bg-[#F1F5F9] text-xs font-semibold text-[#475569] inline-flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span
                    title={item.name}
                    className="font-medium text-[#0F172A] truncate"
                  >
                    {item.name}
                  </span>
                </div>
                <span
                  className={`font-semibold whitespace-nowrap shrink-0 tabular-nums ${metricClass}`}
                >
                  {item.metric}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>

      {footerNote && (
        <div
          className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${FOOTER_TONE_CLASSES[footerNote.tone]}`}
        >
          {footerNote.label && <span className="font-semibold">{footerNote.label}: </span>}
          <span>{footerNote.text}</span>
        </div>
      )}
    </div>
  );
}
