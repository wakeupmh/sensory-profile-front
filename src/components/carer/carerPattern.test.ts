import { describe, expect, it } from 'vitest';
import {
  HEAVY_SNOOZE_KEY,
  isHeavyCardSnoozed,
  isHeavyStretch,
  snoozeHeavyCard,
} from './carerPattern';

const NOW = new Date(2026, 11, 14, 18, 0);
const daysAgo = (n: number, hour = 9) => {
  const d = new Date(2026, 11, 14 - n, hour, 0);
  return d.toISOString();
};
const entry = (level: number, createdAt: string) => ({ level, createdAt });

describe('isHeavyStretch', () => {
  it('pesado quando 3 de 4 dias recentes estão em 1 ou 2', () => {
    const entries = [entry(2, daysAgo(0)), entry(4, daysAgo(1)), entry(1, daysAgo(2)), entry(2, daysAgo(3))];
    expect(isHeavyStretch(entries, NOW)).toBe(true);
  });

  it('não é pesado com só 2 dias difíceis entre 4', () => {
    const entries = [entry(2, daysAgo(0)), entry(4, daysAgo(1)), entry(1, daysAgo(2)), entry(5, daysAgo(3))];
    expect(isHeavyStretch(entries, NOW)).toBe(false);
  });

  it('considera só os 4 dias mais recentes', () => {
    const entries = [entry(5, daysAgo(0)), entry(5, daysAgo(1)), entry(5, daysAgo(2)), entry(5, daysAgo(3)), entry(1, daysAgo(4)), entry(1, daysAgo(4, 10))];
    expect(isHeavyStretch(entries, NOW)).toBe(false);
  });

  it('ignora registros com mais de 5 dias', () => {
    const entries = [entry(5, daysAgo(0)), entry(1, daysAgo(6)), entry(1, daysAgo(7)), entry(1, daysAgo(9))];
    expect(isHeavyStretch(entries, NOW)).toBe(false);
  });

  it('vários registros no mesmo dia contam como um: vale o mais recente', () => {
    const sameDay = [entry(2, daysAgo(0, 8)), entry(5, daysAgo(0, 17)), entry(1, daysAgo(1)), entry(2, daysAgo(2))];
    // Hoje conta só como 5 (o mais recente); sobram 2 dias difíceis de 4.
    expect(isHeavyStretch(sameDay, NOW)).toBe(false);
  });

  it('ignora datas futuras e lixo', () => {
    const entries = [entry(1, daysAgo(-1)), entry(1, 'nao-e-data'), entry(2, daysAgo(0)), entry(1, daysAgo(1)), entry(2, daysAgo(2))];
    expect(isHeavyStretch(entries, NOW)).toBe(true);
  });

  it('sem registros, não é pesado', () => {
    expect(isHeavyStretch([], NOW)).toBe(false);
  });
});

describe('"Agora não" (7 dias)', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
  };

  it('fica escondido por 7 dias e volta depois', () => {
    const store = memory();
    snoozeHeavyCard(NOW, store);
    expect(store.getItem(HEAVY_SNOOZE_KEY)).not.toBeNull();
    expect(isHeavyCardSnoozed(new Date(NOW.getTime() + 6 * 86_400_000), store)).toBe(true);
    expect(isHeavyCardSnoozed(new Date(NOW.getTime() + 8 * 86_400_000), store)).toBe(false);
  });

  it('sem nada salvo, não está escondido', () => {
    expect(isHeavyCardSnoozed(NOW, memory())).toBe(false);
  });
});
