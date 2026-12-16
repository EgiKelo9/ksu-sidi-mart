'use client';

import { useMemo, useState } from 'react';
import {
  CartesianGrid,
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
import { ClusterShapeIcon } from '@/components/cards/ClusterBadge';
import { CLUSTER_TOKENS } from '@/lib/designTokens';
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
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
            Sebaran Klaster (K-Means)
          </h2>
          <button
            type="button"
            onClick={onOpenDetail}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xs"
          >
            <span>Detail Klaster</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5 mb-3">
          <p className="text-xs leading-4 text-[#475569]">
            Sumbu X: Stok Keluar (unit/thn), Sumbu Y: Stok Akhir
            {hiddenOutliers > 0
              ? ` · ${formatNumber(visiblePoints.length)}/${formatNumber(points.length)} sampel`
              : ''}
          </p>

          {canToggleFocus && (
            <div
              className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-0.5 text-xs font-semibold shrink-0"
              role="group"
              aria-label="Mode skala scatter plot"
            >
              <button
                type="button"
                onClick={() => setScaleMode('focused')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  scaleMode === 'focused'
                    ? 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Fokus
              </button>
              <button
                type="button"
                onClick={() => setScaleMode('full')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  scaleMode === 'full'
                    ? 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Semua
              </button>
            </div>
          )}
        </div>
      </div>

      {points.length === 0 ? (
        <div className="h-[250px] flex items-center justify-center text-sm text-[#475569]">
          Belum ada data sebaran klaster.
        </div>
      ) : (
        <>
          <div className="w-full h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 16, bottom: 20, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  dataKey="stokKeluar"
                  name="Stok Keluar"
                  domain={xDomain}
                  ticks={xTicks}
                  allowDataOverflow
                  tickFormatter={(v) => formatNumber(Number(v))}
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  label={{
                    value: 'Stok Keluar (unit/thn) →',
                    position: 'insideBottomRight',
                    offset: -10,
                    style: { fontSize: 12, fill: '#475569', fontWeight: 500 },
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="stokTutup"
                  name="Stok Akhir"
                  domain={yDomain}
                  ticks={yTicks}
                  allowDataOverflow
                  tickFormatter={(v) => formatNumber(Number(v))}
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  width={48}
                />
                {yDomain[0] <= 0 && yDomain[1] >= 0 && (
                  <ReferenceLine y={0} stroke="#DC2626" strokeDasharray="4 4" strokeWidth={1.5} />
                )}
                <ZAxis range={[28, 28]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const p = payload[0].payload as ScatterClusterPoint;
                    const token = CLUSTER_TOKENS[p.klaster];
                    return (
                      <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-md px-3.5 py-2.5 text-xs space-y-1 max-w-[260px]">
                        <p className="font-semibold text-[#0F172A] truncate">{p.namaProduk}</p>
                        <p className="inline-flex items-center gap-1.5 font-medium" style={{ color: token.text }}>
                          <ClusterShapeIcon klaster={p.klaster} size={7} />
                          <span>
                            {p.klaster} · Kategori {p.kategori}
                          </span>
                        </p>
                        <p className="text-[#475569] tabular-nums pt-0.5">
                          Stok Keluar: <span className="font-semibold text-[#0F172A]">{formatNumber(p.stokKeluar)}</span> · Stok Akhir:{' '}
                          <span className={`font-semibold ${p.stokTutup < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'}`}>
                            {formatNumber(p.stokTutup)}
                          </span>{' '}
                          · Hari Kosong: <span className="font-semibold text-[#0F172A]">{formatNumber(p.stockoutDays)} hr</span>
                        </p>
                      </div>
                    );
                  }}
                />
                <Scatter
                  name="Fast-Moving"
                  data={fastPoints}
                  fill={CLUSTER_TOKENS['Fast-Moving'].color}
                  shape="circle"
                  fillOpacity={0.82}
                  isAnimationActive={false}
                />
                <Scatter
                  name="Slow-Moving"
                  data={slowPoints}
                  fill={CLUSTER_TOKENS['Slow-Moving'].color}
                  shape="triangle"
                  fillOpacity={0.82}
                  isAnimationActive={false}
                />
                <Scatter
                  name="Non-Moving"
                  data={nonPoints}
                  fill={CLUSTER_TOKENS['Non-Moving'].color}
                  shape="square"
                  fillOpacity={0.82}
                  isAnimationActive={false}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>

          {/* Legenda Sistem 2 + Garis Batas Stok Akhir = 0 */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-xs text-[#475569]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ClusterShapeIcon klaster="Fast-Moving" size={8} />
              <span>Fast-Moving</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ClusterShapeIcon klaster="Slow-Moving" size={8} />
              <span>Slow-Moving</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ClusterShapeIcon klaster="Non-Moving" size={8} />
              <span>Non-Moving</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3.5 h-0.5 bg-[#DC2626] inline-block" aria-hidden="true" />
              <span>Batas Stok Akhir = 0</span>
            </span>
          </div>
        </>
      )}
    </div>
  );
}
