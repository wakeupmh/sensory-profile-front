import { describe, expect, it } from 'vitest';
import type { DailyLog, LogType } from '../../types/logs';
import { MIN_SAMPLE_DAYS, computeSeaState, localDayKey, seaWindowFrom } from './seaState';

// Fixed local noon, so day arithmetic is independent of the machine's clock.
const NOW = new Date(2026, 11, 14, 12, 0, 0);
const dayAgo = (n: number, hour = 10) => {
  const d = new Date(NOW);
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

let seq = 0;
const log = (logType: LogType, occurredAt: string, data: Record<string, unknown> = {}): DailyLog => ({
  id: `l${++seq}`,
  childId: 'c1',
  logType,
  occurredAt,
  data: data as DailyLog['data'],
  createdAt: occurredAt,
  updatedAt: occurredAt,
});
const mood = (level: number, n = 0, hour = 10) => log('mood', dayAgo(n, hour), { level });
const abc = (n = 0, hour = 10) => log('abc', dayAgo(n, hour), { antecedent: 'a', behavior: 'b', consequence: 'c' });

/** One mood log on each of `days` distinct days, all at `level`. */
const moodDays = (days: number, level: number) => Array.from({ length: days }, (_, i) => mood(level, i));

describe('computeSeaState — regras', () => {
  it('menos de três dias com registro → steady, mesmo com humor ótimo ou péssimo', () => {
    expect(computeSeaState([], NOW)).toEqual({ state: 'steady', sampleDays: 0 });
    expect(computeSeaState([mood(5, 0), mood(5, 1)], NOW)).toEqual({ state: 'steady', sampleDays: 2 });
    expect(computeSeaState([mood(1, 0), abc(1)], NOW)).toEqual({ state: 'steady', sampleDays: 2 });
    expect(MIN_SAMPLE_DAYS).toBe(3);
    expect(computeSeaState([mood(1, 0), abc(1), abc(2)], NOW)).toEqual({ state: 'rough', sampleDays: 3 });
  });

  it('três dias já contam: humor alto e sem crise → calm', () => {
    expect(computeSeaState(moodDays(3, 5), NOW)).toEqual({ state: 'calm', sampleDays: 3 });
  });

  it('média 4 exata e sem crise → calm; média 3.9 → steady', () => {
    expect(computeSeaState(moodDays(3, 4), NOW).state).toBe('calm');
    const mixed = [mood(4, 0), mood(4, 1), mood(3, 2), mood(5, 3)]; // média 4
    expect(computeSeaState(mixed, NOW).state).toBe('calm');
    const lower = [mood(4, 0), mood(4, 1), mood(4, 2), mood(3, 3)]; // média 3.75
    expect(computeSeaState(lower, NOW).state).toBe('steady');
  });

  it('um único registro de crise tira o calm (vira steady)', () => {
    const logs = [...moodDays(3, 5), abc(1)];
    expect(computeSeaState(logs, NOW).state).toBe('steady');
  });

  it('dois registros de crise → choppy, mesmo com humor alto', () => {
    const logs = [...moodDays(3, 5), abc(0), abc(2)];
    expect(computeSeaState(logs, NOW).state).toBe('choppy');
  });

  it('quatro crises → rough, mesmo com humor alto', () => {
    const logs = [...moodDays(3, 5), abc(0), abc(1), abc(2), abc(3)];
    expect(computeSeaState(logs, NOW).state).toBe('rough');
  });

  it('média neutra (3) é steady, não choppy; abaixo de 3 → choppy; abaixo de 2.25 → rough', () => {
    expect(computeSeaState(moodDays(3, 3), NOW).state).toBe('steady');
    expect(computeSeaState([mood(3, 0), mood(3, 1), mood(2, 2)], NOW).state).toBe('choppy'); // 2.67
    expect(computeSeaState([mood(2, 0), mood(2, 1), mood(3, 2)], NOW).state).toBe('choppy'); // 2.33
    expect(computeSeaState(moodDays(3, 2), NOW).state).toBe('rough'); // 2 < 2.25
    expect(computeSeaState(moodDays(3, 1), NOW).state).toBe('rough');
  });

  it('média 2.25 exata ainda é choppy (rough começa abaixo de 2.25)', () => {
    expect(computeSeaState([mood(2, 0), mood(2, 1), mood(2, 2), mood(3, 3)], NOW).state).toBe('choppy'); // 2.25
  });

  it('média 3.2 sem crise → steady', () => {
    const logs = [mood(3, 0), mood(3, 1), mood(3, 2), mood(3, 3), mood(4, 4)]; // 16 / 5 = 3.2
    expect(computeSeaState(logs, NOW).state).toBe('steady');
  });

  it('média 3.2 com uma crise → steady (uma crise sozinha não basta para choppy)', () => {
    const logs = [mood(3, 0), mood(3, 1), mood(3, 2), mood(3, 3), mood(4, 4), abc(0)];
    expect(computeSeaState(logs, NOW).state).toBe('steady');
  });

  it('sem registro de humor, a média é neutra e só as crises mexem no mar', () => {
    // Média neutra (3) não basta; três crises em três dias → choppy, quatro → rough.
    expect(computeSeaState([abc(0), abc(1), abc(2)], NOW).state).toBe('choppy');
    expect(computeSeaState([abc(0), abc(1), abc(2), abc(3)], NOW).state).toBe('rough');
  });

  it('conta dias distintos, não registros: vários registros no mesmo dia valem um dia', () => {
    const sameDay = [mood(5, 0, 8), mood(5, 0, 9), mood(5, 0, 10), abc(0, 11)];
    expect(computeSeaState(sameDay, NOW).sampleDays).toBe(1);
    expect(computeSeaState(sameDay, NOW).state).toBe('steady');
  });

  it('ignora tipos que não dizem nada sobre o mar (sono, alimentação, banheiro)', () => {
    const others = [
      log('sleep', dayAgo(0), { quality: 1 }),
      log('food', dayAgo(1), { meal: 'almoco' }),
      log('toileting', dayAgo(2), { type: 'urina' }),
      log('sleep', dayAgo(3), { quality: 1 }),
    ];
    expect(computeSeaState(others, NOW)).toEqual({ state: 'steady', sampleDays: 0 });
  });

  it('ignora registros fora da janela de 7 dias (hoje incluso) e do futuro', () => {
    const old = [mood(1, 7), mood(1, 8), mood(1, 9), abc(10), abc(11)];
    expect(computeSeaState(old, NOW)).toEqual({ state: 'steady', sampleDays: 0 });
    const future = new Date(NOW.getTime() + 2 * 86_400_000).toISOString();
    expect(computeSeaState([log('mood', future, { level: 1 }), mood(1, 0), mood(1, 1)], NOW).sampleDays).toBe(2);
    // Seis dias atrás ainda entra.
    expect(computeSeaState([mood(5, 6), mood(5, 5), mood(5, 4)], NOW).state).toBe('calm');
  });

  it('ignora níveis de humor inválidos, mas o dia ainda conta', () => {
    const logs = [mood(5, 0), mood(5, 1), log('mood', dayAgo(2), { level: 'x' }), log('mood', dayAgo(3), {})];
    expect(computeSeaState(logs, NOW)).toEqual({ state: 'calm', sampleDays: 4 });
  });

  it('ignora datas inválidas', () => {
    expect(computeSeaState([log('mood', 'não é data', { level: 1 }), mood(5, 0), mood(5, 1)], NOW).sampleDays).toBe(2);
  });
});

describe('computeSeaState — datas locais', () => {
  it('localDayKey usa o dia do calendário local', () => {
    expect(localDayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDayKey(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
  });

  it('seaWindowFrom é a meia-noite local de seis dias antes', () => {
    const from = new Date(seaWindowFrom(NOW));
    expect(from.getHours()).toBe(0);
    expect(from.getMinutes()).toBe(0);
    expect(localDayKey(from)).toBe('2026-12-08');
  });
});
