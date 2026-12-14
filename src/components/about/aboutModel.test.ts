import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { EMPTY_ABOUT } from '../../types/about';
import { addItem, hasContent, pendingSuggestions, removeItem, suggestionText } from './aboutModel';

const t = i18n.getFixedT('pt-BR');

describe('aboutModel', () => {
  it('sugestão do perfil sensorial vira frase na voz da criança', () => {
    expect(suggestionText({ section: 'bothers', source: 'sensory_profile', key: 'about.suggest.sensory.auditory' }, t))
      .toBe('Barulho alto me incomoda');
  });

  it('aceitar uma sugestão a tira da lista; repetida não entra de novo', () => {
    const sugs = [
      { section: 'bothers' as const, source: 'sensory_profile' as const, key: 'about.suggest.sensory.auditory' },
      { section: 'calms' as const, source: 'care_notes' as const, text: 'Abraço apertado' },
    ];
    const one = addItem(EMPTY_ABOUT, 'bothers', 'Barulho alto me incomoda');
    expect(pendingSuggestions(one, sugs, t).map((s) => s.label)).toEqual(['Abraço apertado']);
    expect(addItem(one, 'bothers', '  barulho alto me incomoda ')).toBe(one);
  });

  it('remove por posição e sabe quando há conteúdo', () => {
    expect(hasContent(EMPTY_ABOUT)).toBe(false);
    const c = addItem(addItem(EMPTY_ABOUT, 'likes', 'Música'), 'likes', 'Balanço');
    expect(removeItem(c, 'likes', 0).likes).toEqual(['Balanço']);
    expect(hasContent(c)).toBe(true);
  });
});
