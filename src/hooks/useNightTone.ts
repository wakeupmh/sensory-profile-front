import { useCallback, useEffect, useState } from 'react';

/** Modo noite: 21:00 às 05:59, no relógio local de quem olha. */
export const NIGHT_START_HOUR = 21;
export const MORNING_HOUR = 6;
const OVERRIDE_KEY = 'vela.nightTone.expandedUntil';
const TICK_MS = 60_000;

export type Clock = () => Date;
const systemClock: Clock = () => new Date();

export function isNightHour(date: Date): boolean {
  const h = date.getHours();
  return h >= NIGHT_START_HOUR || h < MORNING_HOUR;
}

/** Próximas 06:00 locais depois de `date` (hoje, se ainda não chegou a manhã). */
export function nextMorning(date: Date): Date {
  const d = new Date(date.getTime());
  if (d.getHours() >= MORNING_HOUR) d.setDate(d.getDate() + 1);
  d.setHours(MORNING_HOUR, 0, 0, 0);
  return d;
}

/** "Mostrar mais" vale até a próxima manhã; depois disso a noite volta a ser quieta. */
function overrideActive(now: Date): boolean {
  try {
    const until = sessionStorage.getItem(OVERRIDE_KEY);
    return until !== null && now.getTime() < Date.parse(until);
  } catch {
    return false;
  }
}

export interface NightTone {
  /** Está no horário de modo noite agora. */
  isNight: boolean;
  /** Home deve esconder os blocos secundários (noite e sem "Mostrar mais"). */
  collapsed: boolean;
  /** Alterna os blocos secundários; a escolha dura até a manhã seguinte. */
  toggle: () => void;
}

/**
 * Hora de descansar a tela. Reavalia a cada minuto, para uma Home aberta
 * que cruza as 21:00 mudar sozinha. `clock` é injetável para teste.
 */
export function useNightTone(clock: Clock = systemClock): NightTone {
  const [now, setNow] = useState<Date>(() => clock());

  useEffect(() => {
    const id = setInterval(() => setNow(clock()), TICK_MS);
    return () => clearInterval(id);
  }, [clock]);

  const toggle = useCallback(() => {
    const current = clock();
    try {
      if (overrideActive(current)) sessionStorage.removeItem(OVERRIDE_KEY);
      else sessionStorage.setItem(OVERRIDE_KEY, nextMorning(current).toISOString());
    } catch {
      // Sem armazenamento: o toque vale só enquanto a tela estiver aberta.
    }
    // Cópia nova: o estado compara por referência e um Date repetido não re-renderiza.
    setNow(new Date(current.getTime()));
  }, [clock]);

  const isNight = isNightHour(now);
  const expanded = isNight && overrideActive(now);
  return { isNight, collapsed: isNight && !expanded, toggle };
}
