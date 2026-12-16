'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ClusterShapeIcon } from '@/components/cards/ClusterBadge';
import { GlossaryPopover } from '@/components/ui/GlossaryPopover';
import { CLUSTER_TOKENS } from '@/lib/designTokens';
import { formatNumber } from '@/lib/formatters';
import type { FsnClusterLabel } from '@/types/clustering';
import type { StockSegmentSummaryItem } from '@/types/olap';

interface StockSegmentDonutChartProps {
  totalItemAktif: number;
  items: StockSegmentSummaryItem[];
  onSelectSegment?: (klaster: FsnClusterLabel) => void;
}

const SEGMENT_ORDER: FsnClusterLabel[] = ['Fast-Moving', 'Slow-Moving', 'Non-Moving'];

export function StockSegmentDonutChart({
  totalItemAktif,
  items,
  onSelectSegment,
}: StockSegmentDonutChartProps) {
  const ordered: StockSegmentSummaryItem[] = SEGMENT_ORDER.map((label) => {
    const found = items.find((i) => i.klaster === label);
    return (
      found || {
        klaster: label,
        count: 0,
        percentage: 0,
      }
    );
  });

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
            Segmentasi Stok (FSN)
          </h2>
          <p className="text-xs leading-4 text-[#475569] mt-0.5">
            Klik segmen untuk membuka modal detail klaster
          </p>
        </div>
        <GlossaryPopover
          context="fsn"
          variant="round"
          ariaLabel="Glosarium Segmentasi Stok FSN"
        />
      </div>

      {totalItemAktif === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-[#475569] py-16">
          Belum ada hasil klasterisasi stok.
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-between gap-5">
          {/* Donut Chart */}
          <div className="relative w-[204px] h-[204px] shrink-0 mx-auto">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ordered}
                  dataKey="count"
                  nameKey="klaster"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={92}
                  paddingAngle={2}
                  startAngle={90}
                  endAngle={-270}
                  strokeWidth={0}
                  isAnimationActive={false}
                  onClick={(_entry, index) => {
                    const target = ordered[index];
                    if (onSelectSegment && target?.klaster) {
                      onSelectSegment(target.klaster);
                    }
                  }}
                >
                  {ordered.map((entry) => (
                    <Cell
                      key={entry.klaster}
                      fill={CLUSTER_TOKENS[entry.klaster].color}
                      className={onSelectSegment ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''}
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
              <span className="text-[28px] leading-[34px] font-bold text-[#0F172A] tabular-nums">
                {formatNumber(totalItemAktif)}
              </span>
              <span className="text-xs text-[#475569] mt-0.5">Item aktif</span>
            </div>
          </div>

          {/* 3 Interactive Legend Cards (Teal / Amber / Violet + Shapes) */}
          <div className="w-full space-y-2.5">
            {ordered.map((seg) => {
              const token = CLUSTER_TOKENS[seg.klaster];
              const pctRounded = Math.round(seg.percentage);
              return (
                <button
                  key={seg.klaster}
                  type="button"
                  onClick={() => onSelectSegment?.(seg.klaster)}
                  className="w-full text-left rounded-xl border px-3.5 py-2.5 transition-all hover:shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  style={{
                    backgroundColor: token.bg,
                    borderColor: token.border,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className="inline-flex items-center gap-2 font-semibold"
                      style={{ color: token.text }}
                    >
                      <ClusterShapeIcon klaster={seg.klaster} size={8} />
                      <span>{seg.klaster}</span>
                    </span>
                    <span
                      className="font-semibold tabular-nums"
                      style={{ color: token.text }}
                    >
                      {pctRounded}% · {formatNumber(seg.count)} produk
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden mt-2">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(seg.percentage, seg.count > 0 ? 3 : 0))}%`,
                        backgroundColor: token.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
