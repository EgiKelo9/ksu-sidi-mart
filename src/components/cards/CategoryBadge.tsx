'use client';

import { getCategoryToken } from '@/lib/designTokens';

export function CategoryBadge({ category }: { category: string }) {
  const token = getCategoryToken(category);

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 min-h-[24px] rounded-full text-xs font-semibold whitespace-nowrap"
      style={{
        backgroundColor: token.bg,
        color: token.text,
      }}
    >
      <span
        className="w-2 h-2 rounded-[2px] shrink-0"
        style={{ backgroundColor: token.color }}
        aria-hidden="true"
      />
      <span>{category}</span>
    </span>
  );
}
