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
import {
  formatNumber,
  formatPercent,
  formatRupiahCompact,
  MONTH_NAMES_ID,
  MONTH_SHORT_ID,
} from '@/lib/formatters';
import type { SalesTrendDataPoint } from '@/types/olap';

interface SalesTrendLineChartProps {
  data: SalesTrendDataPoint[];
  tahun: number;
  selectedBulan?: number;
  highlighted?: boolean;
}

interface ChartPoint extends SalesTrendDataPoint {
  penjualanJuta: number;
}

export function SalesTrendLineChart({
  data,
  tahun,
  selectedBulan = 0,
  highlighted = false,
}: SalesTrendLineChartProps) {
  const chartData: ChartPoint[] = data.map((d) => ({
    ...d,
    penjualanJuta: Math.round((d.totalPenjualan / 1_000_000) * 10) / 10,
  }));

  const activePoints = chartData.filter((d) => d.totalPenjualan > 0);
  const peak =
    activePoints.length > 0
      ? activePoints.reduce((best, cur) =>
          cur.totalPenjualan > best.totalPenjualan ? cur : best
        )
      : null;
  const trough =
    activePoints.length >= 2
      ? activePoints.reduce((low, cur) =>
          cur.totalPenjualan < low.totalPenjualan ? cur : low
        )
      : null;

  const selectedShort = selectedBulan > 0 ? MONTH_SHORT_ID[selectedBulan] : null;
  const selectedLabel =
    selectedBulan > 0 ? `${MONTH_NAMES_ID[selectedBulan]} disorot` : 'Semua bulan aktif';

  return (
    <div
      className={`bg-white border rounded-xl p-5 flex flex-col transition-shadow ${
        highlighted
          ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20'
          : 'border-[#E2E8F0]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
            Tren Penjualan per Bulan ({tahun})
          </h2>
          <p className="text-xs leading-4 text-[#475569] mt-0.5">
            Satuan: Rp juta · Periode {tahun} dengan penanda puncak &amp; terendah
          </p>
        </div>
        <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-xs font-semibold whitespace-nowrap">
          {selectedLabel}
        </span>
      </div>

      {/* Penanda Puncak & Terendah */}
      {(peak || trough) && (
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {peak && (
            <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-xs font-semibold tabular-nums">
              <span className="w-2 h-2 rounded-full bg-[#2563EB]" aria-hidden="true" />
              Puncak · {peak.shortBulan}: {formatRupiahCompact(peak.totalPenjualan)}
            </span>
          )}
          {trough && trough.bulan !== peak?.bulan && (
            <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-semibold tabular-nums">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" aria-hidden="true" />
              Terendah · {trough.shortBulan}: {formatRupiahCompact(trough.totalPenjualan)}
            </span>
          )}
        </div>
      )}

      <div className="w-full h-[230px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            {selectedShort && (
              <ReferenceArea
                x1={selectedShort}
                x2={selectedShort}
                fill="#EFF6FF"
                fillOpacity={0.9}
              />
            )}
            <XAxis
              dataKey="shortBulan"
              tick={{ fontSize: 12, fill: '#475569' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => `${Number(v)} jt`}
              tick={{ fontSize: 12, fill: '#475569' }}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const row = payload[0].payload as ChartPoint;
                const marginPct =
                  row.totalPenjualan > 0
                    ? (row.totalLabaKotor / row.totalPenjualan) * 100
                    : null;
                return (
                  <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-md px-3.5 py-2.5 text-xs space-y-1">
                    <p className="font-semibold text-[#0F172A]">
                      {row.namaBulan} {row.tahun}
                    </p>
                    <p className="font-semibold text-[#2563EB] tabular-nums">
                      Omzet: {formatRupiahCompact(row.totalPenjualan)}
                    </p>
                    <p className="text-[#475569] tabular-nums">
                      {formatNumber(row.totalTransaksi)} transaksi
                      {marginPct !== null ? ` · Margin ${formatPercent(marginPct)}` : ''}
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
              dot={(dotProps) => {
                const { cx, cy, payload } = dotProps as {
                  cx?: number;
                  cy?: number;
                  payload?: ChartPoint;
                };
                if (cx === undefined || cy === undefined || !payload) {
                  return <g key="empty" />;
                }
                const isSelected = selectedBulan > 0 && payload.bulan === selectedBulan;
                const isTrough = trough && payload.bulan === trough.bulan && payload.bulan !== peak?.bulan;
                const isPeak = peak && payload.bulan === peak.bulan;

                if (isSelected) {
                  return (
                    <circle
                      key={`dot-${payload.bulan}`}
                      cx={cx}
                      cy={cy}
                      r={6}
                      fill="#FFFFFF"
                      stroke="#2563EB"
                      strokeWidth={3}
                    />
                  );
                }
                if (isTrough) {
                  return (
                    <circle
                      key={`dot-${payload.bulan}`}
                      cx={cx}
                      cy={cy}
                      r={5}
                      fill="#FFFFFF"
                      stroke="#D97706"
                      strokeWidth={2.5}
                    />
                  );
                }
                if (isPeak) {
                  return (
                    <circle
                      key={`dot-${payload.bulan}`}
                      cx={cx}
                      cy={cy}
                      r={5}
                      fill="#2563EB"
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                  );
                }
                return (
                  <circle
                    key={`dot-${payload.bulan}`}
                    cx={cx}
                    cy={cy}
                    r={3}
                    fill="#FFFFFF"
                    stroke="#2563EB"
                    strokeWidth={2}
                  />
                );
              }}
              activeDot={{ r: 6, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
