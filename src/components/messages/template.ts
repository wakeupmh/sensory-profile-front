/**
 * Preenchimento de textos prontos.
 *
 * Marcadores são `[[nome]]` (e não `{{nome}}`) de propósito: o i18next não
 * mexe neles, então o texto chega cru e a linha pode ser descartada quando o
 * dado não existe. Sem isso, a mensagem sairia com "undefined" ou com
 * marcadores soltos.
 *
 * Regra: uma linha que use um marcador sem valor some inteira. Assim a frase
 * "Remédios em uso: …" não aparece vazia quando a criança não tem remédio
 * cadastrado, e o resto do texto continua igual.
 */

export type TemplateValues = Partial<Record<string, string | null | undefined>>;

const MARKER = /\[\[\s*([a-zA-Z0-9_]+)\s*\]\]/g;

export function renderTemplate(raw: string, values: TemplateValues): string {
  const kept = raw
    .split('\n')
    .filter((line) => {
      for (const m of line.matchAll(MARKER)) {
        const v = values[m[1]];
        if (v === null || v === undefined || v.trim() === '') return false;
      }
      return true;
    })
    .map((line) => line.replace(MARKER, (_, name: string) => values[name] ?? ''));

  return kept
    .join('\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Marcadores ainda não preenchidos (útil em teste e para depuração). */
export function unfilledMarkers(text: string): string[] {
  return [...text.matchAll(MARKER)].map((m) => m[1]);
}
