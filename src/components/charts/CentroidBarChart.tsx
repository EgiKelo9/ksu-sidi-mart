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
import type { CentroidCoordinates } from '@/types/clustering';

interface CentroidBarChartProps {
  sentroidNormalized: CentroidCoordinates[];
  sentroidOriginal: CentroidCoordinates[];
}

const FEATURES = [
  { key: 'stokBuka', label: 'StokBuka', color: '#2563EB' },
  { key: 'stokMasuk', label: 'StokMasuk', color: '#0D9488' },
  { key: 'stokKeluar', label: 'StokKeluar', color: '#D97706' },
  { key: 'stokTutup', label: 'StokTutup', color: '#7C3AED' },
  { key: 'stockoutDays', label: 'StockoutDays', color: '#475569' },
] as const;

export function CentroidBarChart({
  sentroidNormalized,
  sentroidOriginal,
}: CentroidBarChartProps) {
  const origByCluster = new Map<string, CentroidCoordinates>();
  for (const row of sentroidOriginal) {
    origByCluster.set(row.klaster, row);
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col">
      <div className="mb-3">
        <h2 className="text-[15px] font-bold text-slate-900">
          Perbandingan Nilai Sentroid per Klaster
        </h2>
        <p className="text-[12px] text-slate-500 mt-0.5">
          Rata-rata 5 fitur ternormalisasi (skala 0 – 1)
        </p>
      </div>

      {sentroidNormalized.length === 0 ? (
        <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
          Belum ada nilai sentroid klaster.
        </div>
      ) : (
        <div className="w-full h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={sentroidNormalized}
              layout="vertical"
              margin={{ top: 6, right: 16, left: 10, bottom: 8 }}
              barGap={2}
              barCategoryGap="20%"
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F1F5F9" />
              <XAxis
                type="number"
                domain={[0, 1]}
                ticks={[0, 0.25, 0.5, 0.75, 1]}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="klaster"
                width={90}
                tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#F8FAFC' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const row = payload[0].payload as CentroidCoordinates;
                  const orig = origByCluster.get(row.klaster);
                  return (
                    <div className="bg-white border border-slate-200 rounded-xl shadow-md px-3.5 py-2.5 text-xs space-y-1">
                      <p className="font-bold text-slate-900 mb-1">Sentroid {row.klaster}</p>
                      {FEATURES.map((f) => (
                        <div key={f.key} className="flex items-center justify-between gap-4">
                          <span className="flex items-center gap-1.5 text-slate-600">
                            <span
                              className="w-2 h-2 rounded-xs shrink-0"
                              style={{ backgroundColor: f.color }}
                            />
                            {f.label}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {row[f.key].toFixed(3)}
                            {orig ? (
                              <span className="text-slate-400 font-normal ml-1">
                                (asli: {orig[f.key].toLocaleString('id-ID')})
                              </span>
                            ) : null}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                }}
              />
              <Legend
                iconType="square"
                iconSize={9}
                wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
              />
              {FEATURES.map((f) => (
                <Bar
                  key={f.key}
                  dataKey={f.key}
                  name={f.label}
                  fill={f.color}
                  radius={[0, 3, 3, 0]}
                  barSize={7}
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
