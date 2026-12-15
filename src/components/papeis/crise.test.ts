import { describe, expect, it } from 'vitest';
import {
  fiveMinuteMark,
  formatTimer,
  helpedForSave,
  minutesSince,
  nextIndex,
  pastHelpedFrom,
  rankStrategies,
  splitLines,
} from './crise';

describe('minutesSince', () => {
  const start = 1_000_000;
  it('arredonda para o minuto mais próximo, com no mínimo 1', () => {
    expect(minutesSince(start, start + 5_000)).toBe(1);
    expect(minutesSince(start, start + 89_000)).toBe(1);
    expect(minutesSince(start, start + 150_000)).toBe(3);
    expect(minutesSince(start, start + 20 * 60_000)).toBe(20);
  });
  it('relógio que volta não gera duração negativa', () => {
    expect(minutesSince(start, start - 10_000)).toBe(1);
  });
});

describe('formatTimer', () => {
  it('formata mm:ss e não vira hora', () => {
    expect(formatTimer(0)).toBe('00:00');
    expect(formatTimer(9_999)).toBe('00:09');
    expect(formatTimer(65_000)).toBe('01:05');
    expect(formatTimer(75 * 60_000 + 3_000)).toBe('75:03');
  });
});

describe('splitLines', () => {
  it('separa por linha e por ponto e vírgula, tirando marcadores e linhas vazias', () => {
    expect(splitLines('- Peso nos ombros\n• Luz baixa;\n\n  Música calma  ')).toEqual([
      'Peso nos ombros',
      'Luz baixa',
      'Música calma',
    ]);
  });
  it('vazio ou nulo vira lista vazia', () => {
    expect(splitLines(null)).toEqual([]);
    expect(splitLines('   ')).toEqual([]);
  });
});

describe('rankStrategies', () => {
  const profile = ['Peso nos ombros', 'Luz baixa', 'Música calma'];

  it('põe primeiro o que mais ajudou em crises passadas', () => {
    expect(rankStrategies(profile, [['Música calma'], ['Música calma', 'Luz baixa'], ['Música calma']])).toEqual([
      'Música calma',
      'Luz baixa',
      'Peso nos ombros',
    ]);
  });

  it('ignora acento e maiúscula ao casar', () => {
    expect(rankStrategies(['Musica Calma', 'Luz baixa'], [['  MÚSICA   calma ']])).toEqual(['Musica Calma', 'Luz baixa']);
  });

  it('empates e ausência de dados mantêm a ordem do perfil', () => {
    expect(rankStrategies(profile, [])).toEqual(profile);
    expect(rankStrategies(profile, [['Outra coisa']])).toEqual(profile);
  });

  it('a mesma crise conta uma vez por estratégia', () => {
    expect(rankStrategies(profile, [['Luz baixa', 'Luz baixa'], ['Música calma']])).toEqual([
      'Luz baixa',
      'Música calma',
      'Peso nos ombros',
    ]);
  });
});

describe('pastHelpedFrom', () => {
  it('lê data.helped e ignora o que vier torto', () => {
    expect(
      pastHelpedFrom([
        { data: { helped: ['Luz baixa', 42, null, 'Música'] } },
        { data: { helped: 'Luz baixa' } },
        { data: null },
        { data: {} },
        null,
        'lixo',
        { data: { helped: [] } },
      ]),
    ).toEqual([['Luz baixa', 'Música'], []]);
  });
});

describe('helpedForSave', () => {
  it('tira vazios e repetidos, corta texto longo e limita a 10 itens', () => {
    const long = 'x'.repeat(250);
    const out = helpedForSave(['  Luz  ', '', 'Luz', long, ...Array.from({ length: 12 }, (_, i) => `item ${i}`)]);
    expect(out).toHaveLength(10);
    expect(out[0]).toBe('Luz');
    expect(out[1]).toBe('x'.repeat(200));
  });
});

describe('nextIndex', () => {
  it('avança e volta ao início depois do último', () => {
    expect(nextIndex(0, 3)).toBe(1);
    expect(nextIndex(2, 3)).toBe(0);
    expect(nextIndex(0, 0)).toBe(0);
  });
});

describe('fiveMinuteMark', () => {
  it('é 0 antes de 5 minutos e sobe de 5 em 5', () => {
    expect(fiveMinuteMark(4 * 60_000 + 59_000)).toBe(0);
    expect(fiveMinuteMark(5 * 60_000)).toBe(5);
    expect(fiveMinuteMark(9 * 60_000)).toBe(5);
    expect(fiveMinuteMark(10 * 60_000)).toBe(10);
    expect(fiveMinuteMark(-5_000)).toBe(0);
  });
});
