import type { TFunction } from 'i18next';
import { ABOUT_SECTIONS, type AboutContent, type AboutSection, type AboutSuggestion } from '../../types/about';

/** Texto que a sugestão vira na página: frase traduzida (perfil sensorial) ou o texto já registrado. */
export function suggestionText(s: AboutSuggestion, t: TFunction): string {
  if (s.key) return t(s.key);
  return s.text ?? '';
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function addItem(content: AboutContent, section: AboutSection, text: string): AboutContent {
  const value = text.trim();
  if (!value || content[section].some((x) => same(x, value))) return content;
  return { ...content, [section]: [...content[section], value.slice(0, 300)] };
}

export function removeItem(content: AboutContent, section: AboutSection, index: number): AboutContent {
  return { ...content, [section]: content[section].filter((_, i) => i !== index) };
}

/** Sugestões que ainda não estão na página (aceitar uma tira ela da lista). */
export function pendingSuggestions(
  content: AboutContent,
  suggestions: AboutSuggestion[],
  t: TFunction,
): Array<AboutSuggestion & { label: string }> {
  return suggestions
    .map((s) => ({ ...s, label: suggestionText(s, t) }))
    .filter((s) => s.label && !content[s.section].some((x) => same(x, s.label)));
}

export function hasContent(content: AboutContent): boolean {
  return content.intro.trim().length > 0 || ABOUT_SECTIONS.some((s) => content[s].length > 0);
}
