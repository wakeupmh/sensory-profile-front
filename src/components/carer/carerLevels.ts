import { MOOD_EMOJI } from '../../utils/logSummary';
import type { TideOption } from '../smart-forms/conversation/TideScale';

type T = (key: string) => string;

/** The child's mood tide, worded for the carer. 1 = rough sea, 5 = calm. */
export function carerTideOptions(t: T): TideOption[] {
  return ([1, 2, 3, 4, 5] as const).map((level) => ({
    value: String(level),
    label: `${MOOD_EMOJI[level]} ${t(`carer.levels.l${level}`)}`,
    level,
  }));
}
