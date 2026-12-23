import { describe, expect, it } from 'vitest';
import { velaReply, type SaidLog } from './velaReply';

const NOW = new Date(2026, 11, 22, 14, 0);
const at = (daysAgo: number, h = 9) => new Date(2026, 11, 22 - daysAgo, h).toISOString();
const sleep = (daysAgo: number, quality?: number) => ({ logType: 'sleep', occurredAt: at(daysAgo), data: { quality } }) as SaidLog;
const mood = (daysAgo: number, level: number, h?: number) => ({ logType: 'mood', occurredAt: at(daysAgo, h), data: { level } }) as SaidLog;
const food = (daysAgo: number, data: object) => ({ logType: 'food', occurredAt: at(daysAgo, 12), data }) as SaidLog;
const crisis = (daysAgo: number) => ({ logType: 'abc', occurredAt: at(daysAgo, 13), data: { antecedent: '-', behavior: 'Crise', consequence: '-' } }) as SaidLog;
const reply = (said: SaidLog[], history: SaidLog[] = []) => velaReply(said, history, NOW);

describe('velaReply', () => {
  it('has nothing to say without something true to say', () => {
    expect(reply([])).toBeNull();
    expect(reply([sleep(0, 3)])).toBeNull();
    expect(reply([sleep(0)], [sleep(1), sleep(2)])).toBeNull();
    expect(reply([mood(0, 5)], [mood(1, 4)])).toBeNull();
  });

  it('a meal that went well after a refused one, only when it is recent', () => {
    expect(reply([food(0, { amount: 3 })], [food(1, { amount: 1 })])).toEqual({ key: 'ateAgain' });
    expect(reply([food(0, { amount: 3 })], [food(3, { amount: 1 })])).toBeNull();
    expect(reply([food(0, { amount: 3 })], [food(1, { amount: 2 }), food(2, { amount: 1 })])).toBeNull();
    // Num dia difícil não se comemora.
    expect(reply([food(0, { amount: 3 }), crisis(0)], [food(1, { amount: 1 })])).toBeNull();
  });

  it('counts good nights only when they are in a row, and from the third', () => {
    expect(reply([sleep(0, 3)], [sleep(1, 3), sleep(2, 3), sleep(3, 1)])).toEqual({ key: 'nights', params: { nights: 3 } });
    expect(reply([sleep(0, 3)], [sleep(1, 3), sleep(3, 3)])).toBeNull();
    // Duas respostas diferentes para a mesma noite: não se sabe.
    expect(reply([sleep(0, 3)], [sleep(1, 3), sleep(1, 1), sleep(2, 3)])).toBeNull();
  });

  it('does not count the entry it was just told twice', () => {
    expect(reply([sleep(0, 3)], [sleep(0, 3), sleep(1, 3)])).toBeNull();
  });

  it('compares with yesterday, not with some older day', () => {
    expect(reply([sleep(0, 2)], [sleep(1, 1)])).toEqual({ key: 'betterNight' });
    expect(reply([sleep(0, 2)], [sleep(2, 1)])).toBeNull();
    expect(reply([mood(0, 4)], [mood(1, 1)])).toEqual({ key: 'lighter' });
    expect(reply([mood(0, 4)], [mood(1, 1, 8), mood(1, 4, 19)])).toBeNull();
  });

  it('notices a food accepted after it was last refused', () => {
    expect(reply([food(0, { accepted: ['Arroz '] })], [food(5, { refused: ['arroz'] })])).toEqual({ key: 'food', params: { food: 'Arroz' } });
    expect(reply([food(0, { accepted: ['arroz'] })], [food(3, { accepted: ['arroz'] }), food(5, { refused: ['arroz'] })])).toBeNull();
  });

  it('puts refusal and a bad night side by side only when both happened twice', () => {
    const said = [sleep(0, 1), food(0, { refused: ['almoço'] })];
    expect(reply(said, [food(4, { refused: ['feijão'] }), sleep(4, 1)])).toEqual({ key: 'foodAndSleep' });
    expect(reply(said, [food(4, { refused: ['feijão'] }), sleep(4, 3)])).toBeNull();
  });

  it('on a hard day celebrates nothing, and may recall that the last one passed', () => {
    expect(reply([crisis(0), sleep(0, 3)], [sleep(1, 3), sleep(2, 3)])).toBeNull();
    expect(reply([mood(0, 1)], [mood(6, 1), mood(5, 4)])).toEqual({ key: 'afterHard', params: { day: at(6) } });
    // Ontem também foi difícil: não é hora de dizer que passa.
    expect(reply([mood(0, 1)], [mood(1, 1), mood(6, 1), mood(5, 4)])).toBeNull();
    expect(reply([mood(0, 1)], [mood(6, 1), mood(5, 4), crisis(5)])).toBeNull();
  });

  it('says nothing about today when what was told is from another day', () => {
    expect(reply([sleep(2, 3)], [sleep(3, 1)])).toBeNull();
  });
});
