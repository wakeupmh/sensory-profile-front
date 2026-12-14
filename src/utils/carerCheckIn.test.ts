import { beforeEach, describe, expect, it } from 'vitest';
import { markAsked, shouldAskCarer, shouldNudge, snoozeCarer, takeNudge } from './carerCheckIn';

const day = (d: number, h = 10) => new Date(2026, 11, d, h);

describe('carer check-in cadence', () => {
  beforeEach(() => localStorage.clear());

  it('asks on a fresh day', () => {
    expect(shouldAskCarer(day(14), false)).toBe(true);
  });
  it('never asks once already checked in today', () => {
    expect(shouldAskCarer(day(14), true)).toBe(false);
  });
  it('at most once a day: a second Home visit the same day stays quiet', () => {
    markAsked(day(14, 8));
    expect(shouldAskCarer(day(14, 20), false)).toBe(false);
    expect(shouldAskCarer(day(15), false)).toBe(true);
  });
  it('"agora não" rests the question for a few days', () => {
    snoozeCarer(day(14));
    expect(shouldAskCarer(day(15), false)).toBe(false);
    expect(shouldAskCarer(day(16), false)).toBe(false);
    expect(shouldAskCarer(day(17), false)).toBe(true);
  });
});

describe('carer nudge', () => {
  beforeEach(() => localStorage.clear());

  it('3 or more low (1–2) among the last 5', () => {
    expect(shouldNudge([1, 4, 2, 5, 2])).toBe(true);
    expect(shouldNudge([1, 4, 2, 5, 3])).toBe(false);
    expect(shouldNudge([4, 4, 4, 1, 1, 1])).toBe(false);
  });
  it('is shown once per rough stretch', () => {
    expect(takeNudge(true)).toBe(true);
    expect(takeNudge(true)).toBe(false);
    expect(takeNudge(false)).toBe(false);
    expect(takeNudge(true)).toBe(true);
  });
});
