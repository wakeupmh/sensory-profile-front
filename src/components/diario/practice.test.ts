import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PRACTICES,
  loadPracticeState,
  practiceForWeek,
  savePracticeState,
  weekKey,
} from './practice';

describe('weekKey', () => {
  it('devolve a semana ISO, com o ano ISO', () => {
    expect(weekKey(new Date(2026, 11, 15))).toBe('2026-W51');
    expect(weekKey(new Date(2026, 11, 14))).toBe('2026-W51'); // segunda
    expect(weekKey(new Date(2026, 11, 20))).toBe('2026-W51'); // domingo
    expect(weekKey(new Date(2026, 11, 21))).toBe('2026-W52');
  });

  it('virada de ano: 1 de janeiro de 2026 é W01, e 31 de dezembro de 2024 já é 2025-W01', () => {
    expect(weekKey(new Date(2026, 0, 1))).toBe('2026-W01');
    expect(weekKey(new Date(2024, 11, 31))).toBe('2025-W01');
  });
});

describe('practiceForWeek', () => {
  it('é determinístico e sempre devolve uma prática da lista', () => {
    const first = practiceForWeek('2026-W51', 0);
    expect(practiceForWeek('2026-W51', 0)).toBe(first);
    expect(PRACTICES).toContain(first);
  });

  it('trocar (offset + 1) muda a prática', () => {
    for (let offset = 0; offset < PRACTICES.length; offset++) {
      expect(practiceForWeek('2026-W51', offset + 1)).not.toBe(practiceForWeek('2026-W51', offset));
    }
  });

  it('o rodízio dá a volta: oito trocas voltam à mesma prática', () => {
    expect(practiceForWeek('2026-W51', PRACTICES.length)).toBe(practiceForWeek('2026-W51', 0));
  });
});

describe('estado da prática no localStorage', () => {
  const NOW = new Date(2026, 11, 15);

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('sem nada gravado, começa a semana do zero', () => {
    expect(loadPracticeState('c1', NOW)).toEqual({
      week: '2026-W51',
      offset: 0,
      tries: { worked: 0, some: 0, notYet: 0 },
    });
  });

  it('grava e lê na chave vela.practice.<childId>', () => {
    const state = { week: '2026-W51', offset: 2, tries: { worked: 1, some: 2, notYet: 0 } };
    savePracticeState('c1', state);
    expect(localStorage.getItem('vela.practice.c1')).not.toBeNull();
    expect(loadPracticeState('c1', NOW)).toEqual(state);
  });

  it('as contagens são zeradas quando a semana muda', () => {
    savePracticeState('c1', { week: '2026-W50', offset: 3, tries: { worked: 5, some: 1, notYet: 2 } });
    expect(loadPracticeState('c1', NOW)).toEqual({
      week: '2026-W51',
      offset: 0,
      tries: { worked: 0, some: 0, notYet: 0 },
    });
  });

  it('a criança não compartilha estado com outra', () => {
    savePracticeState('c1', { week: '2026-W51', offset: 0, tries: { worked: 4, some: 0, notYet: 0 } });
    expect(loadPracticeState('c2', NOW).tries.worked).toBe(0);
  });

  it('JSON inválido não quebra: volta ao estado inicial', () => {
    localStorage.setItem('vela.practice.c1', '{não é json');
    expect(loadPracticeState('c1', NOW).tries).toEqual({ worked: 0, some: 0, notYet: 0 });
  });

  it('falha de armazenamento não estoura ao gravar', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => savePracticeState('c1', { week: '2026-W51', offset: 0, tries: { worked: 0, some: 0, notYet: 0 } })).not.toThrow();
  });
});
