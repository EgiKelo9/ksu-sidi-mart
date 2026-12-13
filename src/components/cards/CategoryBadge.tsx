'use client';

const CATEGORY_STYLE_MAP: Record<string, string> = {
  'Pangan': 'bg-blue-50 text-blue-700 border-blue-100',
  'Rupa-rupa': 'bg-teal-50 text-teal-700 border-teal-100',
  'Air Mineral': 'bg-amber-50 text-amber-700 border-amber-100',
  'Rokok': 'bg-purple-50 text-purple-700 border-purple-100',
  'Beras': 'bg-emerald-50 text-emerald-700 border-emerald-100',
  'Minyak Goreng': 'bg-orange-50 text-orange-700 border-orange-100',
  'Es Krim': 'bg-sky-50 text-sky-700 border-sky-100',
  'Obat-obatan': 'bg-rose-50 text-rose-700 border-rose-100',
  'Alat Tulis': 'bg-indigo-50 text-indigo-700 border-indigo-100',
  'Sandang': 'bg-pink-50 text-pink-700 border-pink-100',
  'Alat Rumah Tangga': 'bg-cyan-50 text-cyan-700 border-cyan-100',
  'Susu Bubuk': 'bg-yellow-50 text-yellow-800 border-yellow-200',
  'Alat Listrik': 'bg-slate-100 text-slate-700 border-slate-200',
};

export function CategoryBadge({ category }: { category: string }) {
  const style =
    CATEGORY_STYLE_MAP[category] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${style}`}
    >
      {category}
    </span>
  );
}
