import { describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import { dayLabel, groupByDay } from './logDays';

const t = ((key: string) => key) as unknown as TFunction;
const at = (d: number, h: number) => ({ occurredAt: new Date(2026, 11, d, h).toISOString() });

describe('registros por dia', () => {
  it('junta pelo dia do aparelho e mantém a ordem', () => {
    const groups = groupByDay([at(22, 23), at(22, 1), at(21, 23)]);
    expect(groups.map((g) => [g.day, g.logs.length])).toEqual([['2026-12-22', 2], ['2026-12-21', 1]]);
  });

  it('chama hoje e ontem pelo nome, inclusive na virada do ano', () => {
    const now = new Date(2027, 0, 1, 9);
    expect(dayLabel('2027-01-01', 'pt-BR', t, now)).toBe('tell.days.today');
    expect(dayLabel('2026-12-31', 'pt-BR', t, now)).toBe('tell.days.yesterday');
    expect(dayLabel('2026-12-30', 'pt-BR', t, now)).toBe('quarta-feira, 30 de dezembro de 2026');
    expect(dayLabel('2026-12-20', 'pt-BR', t, new Date(2026, 11, 22))).toBe('domingo, 20 de dezembro');
  });
});
