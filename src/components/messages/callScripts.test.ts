import { describe, expect, it } from 'vitest';
import { renderCallScript, type RawCallScript } from './callScripts';

const raw: RawCallScript = {
  bring: ['Nome de [[child]]', 'Carteirinha do plano', 'Laudo, se tiver'],
  say: 'Oi, tudo bem?\nEstou ligando sobre [[child]].',
  questions: [
    { ask: 'Qual é o prazo?', answer: 'Quero saber quando fica pronto.' },
    { ask: 'Precisa de consulta?', answer: 'Se for sobre [[child]], quais dias?' },
    { ask: 'Motivo?', answer: '[[school]]' },
  ],
};
const beforeHangUp = ['Peça o protocolo.', 'Anote o nome de quem atendeu.'];

describe('renderCallScript', () => {
  it('preenche o roteiro com os dados da criança', () => {
    const s = renderCallScript(raw, beforeHangUp, { child: 'Lucas' });
    expect(s.bring).toEqual(['Nome de Lucas', 'Carteirinha do plano', 'Laudo, se tiver']);
    expect(s.say).toBe('Oi, tudo bem?\nEstou ligando sobre Lucas.');
    expect(s.pairs).toEqual([
      { ask: 'Qual é o prazo?', answer: 'Quero saber quando fica pronto.' },
      { ask: 'Precisa de consulta?', answer: 'Se for sobre Lucas, quais dias?' },
    ]);
    expect(s.beforeHangUp).toEqual(beforeHangUp);
  });

  it('sem a criança, tira os itens e frases que dependem dela, sem deixar marcador', () => {
    const s = renderCallScript(raw, beforeHangUp, { child: null });
    expect(s.bring).toEqual(['Carteirinha do plano', 'Laudo, se tiver']);
    expect(s.say).toBe('Oi, tudo bem?');
    expect(s.pairs.map((p) => p.ask)).toEqual(['Qual é o prazo?']);
    const all = JSON.stringify(s);
    expect(all).not.toContain('[[');
    expect(all).not.toContain('undefined');
  });

  it('pergunta que depende de dado faltando some junto com a resposta', () => {
    const s = renderCallScript(raw, beforeHangUp, { child: 'Ana' });
    expect(s.pairs.find((p) => p.ask === 'Motivo?')).toBeUndefined();
  });
});
