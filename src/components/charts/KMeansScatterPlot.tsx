'use client';

import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { formatNumber } from '@/lib/formatters';
import type { ScatterClusterPoint } from '@/types/clustering';

interface KMeansScatterPlotProps {
  points: ScatterClusterPoint[];
  onOpenDetail: () => void;
}

type ScaleMode = 'focused' | 'full';

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function niceStep(range: number, targetTicks = 5): number {
  if (range <= 0) return 1;
  const rough = range / targetTicks;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  if (norm <= 1) return mag;
  if (norm <= 2) return 2 * mag;
  if (norm <= 2.5) return 2.5 * mag;
  if (norm <= 5) return 5 * mag;
  return 10 * mag;
}

function buildTicks(minVal: number, maxVal: number, step: number): number[] {
  const ticks: number[] = [];
  const maxSteps = 20;
  for (let i = 0; i <= maxSteps; i++) {
    const v = Math.round((minVal + i * step) * 1000) / 1000;
    if (v > maxVal + step * 0.001) break;
    ticks.push(v);
  }
  return ticks;
}

export function KMeansScatterPlot({ points, onOpenDetail }: KMeansScatterPlotProps) {
  const [scaleMode, setScaleMode] = useState<ScaleMode>('focused');

  const {
    visiblePoints,
    hiddenOutliers,
    xDomain,
    yDomain,
    xTicks,
    yTicks,
    canToggleFocus,
  } = useMemo(() => {
    if (points.length === 0) {
      return {
        visiblePoints: [] as ScatterClusterPoint[],
        hiddenOutliers: 0,
        xDomain: [0, 100] as [number, number],
        yDomain: [0, 100] as [number, number],
        xTicks: undefined as number[] | undefined,
        yTicks: undefined as number[] | undefined,
        canToggleFocus: false,
      };
    }

    const xs = points.map((p) => p.stokKeluar).sort((a, b) => a - b);
    const ys = points.map((p) => p.stokTutup).sort((a, b) => a - b);

    // Fokus pada sebaran mayoritas (X: 0..P96, Y: P2..P97) agar outlier ekstrem tidak memampatkan skala
    const useFocusedBounds = points.length >= 20;
    const rawXMin = 0;
    const rawXMax = useFocusedBounds ? percentile(xs, 96) : xs[xs.length - 1];
    const rawYMin = useFocusedBounds ? Math.min(0, percentile(ys, 2)) : Math.min(0, ys[0]);
    const rawYMax = useFocusedBounds ? percentile(ys, 97) : ys[ys.length - 1];

    const xStep = niceStep(Math.max(rawXMax - rawXMin, 10), 5);
    const focusedXMax = Math.max(xStep, Math.ceil(rawXMax / xStep) * xStep);
    const focusedXMin = 0;

    const yRange = Math.max(rawYMax - rawYMin, 5);
    const yStep = niceStep(yRange, 5);
    const focusedYMin = rawYMin < 0 ? Math.floor(rawYMin / yStep) * yStep : 0;
    const focusedYMax = Math.max(focusedYMin + yStep, Math.ceil(rawYMax / yStep) * yStep);

    const focusedPoints = points.filter(
      (p) =>
        p.stokKeluar >= focusedXMin &&
        p.stokKeluar <= focusedXMax &&
        p.stokTutup >= focusedYMin &&
        p.stokTutup <= focusedYMax
    );
    const outlierCount = points.length - focusedPoints.length;

    if (scaleMode === 'focused' && useFocusedBounds && outlierCount > 0) {
      return {
        visiblePoints: focusedPoints,
        hiddenOutliers: outlierCount,
        xDomain: [focusedXMin, focusedXMax] as [number, number],
        yDomain: [focusedYMin, focusedYMax] as [number, number],
        xTicks: buildTicks(focusedXMin, focusedXMax, xStep),
        yTicks: buildTicks(focusedYMin, focusedYMax, yStep),
        canToggleFocus: true,
      };
    }

    const fullXStep = niceStep(Math.max(xs[xs.length - 1], 10), 5);
    const fullXMax = Math.max(fullXStep, Math.ceil(xs[xs.length - 1] / fullXStep) * fullXStep);
    const fullYMinRaw = Math.min(0, ys[0]);
    const fullYMaxRaw = Math.max(0, ys[ys.length - 1]);
    const fullYStep = niceStep(Math.max(fullYMaxRaw - fullYMinRaw, 5), 5);
    const fullYMin = fullYMinRaw < 0 ? Math.floor(fullYMinRaw / fullYStep) * fullYStep : 0;
    const fullYMax = Math.max(fullYMin + fullYStep, Math.ceil(fullYMaxRaw / fullYStep) * fullYStep);

    return {
      visiblePoints: points,
      hiddenOutliers: 0,
      xDomain: [0, fullXMax] as [number, number],
      yDomain: [fullYMin, fullYMax] as [number, number],
      xTicks: buildTicks(0, fullXMax, fullXStep),
      yTicks: buildTicks(fullYMin, fullYMax, fullYStep),
      canToggleFocus: useFocusedBounds && outlierCount > 0,
    };
  }, [points, scaleMode]);

  const fastPoints = visiblePoints.filter((p) => p.klaster === 'Fast-Moving');
  const slowPoints = visiblePoints.filter((p) => p.klaster === 'Slow-Moving');
  const nonPoints = visiblePoints.filter((p) => p.klaster === 'Non-Moving');

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="text-[15px] font-bold text-slate-900">
            Sebaran Klaster K-Means
          </h2>
          <p className="text-[12px] text-slate-500 mt-0.5">
            {hiddenOutliers > 0
              ? `Fokus mayoritas: ${formatNumber(visiblePoints.length)} dari ${formatNumber(points.length)} sampel (${formatNumber(hiddenOutliers)} outlier di luar skala)`
              : `Sampel sebaran per barang per tahun (${formatNumber(points.length)} titik)`}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {canToggleFocus && (
            <div
              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-medium"
              role="group"
              aria-label="Mode skala scatter plot"
            >
              <button
                type="button"
                onClick={() => setScaleMode('focused')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  scaleMode === 'focused'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Fokus
              </button>
              <button
                type="button"
                onClick={() => setScaleMode('full')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  scaleMode === 'full'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Semua
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onOpenDetail}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer shrink-0"
          >
            <span>Detail Klaster</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {points.length === 0 ? (
        <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
          Belum ada data sebaran klaster.
        </div>
      ) : (
        <div className="w-full h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 16, bottom: 20, left: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis
                type="number"
                dataKey="stokKeluar"
                name="Total Stok Keluar"
                domain={xDomain}
                ticks={xTicks}
                allowDataOverflow
                tickFormatter={(v) => formatNumber(Number(v))}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
                label={{
                  value: 'Total Stok Keluar (StokKeluar)',
                  position: 'insideBottom',
                  offset: -10,
                  style: { fontSize: 11, fill: '#475569', fontWeight: 500 },
                }}
              />
              <YAxis
                type="number"
                dataKey="stokTutup"
                name="Stok Penutup"
                domain={yDomain}
                ticks={yTicks}
                allowDataOverflow
                tickFormatter={(v) => formatNumber(Number(v))}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
                width={48}
                label={{
                  value: 'Stok Penutup',
                  angle: -90,
                  position: 'insideLeft',
                  style: { fontSize: 11, fill: '#475569', fontWeight: 500, textAnchor: 'middle' },
                }}
              />
              {yDomain[0] < 0 && yDomain[1] > 0 && (
                <ReferenceLine y={0} stroke="#CBD5E1" strokeDasharray="4 4" />
              )}
              <ZAxis range={[22, 22]} />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const p = payload[0].payload as ScatterClusterPoint;
                  return (
                    <div className="bg-white border border-slate-200 rounded-xl shadow-md px-3.5 py-2.5 text-xs space-y-0.5 max-w-[240px]">
                      <p className="font-bold text-slate-900 truncate">{p.namaProduk}</p>
                      <p className="text-slate-500">
                        {p.kategori} &middot; <span className="font-semibold text-slate-700">{p.klaster}</span>
                      </p>
                      <p className="text-slate-600 pt-1">
                        Stok Keluar: <span className="font-semibold text-slate-900">{formatNumber(p.stokKeluar)}</span>
                      </p>
                      <p className="text-slate-600">
                        Stok Penutup: <span className="font-semibold text-slate-900">{formatNumber(p.stokTutup)}</span>
                      </p>
                      <p className="text-slate-600">
                        Stockout Days: <span className="font-semibold text-slate-900">{formatNumber(p.stockoutDays)} hari</span>
                      </p>
                    </div>
                  );
                }}
              />
              <Legend
                verticalAlign="bottom"
                align="center"
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: 11, paddingTop: 14 }}
              />
              <Scatter name="Fast-Moving" data={fastPoints} fill="#16A34A" fillOpacity={0.78} isAnimationActive={false} />
              <Scatter name="Slow-Moving" data={slowPoints} fill="#D97706" fillOpacity={0.72} isAnimationActive={false} />
              <Scatter name="Non-Moving" data={nonPoints} fill="#DC2626" fillOpacity={0.72} isAnimationActive={false} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
