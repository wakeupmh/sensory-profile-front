/**
 * `new Date('2020-08-24')` é interpretado como meia-noite **UTC**; no Brasil
 * (UTC-3) isso volta um dia, para 23/08 local. Como o cálculo de idade compara
 * mês e dia, a criança aparece um ano mais velha na véspera do aniversário —
 * e o app fazia isso em três telas e não numa quarta, então a mesma criança
 * tinha idades diferentes dependendo de onde se olhava.
 *
 * Datas de nascimento são datas civis, não instantes: o parse tem que ser local.
 */
export function parseLocalDate(date: string): Date {
  return new Date(`${date.slice(0, 10)}T00:00:00`);
}

/** Idade em anos completos, a partir de uma data civil `YYYY-MM-DD`. */
export function calculateAgeYears(birthDate: string, now: Date = new Date()): number {
  const birth = parseLocalDate(birthDate);
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age;
}

/** Idade em meses completos, a partir de uma data civil `YYYY-MM-DD`. */
export function calculateAgeMonths(birthDate?: string | null, now: Date = new Date()): number | null {
  if (!birthDate) return null;
  const birth = parseLocalDate(birthDate);
  if (Number.isNaN(birth.getTime())) return null;
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  return Math.max(0, months);
}

/** Hoje como data civil `YYYY-MM-DD` no fuso do aparelho (não em UTC). */
export function todayLocal(now: Date = new Date()): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/**
 * Dia de calendário guardado como meia-noite UTC (o `dueAt` dos lembretes,
 * lido assim também pelo .ics). Formatar em hora local mostraria, a oeste de
 * UTC, o dia anterior.
 */
export function formatUtcDay(iso: string, lang: string): string {
  return new Date(iso).toLocaleDateString(lang, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
}

/** Formata uma data civil `YYYY-MM-DD` no fuso local (sem deslocar um dia a oeste de UTC). */
export function formatLocalDate(isoDate: string, lang: string, options?: Intl.DateTimeFormatOptions): string {
  return parseLocalDate(isoDate).toLocaleDateString(lang, options);
}

/** Formata um timestamp ISO com data e hora locais. */
export function formatDateTime(
  iso: string,
  lang: string,
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  },
): string {
  return new Date(iso).toLocaleString(lang, options);
}

/** Formata um timestamp ISO apenas com a data local. */
export function formatShortDate(
  iso: string,
  lang: string,
  options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' },
): string {
  return new Date(iso).toLocaleDateString(lang, options);
}
