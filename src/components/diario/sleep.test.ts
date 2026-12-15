import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import type { DailyLog, SleepData } from '../../types/logs';
import { sleepSummaryText, summarizeSleep } from './sleep';

// "Agora" fixo, em horário local, para o filtro de 14 dias não depender do dia do teste.
const NOW = new Date(2026, 11, 15, 12, 0);

function sleepLog(day: number, hour: number, minute: number, data: SleepData, id = `${day}-${hour}-${minute}`): DailyLog {
  return {
    id,
    childId: 'c1',
    logType: 'sleep',
    occurredAt: new Date(2026, 11, day, hour, minute).toISOString(),
    data,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
}

describe('summarizeSleep', () => {
  it('une 23:30 e 00:30 na madrugada: a mediana da hora de deitar fica perto da meia-noite', () => {
    const logs = [
      sleepLog(10, 23, 30, { bedtime: '23:30', waketime: '06:30' }),
      // 00:30 do dia 12 é a madrugada da noite do dia 11, que é outra noite.
      sleepLog(12, 0, 30, { bedtime: '00:30', waketime: '07:00' }),
    ];
    const summary = summarizeSleep(logs, NOW);
    expect(summary.nights).toBe(2);
    expect(summary.bedtimeMedian).toBe('00:00');
    expect(summary.waketimeMedian).toBe('06:45');
  });

  it('a hora de acordar não dá volta no relógio: 06:00 e 08:00 têm mediana 07:00', () => {
    const logs = [
      sleepLog(10, 7, 0, { waketime: '06:00' }),
      sleepLog(11, 7, 0, { waketime: '08:00' }),
    ];
    expect(summarizeSleep(logs, NOW).waketimeMedian).toBe('07:00');
  });

  it('mantém um registro por noite: o mais recente', () => {
    const logs = [
      sleepLog(10, 7, 0, { wakings: 5, quality: 1 }),
      sleepLog(10, 9, 0, { wakings: 1, quality: 3 }), // mesma noite, mais recente
    ];
    const summary = summarizeSleep(logs, NOW);
    expect(summary.nights).toBe(1);
    expect(summary.avgWakings).toBe(1);
    expect(summary.quality).toEqual({ 1: 0, 2: 0, 3: 1 });
  });

  it('ignora registros fora dos últimos 14 dias', () => {
    const logs = [
      sleepLog(1, 7, 0, { wakings: 9, quality: 1 }), // 14 dias antes do agora, e mais
      sleepLog(2, 7, 0, { wakings: 2, quality: 2 }), // exatamente na fronteira, dentro da janela
      sleepLog(14, 7, 0, { wakings: 0, quality: 3 }),
    ];
    const summary = summarizeSleep(logs, NOW);
    expect(summary.nights).toBe(2);
    expect(summary.avgWakings).toBe(1);
    expect(summary.quality).toEqual({ 1: 0, 2: 1, 3: 1 });
  });

  it('ignora registros que não são de sono', () => {
    const food: DailyLog = { ...sleepLog(14, 7, 0, {}), logType: 'food' };
    expect(summarizeSleep([food], NOW).nights).toBe(0);
  });

  it('calcula a média de acordares com uma casa decimal', () => {
    const logs = [
      sleepLog(10, 7, 0, { wakings: 1 }),
      sleepLog(11, 7, 0, { wakings: 2 }),
      sleepLog(12, 7, 0, { wakings: 2 }),
    ];
    expect(summarizeSleep(logs, NOW).avgWakings).toBe(1.7);
  });

  it('sem registros devolve tudo vazio', () => {
    expect(summarizeSleep([], NOW)).toEqual({
      nights: 0,
      bedtimeMedian: null,
      waketimeMedian: null,
      avgWakings: null,
      quality: { 1: 0, 2: 0, 3: 0 },
    });
  });
});

describe('sleepSummaryText', () => {
  it('monta um texto curto com as noites e os horários', () => {
    const summary = summarizeSleep([sleepLog(10, 21, 30, { bedtime: '21:30', waketime: '06:45', wakings: 1, quality: 3 })], NOW);
    const text = sleepSummaryText(summary, i18n.t);
    expect(text).toContain('1 noite anotada');
    expect(text).toContain('21:30');
    expect(text).toContain('06:45');
    expect(text).toContain('Boa 1');
  });
});
