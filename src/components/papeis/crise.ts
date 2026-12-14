/** Minutos inteiros decorridos (arredondados), nunca menos de 1: "Durou cerca de 1 minuto". */
export function minutesSince(startMs: number, nowMs: number): number {
  const elapsed = Math.max(0, nowMs - startMs);
  return Math.max(1, Math.round(elapsed / 60_000));
}

/** mm:ss para o cronômetro. Passa de 59 minutos sem virar hora: 75:03. */
export function formatTimer(elapsedMs: number): string {
  const total = Math.max(0, Math.floor(elapsedMs / 1000));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/** Uma linha por item do texto livre do perfil; tira marcadores de lista e linhas vazias. */
export function splitLines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n|;/)
    .map((line) => line.trim().replace(/^[-*•·]+\s*/, '').trim())
    .filter((line) => line.length > 0);
}

/** Texto do registro: a duração entra nas notas, porque o registro de crise não tem campo próprio. */
export function durationNote(
  t: (key: string, opts?: Record<string, unknown>) => string,
  minutes: number,
): string {
  return t('papeis.crise.duration', { count: minutes });
}
