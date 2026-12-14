import { toLocalISODate } from '../medical/afterVisit';
import { containsKeyword, normalizeForMatch } from './text';

export type PaperworkSource = 'document' | 'medication';

/** Um item com data de validade (documento) ou fim (remédio em uso). */
export interface PaperworkItem {
  id: string;
  source: PaperworkSource;
  title: string;
  childId: string;
  childName: string;
  /** Data civil YYYY-MM-DD. */
  date: string;
}

export type PaperworkGroup = 'overdue' | 'soon' | 'later';

export interface TimelineEntry extends PaperworkItem {
  group: PaperworkGroup;
  daysLeft: number;
}

export interface PaperworkTimeline {
  overdue: TimelineEntry[];
  soon: TimelineEntry[];
  later: TimelineEntry[];
}

export const SOON_DAYS = 30;

/** Data civil de um valor do backend: "2026-12-20" ou um timestamp ISO (no fuso local). */
export function civilDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  return toLocalISODate(new Date(value));
}

function utcDay(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Dias de calendário de `today` até `date` (negativo: já passou). */
export function daysUntil(date: string, today: Date): number {
  return utcDay(civilDate(date)) - utcDay(toLocalISODate(today));
}

/** Agrupa por "vencido", "próximos 30 dias" e "mais adiante", cada grupo por data. */
export function buildPaperworkTimeline(items: readonly PaperworkItem[], today: Date): PaperworkTimeline {
  const timeline: PaperworkTimeline = { overdue: [], soon: [], later: [] };
  for (const item of items) {
    const date = civilDate(item.date);
    const daysLeft = daysUntil(date, today);
    const group: PaperworkGroup = daysLeft < 0 ? 'overdue' : daysLeft <= SOON_DAYS ? 'soon' : 'later';
    timeline[group].push({ ...item, date, group, daysLeft });
  }
  const byDate = (a: TimelineEntry, b: TimelineEntry) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title);
  timeline.overdue.sort(byDate);
  timeline.soon.sort(byDate);
  timeline.later.sort(byDate);
  return timeline;
}

/** Chave do próximo passo (o texto fica em papeis.papelada.next.<chave>). */
export type NextStepKey = 'receita' | 'laudo' | 'ciptea' | 'relatorio' | 'medicacao' | 'generico';

/** Próximo passo pelo título, sem acento. Sem palavra conhecida: "ver se precisa renovar". */
export function nextStep(item: Pick<PaperworkItem, 'title' | 'source'>): NextStepKey {
  const title = normalizeForMatch(item.title);
  if (containsKeyword(title, 'receita')) return 'receita';
  if (containsKeyword(title, 'laudo')) return 'laudo';
  if (containsKeyword(title, 'ciptea')) return 'ciptea';
  if (containsKeyword(title, 'relatorio')) return 'relatorio';
  if (item.source === 'medication') return 'medicacao';
  return 'generico';
}

/** Para onde o item leva: o documento ou o remédio, já com a criança escolhida. */
export function sourceHref(item: Pick<PaperworkItem, 'source' | 'childId'>): string {
  const childId = encodeURIComponent(item.childId);
  return item.source === 'medication' ? `/medical?childId=${childId}` : `/documents?childId=${childId}`;
}
