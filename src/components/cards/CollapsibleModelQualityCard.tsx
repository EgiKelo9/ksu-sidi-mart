'use client';

import { useState } from 'react';
import { BarChart3, Check, ChevronDown, ChevronUp, Info } from 'lucide-react';

interface CollapsibleModelQualityCardProps {
  silhouetteScore: number | null;
  daviesBouldinIndex: number | null;
  nInit?: number;
  tahun: number;
}

export function CollapsibleModelQualityCard({
  silhouetteScore,
  daviesBouldinIndex,
  nInit = 10,
  tahun,
}: CollapsibleModelQualityCardProps) {
  const [expanded, setExpanded] = useState(true);

  const silBadge =
    silhouetteScore === null
      ? {
          text: 'Belum Dievaluasi',
          summary: 'Belum dievaluasi',
          cls: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
          note: 'Model klaster belum memiliki hasil evaluasi.',
        }
      : silhouetteScore > 0.7
        ? {
            text: 'Kuat (> 0,70)',
            summary: 'Klaster terpisah kuat',
            cls: 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]',
            note: 'Klaster terpisah sangat baik. Rentang -1 hingga +1; nilai > 0,70 menandakan struktur kelompok kuat.',
          }
        : silhouetteScore >= 0.5
          ? {
              text: 'Memadai (>= 0,50)',
              summary: 'Klaster terpisah cukup baik',
              cls: 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]',
              note: 'Klaster terpisah cukup baik. Rentang -1 hingga +1; nilai >= 0,50 menandakan struktur kelompok memadai.',
            }
          : {
              text: 'Perlu Evaluasi (< 0,50)',
              summary: 'Struktur klaster perlu evaluasi',
              cls: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
              note: 'Separasi masih tumpang tindih. Rentang -1 hingga +1; target validasi global >= 0,50.',
            };

  const dbiBadge =
    daviesBouldinIndex === null
      ? {
          text: 'Belum Dievaluasi',
          cls: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
        }
      : daviesBouldinIndex <= 1.0
        ? {
            text: 'Separasi Baik',
            cls: 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]',
          }
        : {
            text: 'Separasi Moderat',
            cls: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
          };

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-xl px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <BarChart3 className="w-5 h-5 text-[#475569] shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A]">
            Kualitas Model Klaster (untuk analis)
          </h2>
          <span
            className={`inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-xs font-semibold border ${silBadge.cls}`}
          >
            {silhouetteScore !== null && silhouetteScore >= 0.5 && (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{silBadge.summary}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border border-[#64748B] bg-white hover:bg-slate-50 text-sm font-medium text-[#0F172A] cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          <span>{expanded ? 'Sembunyikan' : 'Tampilkan'}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-[#475569]" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#475569]" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 pt-4 border-t border-[#E2E8F0] grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Silhouette Coefficient (4 desimal) */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Silhouette Coefficient
                </h3>
                <span
                  title="Rentang [-1, +1]. Nilai >= 0,50 menunjukkan struktur klaster memadai dan > 0,70 menunjukkan struktur kuat."
                  className="text-[#475569] cursor-help"
                >
                  <Info className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <span
                className={`inline-flex items-center h-6 px-2.5 rounded-full text-xs font-semibold border whitespace-nowrap ${silBadge.cls}`}
              >
                {silBadge.text}
              </span>
            </div>

            <p className="text-[28px] leading-[36px] font-bold text-[#0F172A] tabular-nums">
              {silhouetteScore !== null ? silhouetteScore.toFixed(4) : '—'}
            </p>

            <p className="text-xs leading-5 text-[#475569]">
              Ringkasan: {silBadge.note}
            </p>
          </div>

          {/* Davies-Bouldin Index (4 desimal) */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Davies-Bouldin Index (DBI)
                </h3>
                <span
                  title="Rentang [0, inf). Semakin rendah (mendekati 0), semakin padat dan terpisah baik antar klaster."
                  className="text-[#475569] cursor-help"
                >
                  <Info className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <span
                className={`inline-flex items-center h-6 px-2.5 rounded-full text-xs font-semibold border whitespace-nowrap ${dbiBadge.cls}`}
              >
                {dbiBadge.text}
              </span>
            </div>

            <p className="text-[28px] leading-[36px] font-bold text-[#0F172A] tabular-nums">
              {daviesBouldinIndex !== null ? daviesBouldinIndex.toFixed(4) : '—'}
            </p>

            <p className="text-xs leading-5 text-[#475569]">
              Ringkasan: Batas antar klaster jelas (mendekati 0 semakin baik). Dihitung dari
              K-Means k=3 (n_init={nInit}) periode {tahun}.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
