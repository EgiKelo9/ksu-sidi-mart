import type { SortDirection } from '@/types/common';

export interface SortColumnSpec {
  expression: string;
  nullsLast?: boolean;
  tieBreaker?: (dirSql: 'ASC' | 'DESC') => string;
}

export function resolveOrderBy<K extends string>(
  rawSortBy: string | null,
  rawSortDir: string | null,
  whitelist: Record<K, SortColumnSpec>,
  defaultKey: K,
  defaultTieBreaker: string
): { sortBy: K; sortDir: SortDirection; orderByClause: string } {
  const sortBy =
    rawSortBy && Object.prototype.hasOwnProperty.call(whitelist, rawSortBy)
      ? (rawSortBy as K)
      : defaultKey;
  const sortDir: SortDirection = rawSortDir?.toLowerCase() === 'asc' ? 'asc' : 'desc';
  const dirSql = sortDir === 'asc' ? 'ASC' : 'DESC';

  const spec = whitelist[sortBy];
  const nullsClause = spec.nullsLast ? ' NULLS LAST' : '';
  const tie = spec.tieBreaker ? spec.tieBreaker(dirSql) : defaultTieBreaker;

  return {
    sortBy,
    sortDir,
    orderByClause: `${spec.expression} ${dirSql}${nullsClause}, ${tie}`,
  };
}

export function getNextSort<K extends string>(
  currentBy: K,
  currentDir: SortDirection,
  clickedKey: K
): { sortBy: K; sortDir: SortDirection } {
  if (currentBy === clickedKey) {
    return { sortBy: clickedKey, sortDir: currentDir === 'desc' ? 'asc' : 'desc' };
  }
  return { sortBy: clickedKey, sortDir: 'desc' };
}
