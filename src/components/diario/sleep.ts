import type { TFunction } from 'i18next';
import i18n, { normalizeSupportedLanguage } from '../../i18n';
import type { DailyLog, SleepData } from '../../types/logs';

export const SLEEP_WINDOW_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTES_PER_DAY = 24 * 60;
/** Horários antes do meio-dia são lidos como da madrugada seguinte (00:30 vem depois de 23:30). */
const NOON_MINUTES = 12 * 60;

export interface SleepSummary {
  /** Quantas noites distintas entram no resumo (no máximo uma por noite). */
  nights: number;
  bedtimeMedian: string | null;
  waketimeMedian: string | null;
  /** Média de acordares por noite, com uma casa decimal. */
  avgWakings: number | null;
  quality: Record<1 | 2 | 3, number>;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Início da janela: o instante de 14 dias atrás, em ISO. Usado no filtro da API. */
export function sleepWindowFrom(now: Date): string {
  return new Date(now.getTime() - SLEEP_WINDOW_DAYS * DAY_MS).toISOString();
}

function parseClock(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatClock(minutes: number): string {
  const wrapped = ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${pad(Math.floor(wrapped / 60))}:${pad(wrapped % 60)}`;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Noite a que o registro pertence, pelo calendário local.
 * Um registro feito antes do meio-dia (00:30, 07:00) é da noite que começou na
 * véspera, então a chave é o dia anterior. Assim a hora de deitar e a de
 * acordar de uma mesma noite caem no mesmo grupo.
 */
function nightKey(date: Date): string {
  const night = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (date.getHours() * 60 + date.getMinutes() < NOON_MINUTES) {
    night.setDate(night.getDate() - 1);
  }
  return `${night.getFullYear()}-${pad(night.getMonth() + 1)}-${pad(night.getDate())}`;
}

/**
 * Resume os registros de sono das últimas duas semanas.
 * Fica com um único registro por noite: o mais recente.
 */
export function summarizeSleep(logs: DailyLog[], now: Date): SleepSummary {
  const end = now.getTime();
  const start = end - SLEEP_WINDOW_DAYS * DAY_MS;

  const newestByNight = new Map<string, { at: number; data: SleepData }>();
  for (const log of logs) {
    if (log.logType !== 'sleep') continue;
    const at = Date.parse(log.occurredAt);
    if (Number.isNaN(at) || at < start || at > end) continue;
    const key = nightKey(new Date(at));
    const previous = newestByNight.get(key);
    if (!previous || at > previous.at) {
      newestByNight.set(key, { at, data: (log.data ?? {}) as SleepData });
    }
  }

  const nights = [...newestByNight.values()].map((entry) => entry.data);

  const bedtimes = nights
    .map((data) => parseClock(data.bedtime))
    .filter((value): value is number => value !== null)
    .map((value) => (value < NOON_MINUTES ? value + MINUTES_PER_DAY : value));
  const waketimes = nights
    .map((data) => parseClock(data.waketime))
    .filter((value): value is number => value !== null);
  const wakings = nights
    .map((data) => data.wakings)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));

  const bedMedian = median(bedtimes);
  const wakeMedian = median(waketimes);
  const wakingsAverage = wakings.length > 0
    ? Math.round((wakings.reduce((sum, value) => sum + value, 0) / wakings.length) * 10) / 10
    : null;

  const quality: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
  for (const data of nights) {
    if (data.quality === 1 || data.quality === 2 || data.quality === 3) quality[data.quality] += 1;
  }

  return {
    nights: nights.length,
    bedtimeMedian: bedMedian === null ? null : formatClock(bedMedian),
    waketimeMedian: wakeMedian === null ? null : formatClock(wakeMedian),
    avgWakings: wakingsAverage,
    quality,
  };
}

function formatDecimal(value: number): string {
  const locale = normalizeSupportedLanguage(i18n.language);
  return value.toLocaleString(locale, { maximumFractionDigits: 1 });
}

/** Texto curto, em texto puro, para mandar à consulta. */
export function sleepSummaryText(summary: SleepSummary, t: TFunction): string {
  const none = t('diarioExtras.sleep.noTime');
  const qualityParts = ([3, 2, 1] as const).map(
    (level) => `${t(`diarioExtras.sleep.quality${level}`)} ${summary.quality[level]}`,
  );
  const lines = [
    t('diarioExtras.sleep.shareTitle'),
    t('diarioExtras.sleep.nightsLogged', { count: summary.nights }),
    `${t('diarioExtras.sleep.shareBedtime')}: ${summary.bedtimeMedian ?? none}`,
    `${t('diarioExtras.sleep.shareWaketime')}: ${summary.waketimeMedian ?? none}`,
    `${t('diarioExtras.sleep.shareWakings')}: ${summary.avgWakings === null ? none : formatDecimal(summary.avgWakings)}`,
    `${t('diarioExtras.sleep.shareQuality')}: ${qualityParts.join(' · ')}`,
    '',
    t('diarioExtras.sleep.shareFooter'),
  ];
  return lines.join('\n');
}
