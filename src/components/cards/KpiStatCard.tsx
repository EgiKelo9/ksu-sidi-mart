'use client';

import { TrendingDown, TrendingUp } from 'lucide-react';

interface KpiStatCardProps {
  label: string;
  value: string;
  subtext: string;
  secondaryText?: string;
  secondaryEmphasized?: boolean;
  deltaLabel?: string | null;
  deltaTone?: 'positive' | 'negative' | 'info' | 'neutral';
  deltaDirection?: 'up' | 'down' | null;
}

const DELTA_TONE_CLASSES: Record<'positive' | 'negative' | 'info' | 'neutral', string> = {
  positive: 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]',
  negative: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  info: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
  neutral: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
};

export function KpiStatCard({
  label,
  value,
  subtext,
  secondaryText,
  secondaryEmphasized = false,
  deltaLabel,
  deltaTone = 'info',
  deltaDirection = null,
}: KpiStatCardProps) {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between min-w-0 min-h-[162px]">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
          {label}
        </p>

        <div className="mt-1.5 flex items-center flex-wrap gap-2">
          <p
            title={value}
            className="text-[28px] leading-[36px] font-bold tracking-tight text-[#0F172A] tabular-nums"
          >
            {value}
          </p>

          {deltaLabel && (
            <span
              className={`inline-flex items-center gap-1 h-[26px] px-2.5 rounded-full text-xs font-semibold border whitespace-nowrap tabular-nums ${DELTA_TONE_CLASSES[deltaTone]}`}
            >
              {deltaDirection === 'up' && (
                <TrendingUp className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              {deltaDirection === 'down' && (
                <TrendingDown className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span>{deltaLabel}</span>
            </span>
          )}
        </div>

        {secondaryText && (
          <p
            title={secondaryText}
            className={`text-sm leading-5 mt-1.5 tabular-nums truncate ${
              secondaryEmphasized
                ? 'font-medium text-[#0F172A]'
                : 'font-normal text-[#475569]'
            }`}
          >
            {secondaryText}
          </p>
        )}
      </div>

      <p className="text-xs leading-4 text-[#475569] mt-4 truncate">{subtext}</p>
    </div>
  );
}
