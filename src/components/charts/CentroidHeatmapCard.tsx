'use client';

import { ClusterShapeIcon } from '@/components/cards/ClusterBadge';
import { CLUSTER_TOKENS } from '@/lib/designTokens';
import type { CentroidCoordinates, FsnClusterLabel } from '@/types/clustering';

interface CentroidHeatmapCardProps {
  sentroidNormalized: CentroidCoordinates[];
  sentroidOriginal: CentroidCoordinates[];
}

const FEATURES: Array<{ key: keyof Omit<CentroidCoordinates, 'klaster'>; label: string }> = [
  { key: 'stokBuka', label: 'Stok Awal' },
  { key: 'stokMasuk', label: 'Stok Masuk' },
  { key: 'stokKeluar', label: 'Stok Keluar' },
  { key: 'stokTutup', label: 'Stok Akhir' },
  { key: 'stockoutDays', label: 'Hari Kosong' },
];

const CLUSTER_ORDER: FsnClusterLabel[] = ['Fast-Moving', 'Slow-Moving', 'Non-Moving'];

function getHeatmapCellStyle(val: number): { bg: string; text: string } {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 0));
  if (clamped >= 0.78) return { bg: '#1D4ED8', text: '#FFFFFF' };
  if (clamped >= 0.60) return { bg: '#2563EB', text: '#FFFFFF' };
  if (clamped >= 0.42) return { bg: '#60A5FA', text: '#0F172A' };
  if (clamped >= 0.25) return { bg: '#93C5FD', text: '#0F172A' };
  if (clamped >= 0.12) return { bg: '#BFDBFE', text: '#0F172A' };
  return { bg: '#EFF6FF', text: '#1E3A8A' };
}

function fmtNorm(val: number): string {
  return val.toFixed(2).replace('.', ',');
}

export function CentroidHeatmapCard({
  sentroidNormalized,
  sentroidOriginal,
}: CentroidHeatmapCardProps) {
  const normByCluster = new Map<FsnClusterLabel, CentroidCoordinates>();
  for (const row of sentroidNormalized) {
    normByCluster.set(row.klaster, row);
  }
  const origByCluster = new Map<FsnClusterLabel, CentroidCoordinates>();
  for (const row of sentroidOriginal) {
    origByCluster.set(row.klaster, row);
  }

  const orderedRows = CLUSTER_ORDER.map((klaster) => normByCluster.get(klaster)).filter(
    (row): row is CentroidCoordinates => Boolean(row)
  );

  // Ringkasan interpretasi otomatis berdasarkan fitur sentroid dominan
  const fastRow = normByCluster.get('Fast-Moving');
  const nonRow = normByCluster.get('Non-Moving');
  const summaryText =
    fastRow && nonRow
      ? `Fast-Moving dominan di Stok Masuk (${fmtNorm(fastRow.stokMasuk)}) & Stok Keluar (${fmtNorm(
          fastRow.stokKeluar
        )}); Non-Moving menonjol pada Stok Akhir (${fmtNorm(nonRow.stokTutup)}) dengan Stok Keluar rendah (${fmtNorm(
          nonRow.stokKeluar
        )}).`
      : 'Semakin gelap warna sel, semakin tinggi rata-rata fitur ternormalisasi pada klaster tersebut.';

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
              Profil Sentroid per Klaster
            </h2>
            <p className="text-xs leading-4 text-[#475569] mt-0.5">
              Heatmap tabel 3 klaster × 5 fitur
            </p>
          </div>
          <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-semibold whitespace-nowrap tabular-nums shrink-0">
            Skala 0,00–1,00
          </span>
        </div>

        {/* Legenda gradien */}
        <div className="flex items-center gap-2 mb-4 text-xs text-[#475569] tabular-nums">
          <span>Rendah (0,00)</span>
          <div className="flex items-center gap-0.5" aria-hidden="true">
            {['#EFF6FF', '#BFDBFE', '#93C5FD', '#60A5FA', '#2563EB', '#1D4ED8'].map((hex) => (
              <span
                key={hex}
                className="w-5 h-2.5 first:rounded-l-xs last:rounded-r-xs"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <span>Tinggi (1,00)</span>
        </div>
      </div>

      {orderedRows.length === 0 ? (
        <div className="h-[220px] flex items-center justify-center text-sm text-[#475569]">
          Belum ada nilai sentroid klaster.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-1.5 min-w-[460px]">
            <thead>
              <tr className="text-xs font-semibold text-[#475569]">
                <th scope="col" className="text-left pb-1.5 pr-2 uppercase tracking-wide">
                  Klaster
                </th>
                {FEATURES.map((f) => (
                  <th
                    key={f.key}
                    scope="col"
                    className="text-center pb-1.5 font-medium text-[#475569] whitespace-nowrap"
                  >
                    {f.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orderedRows.map((row) => {
                const token = CLUSTER_TOKENS[row.klaster];
                const orig = origByCluster.get(row.klaster);

                return (
                  <tr key={row.klaster}>
                    <th
                      scope="row"
                      className="text-left pr-2 py-1 whitespace-nowrap font-semibold text-xs"
                    >
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border"
                        style={{
                          backgroundColor: token.bg,
                          color: token.text,
                          borderColor: token.border,
                        }}
                      >
                        <ClusterShapeIcon klaster={row.klaster} size={8} />
                        <span>{row.klaster}</span>
                      </span>
                    </th>

                    {FEATURES.map((f) => {
                      const normVal = Number(row[f.key] ?? 0);
                      const origVal = orig ? Number(orig[f.key] ?? 0) : null;
                      const style = getHeatmapCellStyle(normVal);

                      return (
                        <td
                          key={f.key}
                          title={`${row.klaster} · ${f.label}: ${normVal.toFixed(4)} (skala 0–1)${
                            origVal !== null
                              ? ` · Rata-rata asli: ${origVal.toLocaleString('id-ID', {
                                  maximumFractionDigits: 2,
                                })}`
                              : ''
                          }`}
                          className="h-12 rounded-lg text-center text-sm font-semibold tabular-nums transition-transform hover:scale-[1.03]"
                          style={{
                            backgroundColor: style.bg,
                            color: style.text,
                          }}
                        >
                          {fmtNorm(normVal)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs leading-5 text-[#475569] mt-3 pt-2 border-t border-[#F1F5F9]">
        {summaryText}
      </p>
    </div>
  );
}
