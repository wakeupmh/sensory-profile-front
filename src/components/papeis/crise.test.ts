import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { durationNote, formatTimer, minutesSince, splitLines } from './crise';

const t = (key: string, opts?: Record<string, unknown>) => i18n.t(key, opts) as string;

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

describe('durationNote', () => {
  it('escreve a duração no plural certo', () => {
    expect(durationNote(t, 1)).toBe('Durou cerca de 1 minuto.');
    expect(durationNote(t, 4)).toBe('Durou cerca de 4 minutos.');
  });
});
