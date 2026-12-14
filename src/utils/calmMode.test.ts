import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CALM_KEY,
  calmUntilFrom,
  isCalmActive,
  isCalmExpired,
  setCalmUntil,
  getCalmState,
  subscribeCalm,
} from './calmMode';

const at = (h: number, m = 0, day = 14) => new Date(2026, 11, day, h, m);

describe('calmUntilFrom', () => {
  it('é amanhã às 06:00 no horário do aparelho, de qualquer hora do dia', () => {
    expect(calmUntilFrom(at(23, 0))).toEqual(at(6, 0, 15));
    expect(calmUntilFrom(at(9, 30))).toEqual(at(6, 0, 15));
    expect(calmUntilFrom(at(0, 5))).toEqual(at(6, 0, 15));
  });

  it('vira o mês e o ano sem ajuda', () => {
    expect(calmUntilFrom(new Date(2026, 11, 31, 22, 0))).toEqual(new Date(2027, 0, 1, 6, 0));
  });
});

describe('isCalmActive / isCalmExpired', () => {
  const until = at(6, 0, 15).toISOString();

  it('ativo até o instante de término, e expirado a partir dele', () => {
    expect(isCalmActive({ until }, at(20, 0))).toBe(true);
    expect(isCalmActive({ until }, at(6, 0, 15))).toBe(false);
    expect(isCalmExpired({ until }, at(6, 0, 15))).toBe(true);
    expect(isCalmExpired({ until }, at(5, 59, 15))).toBe(false);
  });

  it('desligado (until null) não está ativo nem expirado', () => {
    expect(isCalmActive({ until: null }, at(12))).toBe(false);
    expect(isCalmExpired({ until: null }, at(12))).toBe(false);
  });
});

describe('estado salvo', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    vi.resetModules();
  });

  it('grava { until } em vela.calmMode e avisa quem assina', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeCalm(listener);
    const until = calmUntilFrom(at(20)).toISOString();

    setCalmUntil(until);

    expect(JSON.parse(localStorage.getItem(CALM_KEY) ?? 'null')).toEqual({ until });
    expect(getCalmState()).toEqual({ until });
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    setCalmUntil(null);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem(CALM_KEY) ?? 'null')).toEqual({ until: null });
  });

  it('lê o que já estava salvo quando o app abre', async () => {
    const until = calmUntilFrom(at(20)).toISOString();
    localStorage.setItem(CALM_KEY, JSON.stringify({ until }));
    vi.resetModules();
    const fresh = await import('./calmMode');
    expect(fresh.getCalmState()).toEqual({ until });
  });

  it('ignora um valor corrompido e começa desligado', async () => {
    localStorage.setItem(CALM_KEY, '{nao é json');
    vi.resetModules();
    const fresh = await import('./calmMode');
    expect(fresh.getCalmState()).toEqual({ until: null });
  });
});
