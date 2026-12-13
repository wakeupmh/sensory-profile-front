import type { ProfessionalDashboardChild } from '../types/childSharing';

/** Lowercase and strip accents so "joao" finds "João". */
export function normalizeName(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function filterDashboard(
  rows: ProfessionalDashboardChild[],
  query: string,
  onlyAttention: boolean,
): ProfessionalDashboardChild[] {
  const q = normalizeName(query);
  return rows.filter((r) => (!onlyAttention || r.needsAttention) && (!q || normalizeName(r.name).includes(q)));
}

export type ChangeKey = 'logs' | 'crises' | 'goals' | 'documents';

/** Non-zero changes since the last visit, in display order. */
export function changeCounts(r: ProfessionalDashboardChild): Array<{ key: ChangeKey; count: number }> {
  const pairs: Array<[ChangeKey, number | null]> = [
    ['crises', r.newCrises],
    ['logs', r.newLogs],
    ['goals', r.newGoalProgress],
    ['documents', r.newDocuments],
  ];
  return pairs.filter(([, n]) => (n ?? 0) > 0).map(([key, count]) => ({ key, count: count as number }));
}
