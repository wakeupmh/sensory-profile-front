import { renderTemplate, type TemplateValues } from './template';

/** Forma crua de um roteiro, como está nos JSON (ainda com marcadores). */
export interface RawCallScript {
  bring: string[];
  say: string;
  questions: { ask: string; answer: string }[];
}

export interface RenderedCallScript {
  /** "Tenha em mãos" */
  bring: string[];
  /** "Diga" */
  say: string;
  /** "Vão perguntar" → "Responda" */
  pairs: { ask: string; answer: string }[];
  /** "Antes de desligar" */
  beforeHangUp: string[];
}

/**
 * Preenche um roteiro. Itens e frases com marcador sem valor saem; isso
 * evita que a frase "Diga" apareça com um nome vazio no meio.
 */
export function renderCallScript(
  raw: RawCallScript,
  beforeHangUp: string[],
  values: TemplateValues,
): RenderedCallScript {
  const line = (s: string) => renderTemplate(s, values);
  const present = (s: string) => {
    const out = line(s);
    return out.length > 0 ? out : null;
  };

  const bring = raw.bring.map(present).filter((s): s is string => s !== null);
  const say = raw.say
    .split('\n')
    .map(present)
    .filter((s): s is string => s !== null)
    .join('\n');
  const pairs = raw.questions
    .map((q) => ({ ask: line(q.ask), answer: line(q.answer) }))
    .filter((q) => q.ask.length > 0 && q.answer.length > 0);

  return {
    bring,
    say,
    pairs,
    beforeHangUp: beforeHangUp.map(present).filter((s): s is string => s !== null),
  };
}
