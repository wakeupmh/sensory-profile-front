import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import type { HandoffItem } from '../../types/handoff';
import { handoffItemText, handoffPlainText, relativeTime } from './handoffText';

const t = i18n.getFixedT('pt-BR');
const item = (key: string, params: HandoffItem['params'] = {}, kind: HandoffItem['kind'] = 'note'): HandoffItem => ({ kind, key, params });

describe('handoffItemText', () => {
  it('sono: noite, soneca e despertares', () => {
    expect(handoffItemText(item('handoff.item.sleep.night', { bedtime: '20:30', waketime: '07:00' }, 'sleep'), t))
      .toBe('Dormiu às 20:30 e acordou às 07:00');
    expect(handoffItemText(item('handoff.item.sleep.nap', {}, 'sleep'), t)).toBe('Soneca');
    expect(handoffItemText(item('handoff.item.sleep.wakings', { count: 2 }, 'sleep'), t)).toBe('Acordou 2 vez(es) à noite');
  });

  it('refeição: nome do momento e o que comeu ou recusou', () => {
    expect(handoffItemText(item('handoff.item.meal', { meal: 'almoco' }, 'meal'), t)).toBe('Almoço.');
    expect(handoffItemText(item('handoff.item.meal', { meal: 'almoco', accepted: 'arroz, feijão', refused: 'brócolis' }, 'meal'), t))
      .toBe('Almoço: comeu arroz, feijão; recusou brócolis.');
    expect(handoffItemText(item('handoff.item.meal', { meal: 'none', refused: 'leite' }, 'meal'), t))
      .toBe('Refeição: recusou leite.');
  });

  it('refeição com momento desconhecido cai em "Refeição", sem vazar o valor bruto', () => {
    expect(handoffItemText(item('handoff.item.meal', { meal: 'ceia' }, 'meal'), t)).toBe('Refeição.');
  });

  it('humor com rótulo e com etiquetas; nível fora da faixa mostra o número', () => {
    expect(handoffItemText(item('handoff.item.mood', { level: 2 }, 'mood'), t)).toBe('Humor difícil');
    expect(handoffItemText(item('handoff.item.mood', { level: 2, tags: 'cansado' }, 'mood'), t)).toBe('Humor difícil (cansado)');
    expect(handoffItemText(item('handoff.item.mood', { level: 9 }, 'mood'), t)).toBe('Humor 9');
  });

  it('comportamento com e sem intensidade', () => {
    expect(handoffItemText(item('handoff.item.behavior', { behavior: 'Gritou' }, 'behavior'), t)).toBe('Crise: Gritou');
    expect(handoffItemText(item('handoff.item.behavior', { behavior: 'Gritou', intensity: 3 }, 'behavior'), t))
      .toBe('Crise (intensidade 3): Gritou');
  });

  it('remédio sem dose: só o nome', () => {
    expect(handoffItemText(item('handoff.item.medication', { name: 'Ritalina' }, 'medication'), t)).toBe('Remédio: Ritalina');
  });

  it('remédio com dose: nome e dose entre parênteses', () => {
    expect(handoffItemText(item('handoff.item.medication', { name: 'Ritalina', dosage: '10mg' }, 'medication'), t))
      .toBe('Remédio: Ritalina (10mg)');
  });

  it('anotação', () => {
    expect(handoffItemText(item('handoff.item.note', { text: 'Ficou agitado' }), t)).toBe('Anotação: Ficou agitado');
  });
});

describe('relativeTime', () => {
  const now = new Date('2026-12-14T18:00:00Z');
  it('usa o intervalo certo para minutos, horas e dias', () => {
    expect(relativeTime('2026-12-14T17:59:30Z', now, 'pt-BR')).toBe('agora');
    expect(relativeTime('2026-12-14T16:00:00Z', now, 'pt-BR')).toBe('há 2 horas');
    expect(relativeTime('2026-12-13T18:00:00Z', now, 'pt-BR')).toBe('ontem');
  });
});

describe('handoffPlainText', () => {
  it('monta o texto simples com o primeiro nome e sem formatação', () => {
    const text = handoffPlainText({
      t,
      name: 'Ana',
      items: [item('handoff.item.mood', { level: 2 }, 'mood'), item('handoff.item.sleep.nap', {}, 'sleep')],
      note: 'Ficou agitado depois do parquinho',
      sinceText: '15:30',
    });
    expect(text).toBe(
      [
        'Ana: turno passado',
        'Desde 15:30',
        '- Humor difícil',
        '- Soneca',
        'Recado: Ficou agitado depois do parquinho',
      ].join('\n'),
    );
  });
});
