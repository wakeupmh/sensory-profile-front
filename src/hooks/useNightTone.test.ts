import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { isNightHour, nextMorning, useNightTone } from './useNightTone';

const at = (h: number, m = 0, day = 14) => new Date(2026, 11, day, h, m);

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  sessionStorage.clear();
  vi.useRealTimers();
});

describe('isNightHour', () => {
  it.each([
    [20, 59, false],
    [21, 0, true],
    [23, 59, true],
    [0, 0, true],
    [5, 59, true],
    [6, 0, false],
    [12, 0, false],
  ])('%i:%i -> %s', (h, m, expected) => {
    expect(isNightHour(at(h, m))).toBe(expected);
  });
});

describe('nextMorning', () => {
  it('à noite, é a manhã do dia seguinte', () => {
    expect(nextMorning(at(22, 30))).toEqual(at(6, 0, 15));
  });
  it('de madrugada, é a manhã de hoje', () => {
    expect(nextMorning(at(3, 10))).toEqual(at(6, 0, 14));
  });
});

describe('useNightTone', () => {
  it('à noite, a Home fica recolhida; de dia, não', () => {
    const night = renderHook(() => useNightTone(() => at(22, 0)));
    expect(night.result.current).toMatchObject({ isNight: true, collapsed: true });

    const day = renderHook(() => useNightTone(() => at(12, 0)));
    expect(day.result.current).toMatchObject({ isNight: false, collapsed: false });
  });

  it('"Mostrar mais" vale o resto da noite e acaba às 06:00', () => {
    let now = at(22, 0);
    const clock = () => now;
    const { result } = renderHook(() => useNightTone(clock));
    act(() => result.current.toggle());
    expect(result.current.collapsed).toBe(false);

    // Reabrir a Home no meio da noite mantém a escolha.
    now = at(23, 59);
    expect(renderHook(() => useNightTone(clock)).result.current.collapsed).toBe(false);

    // A noite seguinte volta quieta.
    now = at(21, 0, 15);
    expect(renderHook(() => useNightTone(clock)).result.current).toMatchObject({ isNight: true, collapsed: true });
  });

  it('a escolha vale até as 06:00 da manhã seguinte, não além', () => {
    let now = at(5, 30);
    const clock = () => now;
    const { result } = renderHook(() => useNightTone(clock));
    act(() => result.current.toggle());
    now = at(5, 59);
    expect(renderHook(() => useNightTone(clock)).result.current.collapsed).toBe(false);
    now = at(6, 0);
    expect(renderHook(() => useNightTone(clock)).result.current).toMatchObject({ isNight: false, collapsed: false });
    now = at(21, 0);
    expect(renderHook(() => useNightTone(clock)).result.current.collapsed).toBe(true);
  });

  it('"Mostrar menos" recolhe de novo', () => {
    const clock = () => at(22, 0);
    const { result } = renderHook(() => useNightTone(clock));
    act(() => result.current.toggle());
    expect(result.current.collapsed).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.collapsed).toBe(true);
  });

  it('reavalia sozinha quando a noite chega com a tela aberta', () => {
    vi.useFakeTimers();
    let now = at(20, 59);
    const { result } = renderHook(() => useNightTone(() => now));
    expect(result.current.isNight).toBe(false);

    now = at(21, 0);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current).toMatchObject({ isNight: true, collapsed: true });
  });
});
