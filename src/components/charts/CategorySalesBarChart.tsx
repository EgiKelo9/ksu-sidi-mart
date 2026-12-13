'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatNumber, formatRupiah } from '@/lib/formatters';
import type { CategorySalesMetric } from '@/types/olap';

interface CategorySalesBarChartProps {
  data: CategorySalesMetric[];
  tahun: number;
}

export function CategorySalesBarChart({ data, tahun }: CategorySalesBarChartProps) {
  const chartData = data.map((d) => ({
    ...d,
    pendapatanJuta: Math.round((d.totalPendapatan / 1_000_000) * 10) / 10,
  }));

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col h-full">
      <div className="mb-3">
        <h2 className="text-[16px] font-bold text-slate-900">
          Penjualan per Kategori ({data.length} Kategori)
        </h2>
        <p className="text-[12px] text-slate-500 mt-0.5">
          Total nilai penjualan tahun {tahun}, diurutkan tertinggi
        </p>
        <p className="text-[11px] font-medium text-slate-400 mt-2">Satuan: Rp juta</p>
      </div>

      {chartData.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-slate-400 py-16">
          Belum ada data penjualan kategori.
        </div>
      ) : (
        <div className="w-full h-[390px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 48, left: 8, bottom: 4 }}
              barCategoryGap="24%"
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F1F5F9" />
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="kategori"
                width={130}
                tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#F8FAFC' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const row = payload[0].payload as CategorySalesMetric & {
                    pendapatanJuta: number;
                  };
                  return (
                    <div className="bg-white border border-slate-200 rounded-xl shadow-md px-3.5 py-2.5 text-xs">
                      <p className="font-bold text-slate-900 mb-1">{row.kategori}</p>
                      <p className="text-slate-600">
                        Pendapatan:{' '}
                        <span className="font-semibold text-[#2563EB]">
                          {formatRupiah(row.totalPendapatan)}
                        </span>
                      </p>
                      <p className="text-slate-600">
                        Qty Terjual:{' '}
                        <span className="font-semibold text-slate-800">
                          {formatNumber(row.totalQtyTerjual)} pcs
                        </span>
                      </p>
                      <p className="text-slate-600">
                        Transaksi:{' '}
                        <span className="font-semibold text-slate-800">
                          {formatNumber(row.totalTransaksi)}
                        </span>
                      </p>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="pendapatanJuta"
                fill="#2563EB"
                radius={[0, 6, 6, 0]}
                barSize={14}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="pendapatanJuta"
                  position="right"
                  formatter={(v: unknown) => `${Number(v ?? 0).toLocaleString('id-ID')}`}
                  style={{ fontSize: 11, fill: '#475569', fontWeight: 500 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
