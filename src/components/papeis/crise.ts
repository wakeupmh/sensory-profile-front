import type { AbcData } from '../../types/logs';
import { normalizeForMatch } from './text';

/** Dados do registro de crise: o ABC, mais a duração e o que ajudou (campos próprios do app). */
export type CrisisLogData = AbcData & { durationMinutes?: number; helped?: string[] };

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

/** Chave de comparação: sem acento, sem maiúscula, espaços colapsados. */
export function strategyKey(text: string): string {
  return normalizeForMatch(text).replace(/\s+/g, ' ').trim();
}

/**
 * Estratégias que mais ajudaram em crises passadas vêm primeiro. Cada crise conta
 * uma vez por estratégia. Empates mantêm a ordem do perfil.
 */
export function rankStrategies(strategies: string[], pastHelped: string[][]): string[] {
  const counts = new Map<string, number>();
  for (const entry of pastHelped) {
    const seen = new Set<string>();
    for (const item of entry) {
      if (typeof item !== 'string') continue;
      const key = strategyKey(item);
      if (key && !seen.has(key)) {
        seen.add(key);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }
  return strategies
    .map((text, index) => ({ text, index, count: counts.get(strategyKey(text)) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.index - b.index)
    .map((item) => item.text);
}

/**
 * Lê `data.helped` de cada registro de crise passado. Dado ausente ou torto é ignorado;
 * dentro de cada lista só entram textos.
 */
export function pastHelpedFrom(logs: unknown[]): string[][] {
  const out: string[][] = [];
  for (const log of logs) {
    if (!log || typeof log !== 'object') continue;
    const data = (log as { data?: unknown }).data;
    if (!data || typeof data !== 'object') continue;
    const helped = (data as { helped?: unknown }).helped;
    if (!Array.isArray(helped)) continue;
    out.push(helped.filter((item): item is string => typeof item === 'string'));
  }
  return out;
}

/** Limites do campo `helped` do registro: até 10 itens, cada um com até 200 caracteres. */
export const HELPED_MAX_ITEMS = 10;
export const HELPED_MAX_LENGTH = 200;

/** Monta a lista de "o que ajudou" para o registro: sem vazios, sem repetição, dentro dos limites. */
export function helpedForSave(items: string[]): string[] {
  const out: string[] = [];
  for (const raw of items) {
    const text = raw.trim().slice(0, HELPED_MAX_LENGTH).trim();
    if (text && !out.includes(text)) out.push(text);
    if (out.length >= HELPED_MAX_ITEMS) break;
  }
  return out;
}

/** Próximo cartão do baralho; volta ao primeiro depois do último. */
export function nextIndex(index: number, total: number): number {
  return total > 0 ? (index + 1) % total : 0;
}

/**
 * Marca de 5 em 5 minutos (5, 10, 15…) já alcançada, ou 0 antes de 5 minutos.
 * Quem anuncia só age quando esta marca sobe, então no máximo um anúncio a cada 5 minutos.
 */
export function fiveMinuteMark(elapsedMs: number): number {
  const minutes = Math.floor(Math.max(0, elapsedMs) / 60_000);
  return minutes >= 5 ? Math.floor(minutes / 5) * 5 : 0;
}
