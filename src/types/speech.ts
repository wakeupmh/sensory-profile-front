import type { LogType } from './logs';

/** "Conta pra Vela": o que o servidor entendeu. Nada disso está guardado ainda. */
export type SortedItem =
  | { kind: 'log'; logType: LogType; quote: string; date: string; time: string | null; data: Record<string, unknown> }
  | { kind: 'reminder'; quote: string; title: string; date: string | null; time: string | null }
  | { kind: 'moment'; quote: string }
  | { kind: 'dose'; quote: string; name: string; date: string; time: string | null };

export interface SortedSpeech {
  items: SortedItem[];
  /** O que foi dito e não entrou em nenhum item. */
  rest: string[];
}
