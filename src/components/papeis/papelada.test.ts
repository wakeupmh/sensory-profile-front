import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import {
  buildPaperworkTimeline,
  civilDate,
  daysUntil,
  nextStep,
  sourceHref,
  type PaperworkItem,
} from './papelada';

const TODAY = new Date(2026, 11, 14, 10, 0, 0); // 14/12/2026, hora local

const item = (overrides: Partial<PaperworkItem>): PaperworkItem => ({
  id: 'x', source: 'document', title: 'Documento', childId: 'c1', childName: 'Lia', date: '2026-12-20', ...overrides,
});

describe('civilDate', () => {
  it('mantém a data de um valor YYYY-MM-DD sem deslocar o dia', () => {
    expect(civilDate('2026-12-20')).toBe('2026-12-20');
    expect(civilDate('2026-12-20T00:00:00Z')).toBe('2026-12-20');
  });
});

describe('daysUntil', () => {
  it('conta dias de calendário, com sinal', () => {
    expect(daysUntil('2026-12-14', TODAY)).toBe(0);
    expect(daysUntil('2026-12-20', TODAY)).toBe(6);
    expect(daysUntil('2026-12-01', TODAY)).toBe(-13);
  });
});

describe('buildPaperworkTimeline', () => {
  it('separa vencido, próximos 30 dias e mais adiante, cada grupo por data', () => {
    const timeline = buildPaperworkTimeline([
      item({ id: 'later', date: '2027-03-01' }),
      item({ id: 'soon-late', date: '2027-01-10' }),
      item({ id: 'soon', date: '2026-12-20' }),
      item({ id: 'overdue-old', date: '2026-11-01' }),
      item({ id: 'overdue-new', date: '2026-12-13' }),
      item({ id: 'today', date: '2026-12-14' }),
    ], TODAY);

    expect(timeline.overdue.map((e) => e.id)).toEqual(['overdue-old', 'overdue-new']);
    expect(timeline.soon.map((e) => e.id)).toEqual(['today', 'soon', 'soon-late']);
    expect(timeline.later.map((e) => e.id)).toEqual(['later']);
    expect(timeline.overdue[1].daysLeft).toBe(-1);
    expect(timeline.soon[0].group).toBe('soon');
  });

  it('exatamente 30 dias ainda é "próximos 30 dias"; 31 já é "mais adiante"', () => {
    const timeline = buildPaperworkTimeline([
      item({ id: 'd30', date: '2027-01-13' }),
      item({ id: 'd31', date: '2027-01-14' }),
    ], TODAY);
    expect(timeline.soon.map((e) => e.id)).toEqual(['d30']);
    expect(timeline.later.map((e) => e.id)).toEqual(['d31']);
  });

  it('sem itens, os três grupos vêm vazios', () => {
    expect(buildPaperworkTimeline([], TODAY)).toEqual({ overdue: [], soon: [], later: [] });
  });
});

describe('nextStep', () => {
  it.each([
    ['Receita de risperidona', 'document', 'receita'],
    ['Laudo neuropediatra', 'document', 'laudo'],
    ['Carteira CIPTEA', 'document', 'ciptea'],
    ['Relatório da terapia', 'document', 'relatorio'],
    ['Relatorio da fono', 'document', 'relatorio'],
    ['Risperidona', 'medication', 'medicacao'],
    ['Foto', 'document', 'generico'],
  ] as const)('%s (%s) → %s', (title, source, key) => {
    expect(nextStep({ title, source })).toBe(key);
  });

  it('cada chave tem texto nos dois idiomas, sem exclamação e sem citar lei', async () => {
    const keys = ['receita', 'laudo', 'ciptea', 'relatorio', 'medicacao', 'generico'] as const;
    for (const lang of ['pt-BR', 'en-US']) {
      await i18n.changeLanguage(lang);
      for (const key of keys) {
        const text = i18n.t(`papeis.papelada.next.${key}`);
        expect(text).not.toContain('!');
        expect(text).not.toMatch(/lei|art\.|prazo legal/i);
      }
    }
    await i18n.changeLanguage('pt-BR');
  });
});

describe('sourceHref', () => {
  it('leva documentos para /documents e remédios para /medical, com a criança', () => {
    expect(sourceHref({ source: 'document', childId: 'c 1' })).toBe('/documents?childId=c%201');
    expect(sourceHref({ source: 'medication', childId: 'c1' })).toBe('/medical?childId=c1');
  });
});
