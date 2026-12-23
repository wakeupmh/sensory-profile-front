import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { isNightHour, useNightTone } from './useNightTone';

const at = (h: number, m = 0, day = 14) => new Date(2026, 11, day, h, m);

afterEach(() => vi.useRealTimers());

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

describe('useNightTone', () => {
  it('vira noite sozinho quando a tela aberta cruza as 21:00', () => {
    vi.useFakeTimers();
    let now = at(20, 59);
    const clock = () => now;
    const { result } = renderHook(() => useNightTone(clock));
    expect(result.current.isNight).toBe(false);
    now = at(21, 0);
    act(() => vi.advanceTimersByTime(60_000));
    expect(result.current.isNight).toBe(true);
  });
});
