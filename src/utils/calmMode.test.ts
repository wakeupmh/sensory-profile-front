import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CALM_KEY,
  calmUntilFrom,
  isCalmActive,
  isCalmExpired,
  setCalmUntil,
  getCalmState,
  subscribeCalm,
  markCalmSynced,
  adoptServerCalm,
  resetCalmState,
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

    expect(JSON.parse(localStorage.getItem(CALM_KEY) ?? 'null')).toEqual({ until, pending: true });
    expect(getCalmState()).toEqual({ until, pending: true });
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    setCalmUntil(null);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem(CALM_KEY) ?? 'null')).toEqual({ until: null, pending: true });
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

describe('sincronização entre aparelhos', () => {
  beforeEach(() => {
    localStorage.clear();
    resetCalmState();
  });

  it('um toque aqui fica pendente até o servidor confirmar', () => {
    const until = at(6, 0, 15).toISOString();
    setCalmUntil(until);
    expect(getCalmState()).toEqual({ until, pending: true });
    markCalmSynced(until);
    expect(getCalmState()).toEqual({ until });
    expect(JSON.parse(localStorage.getItem(CALM_KEY)!)).toEqual({ until });
  });

  it('confirmação antiga não apaga uma mudança mais nova', () => {
    const first = at(6, 0, 15).toISOString();
    setCalmUntil(first);
    setCalmUntil(null);
    markCalmSynced(first);
    expect(getCalmState()).toEqual({ until: null, pending: true });
  });

  it('sem pendência, vale o que veio de outro aparelho (ligar, desligar e dia já terminado)', () => {
    const until = at(6, 0, 15).toISOString();
    expect(adoptServerCalm(until)).toBe('adopted');
    expect(getCalmState()).toEqual({ until });
    expect(adoptServerCalm(until)).toBe('same');
    expect(adoptServerCalm(null)).toBe('adopted');
    expect(getCalmState().until).toBeNull();
    const past = at(6, 0, 1).toISOString();
    adoptServerCalm(past);
    expect(isCalmExpired(getCalmState(), at(9, 0, 14))).toBe(true);
  });

  it('com pendência, o aparelho manda o seu em vez de adotar', () => {
    setCalmUntil(null);
    expect(adoptServerCalm(at(6, 0, 15).toISOString())).toBe('push');
    expect(getCalmState()).toEqual({ until: null, pending: true });
  });

  it('a pendência sobrevive a recarregar a página (lida do armazenamento)', async () => {
    const until = at(6, 0, 15).toISOString();
    setCalmUntil(until);
    vi.resetModules();
    const fresh = await import('./calmMode');
    expect(fresh.getCalmState()).toEqual({ until, pending: true });
  });

  it('sair da conta zera o modo e a pendência', () => {
    setCalmUntil(at(6, 0, 15).toISOString());
    resetCalmState();
    expect(getCalmState()).toEqual({ until: null });
    expect(localStorage.getItem(CALM_KEY)).toBeNull();
  });
});
