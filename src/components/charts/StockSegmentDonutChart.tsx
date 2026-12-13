'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatNumber } from '@/lib/formatters';
import type { StockSegmentSummaryItem } from '@/types/olap';

interface StockSegmentDonutChartProps {
  totalItemAktif: number;
  items: StockSegmentSummaryItem[];
}

const SEGMENT_COLORS: Record<StockSegmentSummaryItem['klaster'], string> = {
  'Fast-Moving': '#16A34A',
  'Slow-Moving': '#D97706',
  'Non-Moving': '#DC2626',
};

export function StockSegmentDonutChart({
  totalItemAktif,
  items,
}: StockSegmentDonutChartProps) {
  const ordered: StockSegmentSummaryItem[] = ['Fast-Moving', 'Slow-Moving', 'Non-Moving'].map(
    (label) => {
      const found = items.find((i) => i.klaster === label);
      return (
        found || {
          klaster: label as StockSegmentSummaryItem['klaster'],
          count: 0,
          percentage: 0,
        }
      );
    }
  );

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col h-full">
      <div className="mb-4">
        <h2 className="text-[16px] font-bold text-slate-900">
          Segmentasi Stok (K-Means)
        </h2>
        <p className="text-[12px] text-slate-500 mt-0.5">
          Total: {formatNumber(totalItemAktif)} item aktif (non-deleted)
        </p>
      </div>

      {totalItemAktif === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-slate-400 py-16">
          Belum ada hasil klasterisasi stok.
        </div>
      ) : (
        <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-6 my-auto">
          {/* Donut Chart with centered total */}
          <div className="relative w-[190px] h-[190px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ordered}
                  dataKey="count"
                  nameKey="klaster"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={84}
                  paddingAngle={2}
                  startAngle={90}
                  endAngle={-270}
                  strokeWidth={0}
                  isAnimationActive={false}
                >
                  {ordered.map((entry) => (
                    <Cell
                      key={entry.klaster}
                      fill={SEGMENT_COLORS[entry.klaster]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `${formatNumber(Number(value ?? 0))} produk`,
                    String(name ?? ''),
                  ]}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[22px] font-bold text-slate-900 leading-none">
                {formatNumber(totalItemAktif)}
              </span>
              <span className="text-[11px] text-slate-500 mt-1">Item aktif</span>
            </div>
          </div>

          {/* Legend with percentage & progress bars */}
          <div className="flex-1 w-full space-y-4">
            {ordered.map((seg) => {
              const color = SEGMENT_COLORS[seg.klaster];
              return (
                <div key={seg.klaster}>
                  <div className="flex items-center justify-between text-[13px]">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="font-semibold text-slate-800">
                        {seg.klaster}
                      </span>
                    </div>
                    <span className="font-bold text-slate-900">
                      {seg.percentage.toLocaleString('id-ID')}%
                    </span>
                  </div>
                  <p className="text-[12px] text-slate-400 pl-4.5 mt-0.5">
                    {formatNumber(seg.count)} produk
                  </p>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(seg.percentage, seg.count > 0 ? 3 : 0))}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
