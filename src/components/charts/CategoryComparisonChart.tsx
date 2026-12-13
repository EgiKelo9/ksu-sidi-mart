'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatRupiah } from '@/lib/formatters';
import type { CategoryComparisonMonthPoint } from '@/types/olap';

const PALETTE = [
  '#2563EB',
  '#0D9488',
  '#D97706',
  '#7C3AED',
  '#16A34A',
  '#EC4899',
  '#0284C7',
  '#EA580C',
  '#4F46E5',
  '#059669',
  '#CA8A04',
  '#E11D48',
  '#475569',
];

interface CategoryComparisonChartProps {
  data: CategoryComparisonMonthPoint[];
  categories: string[];
}

export function CategoryComparisonChart({
  data,
  categories,
}: CategoryComparisonChartProps) {
  const chartData = data.map((point) => {
    const row: Record<string, string | number> = {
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

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col">
      <div className="mb-3">
        <h2 className="text-[15px] font-bold text-slate-900">
          Perbandingan Penjualan per Kategori
        </h2>
        <p className="text-[12px] text-slate-500 mt-0.5">
          3 bulan terakhir (Top 5 Kategori / sesuai filter)
        </p>
        <p className="text-[11px] font-medium text-slate-400 mt-1.5">Satuan: Rp juta</p>
      </div>

      {categories.length === 0 || chartData.length === 0 ? (
        <div className="h-[240px] flex items-center justify-center text-sm text-slate-400">
          Belum ada data perbandingan kategori.
        </div>
      ) : (
        <div className="w-full h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
              <XAxis
                dataKey="shortBulan"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                width={44}
              />
              <Tooltip
                cursor={{ fill: '#F8FAFC' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const first = payload[0].payload as Record<string, string | number>;
                  return (
                    <div className="bg-white border border-slate-200 rounded-xl shadow-md px-3.5 py-2.5 text-xs space-y-1">
                      <p className="font-bold text-slate-900 mb-1">{first.namaBulan}</p>
                      {payload.map((entry) => {
                        const catName = String(entry.dataKey || '');
                        const rawVal = Number(first[`__raw_${catName}`] || 0);
                        return (
                          <div key={catName} className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-slate-600">
                              <span
                                className="w-2 h-2 rounded-xs shrink-0"
                                style={{ backgroundColor: entry.color }}
                              />
                              {catName}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {formatRupiah(rawVal)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                }}
              />
              <Legend
                iconType="square"
                iconSize={9}
                wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
              />
              {categories.map((cat, idx) => (
                <Bar
                  key={cat}
                  dataKey={cat}
                  fill={PALETTE[idx % PALETTE.length]}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
