'use client';

interface KpiStatCardProps {
  label: string;
  value: string;
  subtext: string;
  secondaryText?: string;
  deltaLabel?: string | null;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  tone?: 'default' | 'green' | 'red' | 'blue';
  compactValue?: boolean;
}

const DELTA_TONE_CLASSES: Record<'positive' | 'negative' | 'neutral', string> = {
  positive: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  negative: 'bg-red-50 text-[#DC2626] border-red-200',
  neutral: 'bg-amber-50 text-[#B45309] border-amber-200',
};

export function KpiStatCard({
  label,
  value,
  subtext,
  secondaryText,
  deltaLabel,
  deltaTone = 'neutral',
  tone = 'default',
  compactValue = false,
}: KpiStatCardProps) {
  const toneClass =
    tone === 'green'
      ? 'text-[#16A34A]'
      : tone === 'red'
        ? 'text-[#DC2626]'
        : tone === 'blue'
          ? 'text-[#2563EB]'
          : 'text-slate-900';

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between min-w-0">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </p>
        <div className="mt-2.5 flex items-center flex-wrap gap-2">
          <p
            title={value}
            className={`font-bold tracking-tight ${toneClass} ${
              compactValue
                ? 'text-[16px] leading-snug line-clamp-2'
                : 'text-[28px] leading-none'
            }`}
          >
            {value}
          </p>
          {deltaLabel && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${DELTA_TONE_CLASSES[deltaTone]}`}
            >
              {deltaLabel}
            </span>
          )}
        </div>
        {secondaryText && (
          <p
            title={secondaryText}
            className="text-xs font-medium text-slate-600 mt-1.5 truncate"
          >
            {secondaryText}
          </p>
        )}
      </div>
      <p className="text-[12px] text-slate-400 mt-3 truncate">{subtext}</p>
    </div>
  );
}
