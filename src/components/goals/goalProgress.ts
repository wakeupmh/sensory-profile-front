import type { Goal, GoalMeasure, GoalProgressSummary } from '../../types/goals';

/** Support levels: 0 full help … 4 on their own. */
export const SUPPORT_MAX = 4;
export const SUPPORT_LEVELS = [0, 1, 2, 3, 4] as const;

export const measureOf = (goal: Pick<Goal, 'measure'>): GoalMeasure => goal.measure ?? 'number';

/**
 * How far along the goal is, 0–100, or null when there is nothing to place
 * the boat on yet (no entries, or a number goal without a target).
 */
export function goalPercent(goal: Goal, summary?: GoalProgressSummary | null): number | null {
  if (measureOf(goal) === 'support') {
    const v = summary?.latestValue;
    return v == null ? null : Math.max(0, Math.min(100, (v / SUPPORT_MAX) * 100));
  }
  const target = goal.targetValue;
  if (target == null) return null;
  const baseline = goal.baselineValue ?? 0;
  const current = summary?.latestValue ?? null;
  if (current == null) return 0;
  if (target === baseline) return current >= target ? 100 : 0;
  return Math.max(0, Math.min(100, ((current - baseline) / (target - baseline)) * 100));
}

/** The latest entry got to the goal, but it is not marked as reached yet. */
export function reachedButOpen(goal: Goal, summary?: GoalProgressSummary | null): boolean {
  return goal.status === 'active' && (summary?.entryCount ?? 0) > 0 && goalPercent(goal, summary) === 100;
}
