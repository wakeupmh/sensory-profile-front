import { dateOnlyFromISOString } from './ics';

/**
 * Um lembrete é um dia, ou um dia com hora.
 *
 * Só o dia: `dueAt` é a meia-noite UTC daquele dia, e se lê em UTC. Com hora
 * (`hasTime`): `dueAt` é um instante, se lê na hora local, e o aparelho avisa
 * naquele minuto. Quem cria ou mostra lembrete passa por aqui.
 */
export interface ReminderWhen {
  dueAt: string;
  hasTime?: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM-DD` e `HH:MM` (ou vazio) para o que a API guarda. */
export function toReminderWhen(day: string, time?: string | null): { dueAt: string; hasTime: boolean } {
  return time
    ? { dueAt: new Date(`${day}T${time}:00`).toISOString(), hasTime: true }
    : { dueAt: `${day}T00:00:00.000Z`, hasTime: false };
}

/** O caminho de volta, para preencher um formulário. */
export function fromReminderWhen({ dueAt, hasTime }: ReminderWhen): { day: string; time: string } {
  if (!hasTime) return { day: dueAt.slice(0, 10), time: '' };
  const d = new Date(dueAt);
  return {
    day: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

/**
 * Na ordem do calendário de quem lê: por dia, e no dia, o que não tem hora vem
 * antes. Comparar `dueAt` direto poria o dia 26 antes de 25 às 21:30.
 */
export function compareReminderWhen(a: ReminderWhen, b: ReminderWhen): number {
  const key = (r: ReminderWhen) => Object.values(fromReminderWhen(r)).join(' ');
  return key(a).localeCompare(key(b));
}

export function formatReminderWhen({ dueAt, hasTime }: ReminderWhen, lang: string): string {
  const day = { day: '2-digit', month: '2-digit', year: 'numeric' } as const;
  return hasTime
    ? new Date(dueAt).toLocaleString(lang, { ...day, hour: '2-digit', minute: '2-digit' })
    : new Date(dueAt).toLocaleDateString(lang, { ...day, timeZone: 'UTC' });
}

/** Para o .ics: o dia e, com hora, o começo exato e um alarme naquela hora. */
export function reminderIcsTimes({ dueAt, hasTime }: ReminderWhen) {
  return hasTime
    ? { date: new Date(dueAt), start: new Date(dueAt), durationMinutes: 15, alarmMinutesBefore: 0 }
    : { date: dateOnlyFromISOString(dueAt) };
}
