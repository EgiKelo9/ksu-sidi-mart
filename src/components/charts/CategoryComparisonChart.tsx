'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getCategoryToken } from '@/lib/designTokens';
import { formatPercent, formatRupiah, formatRupiahCompact } from '@/lib/formatters';
import type { CategoryComparisonMonthPoint } from '@/types/olap';

interface CategoryComparisonChartProps {
  data: CategoryComparisonMonthPoint[];
  categories: string[];
  tahun: number;
  isCustomFilter?: boolean;
}

export function CategoryComparisonChart({
  data,
  categories,
  tahun,
  isCustomFilter = false,
}: CategoryComparisonChartProps) {
  const chartData = data.map((point) => {
    const row: Record<string, string | number> = {
      labelBulan: `${point.shortBulan} ${tahun}`,
      shortBulan: point.shortBulan,
      namaBulan: point.namaBulan,
    };
    for (const cat of categories) {
      const raw = point.values[cat] || 0;
      row[cat] = Math.round((raw / 1_000_000) * 100) / 100;
      row[`__raw_${cat}`] = raw;
    }
    return row;
  });

  const firstMonth = data[0];
  const lastMonth = data[data.length - 1];
  const rangeBadge =
    firstMonth && lastMonth
      ? firstMonth.bulan === lastMonth.bulan
        ? `${lastMonth.shortBulan} ${tahun}`
        : `${firstMonth.shortBulan}–${lastMonth.shortBulan} ${tahun}`
      : String(tahun);
  const lastLabel = lastMonth ? `${lastMonth.shortBulan} ${tahun}` : null;

  // Hitung ringkasan akhir + pertumbuhan per kategori untuk label langsung di kanan grafik
  const directLabels = categories
    .map((cat) => {
      const startVal = firstMonth?.values[cat] ?? 0;
      const endVal = lastMonth?.values[cat] ?? 0;
      const growthPct =
        data.length >= 2 && startVal > 0 ? ((endVal - startVal) / startVal) * 100 : null;
      return {
        kategori: cat,
        endVal,
        growthPct,
        color: getCategoryToken(cat).color,
      };
    })
    .sort((a, b) => b.endVal - a.endVal);

  const chartTitle = isCustomFilter
    ? `Tren ${categories.length} Kategori Terpilih (${data.length} Bulan)`
    : `Tren ${categories.length} Kategori Teratas (${data.length} Bulan)`;

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">{chartTitle}</h2>
          <p className="text-xs leading-4 text-[#475569] mt-0.5">
            Line chart multi-seri berlabel langsung
          </p>
        </div>
        <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#F1F5F9] text-[#475569] text-xs font-semibold whitespace-nowrap">
          {rangeBadge}
        </span>
      </div>

      {categories.length === 0 || chartData.length === 0 ? (
        <div className="h-[260px] flex items-center justify-center text-sm text-[#475569]">
          Belum ada data perbandingan kategori.
        </div>
      ) : (
        <div className="flex flex-col xl:flex-row items-stretch gap-3 my-auto">
          <div className="w-full min-w-0 h-[250px] xl:w-auto xl:flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 12, right: 14, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                {lastLabel && (
                  <ReferenceArea
                    x1={lastLabel}
                    x2={lastLabel}
                    fill="#EFF6FF"
                    fillOpacity={0.9}
                  />
                )}
                <XAxis
                  dataKey="labelBulan"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `${Number(v)} jt`}
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const first = payload[0].payload as Record<string, string | number>;
                    return (
                      <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-md px-3.5 py-2.5 text-xs space-y-1">
                        <p className="font-semibold text-[#0F172A] mb-1">
                          {first.namaBulan} {tahun}
                        </p>
                        {payload.map((entry) => {
                          const catName = String(entry.dataKey || '');
                          const rawVal = Number(first[`__raw_${catName}`] || 0);
                          return (
                            <div
                              key={catName}
                              className="flex items-center justify-between gap-4"
                            >
                              <span className="flex items-center gap-1.5 text-[#475569]">
                                <span
                                  className="w-2 h-2 rounded-[2px] shrink-0"
                                  style={{ backgroundColor: entry.color }}
                                />
                                {catName}
                              </span>
                              <span className="font-semibold text-[#0F172A] tabular-nums">
                                {formatRupiah(rawVal)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  }}
                />
                {categories.map((cat) => {
                  const color = getCategoryToken(cat).color;
                  return (
                    <Line
                      key={cat}
                      type="monotone"
                      dataKey={cat}
                      stroke={color}
                      strokeWidth={2.25}
                      dot={{ r: 3.5, fill: color, stroke: '#FFFFFF', strokeWidth: 1.5 }}
                      activeDot={{ r: 5.5, fill: color, stroke: '#FFFFFF', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  );
                })}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Label langsung sisi kanan per kategori */}
          <div className="xl:w-[215px] shrink-0 flex flex-col justify-center gap-2 border-t xl:border-t-0 xl:border-l border-[#F1F5F9] pt-3 xl:pt-0 xl:pl-3">
            {directLabels.map((item) => (
              <div
                key={item.kategori}
                className="flex items-center justify-between xl:justify-start gap-1.5 text-xs"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2 h-2 rounded-[2px] shrink-0"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span
                    className="font-semibold truncate"
                    style={{ color: item.color }}
                    title={item.kategori}
                  >
                    {item.kategori}
                  </span>
                </span>
                <span className="font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                  {formatRupiahCompact(item.endVal)}
                </span>
                {item.growthPct !== null && (
                  <span
                    className={`tabular-nums whitespace-nowrap font-medium ${
                      item.growthPct > 0
                        ? 'text-[#16A34A]'
                        : item.growthPct < 0
                          ? 'text-[#475569]'
                          : 'text-[#475569]'
                    }`}
                  >
                    ({formatPercent(item.growthPct, { withSign: true })})
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
