/** Minúsculas e sem acento, para casar palavras-chave ("Relatório" ≈ "relatorio"). */
export function normalizeForMatch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Casa a palavra inteira (com plural simples "s"): "pei" não casa com "peixe". */
export function containsKeyword(normalizedTitle: string, keyword: string): boolean {
  const pattern = new RegExp(`(^|[^a-z0-9])${normalizeForMatch(keyword)}s?(?![a-z0-9])`);
  return pattern.test(normalizedTitle);
}
