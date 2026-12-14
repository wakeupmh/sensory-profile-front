import { describe, expect, it } from 'vitest';
import { renderTemplate, unfilledMarkers } from './template';
import { ageInYears, buildMessageValues, firstNameOf, latestCrisisDate, localIsoDate, toTemplateValues } from './messageValues';
import type { DailyLog } from '../../types/logs';

describe('renderTemplate', () => {
  it('preenche os marcadores com os valores', () => {
    expect(renderTemplate('Oi, [[child]].', { child: 'Lucas' })).toBe('Oi, Lucas.');
  });

  it('remove a linha inteira quando um dado falta, sem deixar marcador nem "undefined"', () => {
    const out = renderTemplate('Oi, [[child]].\nRemédios em uso: [[meds]].\nObrigado.', { child: 'Lucas' });
    expect(out).toBe('Oi, Lucas.\nObrigado.');
    expect(out).not.toContain('undefined');
    expect(unfilledMarkers(out)).toEqual([]);
  });

  it('trata valor vazio ou só espaço como ausente', () => {
    expect(renderTemplate('A\n[[school]]\nB', { school: '   ' })).toBe('A\nB');
    expect(renderTemplate('A\n[[school]]\nB', { school: null })).toBe('A\nB');
  });

  it('não mexe em chaves {{ }} do i18next e colapsa linhas em branco extras', () => {
    expect(renderTemplate('x\n\n\n\n[[child]]\n', { child: 'Ana' })).toBe('x\n\nAna');
  });
});

describe('buildMessageValues', () => {
  const fmt = {
    ageYears: (y: number) => `Idade: ${y}`,
    medsLine: (l: string) => `Remédios: ${l}.`,
    diagnosesLine: (l: string) => `Diagnósticos: ${l}.`,
    lastCrisisLine: (d: string) => `Última crise: ${d}.`,
    schoolName: (n: string) => `Escola: ${n}.`,
    triggersLine: (t: string) => `Incomoda: ${t}.`,
    calmingLine: (t: string) => `Ajuda: ${t}.`,
    formatDate: (iso: string) => iso.slice(0, 10).split('-').reverse().join('/'),
  };
  const today = new Date(2026, 11, 14);

  it('sem nenhum dado extra, só o primeiro nome aparece; o resto é nulo', () => {
    const v = buildMessageValues(
      { child: { name: 'Lucas Silva', birthDate: '2019-03-10', sensoryTriggers: null, calmingStrategies: null }, medications: [], comorbidities: [], educationPlans: [], crisisLogs: [] },
      fmt,
      today,
    );
    expect(v).toEqual({ child: 'Lucas', age: 'Idade: 7', school: null, meds: null, diagnoses: null, lastCrisis: null, triggers: null, calming: null });
  });

  it('usa só remédios ativos, o diagnóstico e o plano escolar mais recente', () => {
    const v = buildMessageValues(
      {
        child: { name: 'Sofia', birthDate: '2020-01-01', sensoryTriggers: 'secador', calmingStrategies: ' peso ' },
        medications: [
          { name: 'Risperidona', dosage: '0,5 mg', active: true } as never,
          { name: 'Antigo', dosage: null, active: false } as never,
        ],
        comorbidities: [{ conditionName: 'TEA' } as never, { conditionName: 'TDAH' } as never],
        educationPlans: [
          { schoolName: 'Escola antiga', startDate: '2024-02-01' } as never,
          { schoolName: 'Colégio Azul', startDate: '2026-02-01' } as never,
        ],
        crisisLogs: [],
      },
      fmt,
      today,
    );
    expect(v.meds).toBe('Remédios: Risperidona 0,5 mg.');
    expect(v.diagnoses).toBe('Diagnósticos: TEA, TDAH.');
    expect(v.school).toBe('Escola: Colégio Azul.');
    expect(v.triggers).toBe('Incomoda: secador.');
    expect(v.calming).toBe('Ajuda: peso.');
    expect(toTemplateValues(v).child).toBe('Sofia');
  });
});

describe('ageInYears and names', () => {
  it('conta anos completos e respeita o aniversário', () => {
    expect(ageInYears('2019-03-10', new Date(2026, 11, 14))).toBe(7);
    expect(ageInYears('2019-03-10', new Date(2026, 2, 9))).toBe(6);
    expect(ageInYears('2019-03-10', new Date(2026, 2, 10))).toBe(7);
  });

  it('devolve nulo para data faltando, inválida ou futura', () => {
    expect(ageInYears(null)).toBeNull();
    expect(ageInYears('não é data')).toBeNull();
    expect(ageInYears('2030-01-01', new Date(2026, 0, 1))).toBeNull();
  });

  it('pega só o primeiro nome e ignora espaços sobrando', () => {
    expect(firstNameOf('  Maria   Clara ')).toBe('Maria');
    expect(firstNameOf('')).toBeNull();
  });

  it('formata a data de hoje como YYYY-MM-DD local', () => {
    expect(localIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('latestCrisisDate', () => {
  const log = (over: Partial<DailyLog>): DailyLog =>
    ({ id: 'x', childId: 'c', logType: 'abc', occurredAt: '2026-01-01T10:00:00Z', data: { antecedent: 'a', behavior: 'Crise', consequence: 'c' }, createdAt: '', updatedAt: '', ...over }) as DailyLog;

  it('pega o registro de crise mais recente, em pt-BR ou en-US', () => {
    const logs = [
      log({ occurredAt: '2026-01-01T10:00:00Z' }),
      log({ occurredAt: '2026-03-05T10:00:00Z', data: { antecedent: 'a', behavior: 'Meltdown', consequence: 'c' } as never }),
      log({ occurredAt: '2026-06-01T10:00:00Z', logType: 'sleep' }),
      log({ occurredAt: '2026-07-01T10:00:00Z', data: { antecedent: 'a', behavior: 'Birra', consequence: 'c' } as never }),
    ];
    expect(latestCrisisDate(logs)).toBe('2026-03-05T10:00:00Z');
  });

  it('nulo sem registros de crise', () => {
    expect(latestCrisisDate([])).toBeNull();
  });
});
