import { describe, expect, it } from 'vitest';
import { parseVisitNotes, returnDateFromDuration, toLocalISODate } from './afterVisit';

// 14 de dezembro de 2026, fuso local: datas previsíveis.
const TODAY = new Date(2026, 11, 14, 10, 0);
const MEDS = [
  { id: 'm1', name: 'Risperidona' },
  { id: 'm2', name: 'Melatonina' },
];

describe('parseVisitNotes', () => {
  it('lê "retorno em 3 meses" como retorno com data calculada', () => {
    const [s] = parseVisitNotes('Retorno em 3 meses.', MEDS, TODAY);
    expect(s).toMatchObject({ kind: 'return', date: '2027-03-14', checked: true });
  });

  it('conta o retorno a partir do dia da consulta, não de hoje', () => {
    const visit = new Date(2026, 11, 1, 9, 0);
    const [s] = parseVisitNotes('Retorno em 3 meses.', MEDS, TODAY, visit);
    expect(s).toMatchObject({ kind: 'return', date: '2027-03-01' });
  });

  it('lê "voltar em 2 semanas" e "voltar em 10/03" como retorno', () => {
    const weeks = parseVisitNotes('Voltar em 2 semanas', MEDS, TODAY);
    expect(weeks[0]).toMatchObject({ kind: 'return', date: '2026-12-28' });
    const dayMonth = parseVisitNotes('Voltar em 10/03', MEDS, TODAY);
    expect(dayMonth[0]).toMatchObject({ kind: 'return', date: '2027-03-10' });
  });

  it('aceita número por extenso e sem acento ("três meses")', () => {
    const [s] = parseVisitNotes('Retorno em três meses', MEDS, TODAY);
    expect(s).toMatchObject({ kind: 'return', date: '2027-03-14' });
  });

  it('sugere troca de remédio com o nome do remédio ativo e a dose citada', () => {
    const [s] = parseVisitNotes('Aumentar a risperidona para 1 mg', MEDS, TODAY);
    expect(s).toMatchObject({
      kind: 'medication',
      medicationId: 'm1',
      medicationName: 'Risperidona',
      suggestedDose: '1 mg',
      checked: true,
    });
  });

  it('não sugere troca quando o remédio não está entre os ativos', () => {
    const [s] = parseVisitNotes('Começar Clonazepam 2 mg', MEDS, TODAY);
    expect(s.kind).toBe('other');
  });

  it('sugere exame para "fazer hemograma" com lembrete em uma semana', () => {
    const [s] = parseVisitNotes('Fazer hemograma', MEDS, TODAY);
    expect(s).toMatchObject({ kind: 'exam', date: '2026-12-21', text: 'Fazer hemograma' });
  });

  it('reconhece eletroencefalograma e ressonância', () => {
    const found = parseVisitNotes('Pedir eletroencefalograma. Fazer ressonância.', MEDS, TODAY);
    expect(found.map((s) => s.kind)).toEqual(['exam', 'exam']);
  });

  it('usa "outro" para frases com precisa/tem que/deve sem outro tipo', () => {
    const [s] = parseVisitNotes('Ela precisa levar o laudo à escola', MEDS, TODAY);
    expect(s.kind).toBe('other');
  });

  it('ignora frases sem pedido', () => {
    expect(parseVisitNotes('Ela está bem e dormiu melhor.', MEDS, TODAY)).toEqual([]);
  });

  it('não separa a dose decimal ("1.5 mg") em duas frases', () => {
    const [s] = parseVisitNotes('Diminuir a risperidona para 1.5 mg', MEDS, TODAY);
    expect(s).toMatchObject({ kind: 'medication', suggestedDose: '1.5 mg' });
  });

  it('gera ids estáveis e únicos por frase', () => {
    const list = parseVisitNotes('Fazer hemograma. Precisa levar o laudo.', MEDS, TODAY);
    expect(new Set(list.map((s) => s.id)).size).toBe(list.length);
  });
});

describe('returnDateFromDuration', () => {
  it('segura o dia do mês quando o mês de destino é mais curto', () => {
    expect(returnDateFromDuration('em 1 mes', new Date(2027, 0, 31))).toBe('2027-02-28');
  });

  it('devolve null sem prazo', () => {
    expect(returnDateFromDuration('sem data', TODAY)).toBeNull();
  });
});

describe('toLocalISODate', () => {
  it('formata pela data local, sem voltar um dia por causa do UTC', () => {
    expect(toLocalISODate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
});
