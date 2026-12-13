'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatNumber, formatRupiah } from '@/lib/formatters';
import type { SalesTrendDataPoint } from '@/types/olap';

interface SalesTrendLineChartProps {
  data: SalesTrendDataPoint[];
  tahun: number;
}

export function SalesTrendLineChart({ data, tahun }: SalesTrendLineChartProps) {
  const chartData = data.map((d) => ({
    ...d,
    penjualanJuta: Math.round((d.totalPenjualan / 1_000_000) * 10) / 10,
  }));

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col">
      <div className="mb-3">
        <h2 className="text-[15px] font-bold text-slate-900">
          Tren Penjualan per Bulan ({tahun})
        </h2>
        <p className="text-[12px] text-slate-500 mt-0.5">
          Operasi OLAP Roll-up (Jan – Des {tahun})
        </p>
        <p className="text-[11px] font-medium text-slate-400 mt-1.5">Satuan: Rp juta</p>
      </div>

      <div className="w-full h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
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
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const row = payload[0].payload as SalesTrendDataPoint;
                return (
                  <div className="bg-white border border-slate-200 rounded-xl shadow-md px-3.5 py-2.5 text-xs">
                    <p className="font-bold text-slate-900 mb-1">
                      {row.namaBulan} {row.tahun}
                    </p>
                    <p className="text-slate-600">
                      Penjualan:{' '}
                      <span className="font-semibold text-[#2563EB]">
                        {formatRupiah(row.totalPenjualan)}
                      </span>
                    </p>
                    <p className="text-slate-600">
                      Laba Kotor:{' '}
                      <span className="font-semibold text-[#16A34A]">
                        {formatRupiah(row.totalLabaKotor)}
                      </span>
                    </p>
                    <p className="text-slate-600">
                      Qty Terjual:{' '}
                      <span className="font-semibold text-slate-800">
                        {formatNumber(row.totalQty)} pcs
                      </span>
                    </p>
                  </div>
                );
              }}
            />
            <Line
              type="monotone"
              dataKey="penjualanJuta"
              stroke="#2563EB"
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#2563EB', strokeWidth: 2 }}
              activeDot={{ r: 5.5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
