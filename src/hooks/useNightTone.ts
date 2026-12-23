import { useEffect, useState } from 'react';

/** Modo noite: 21:00 às 05:59, no relógio local de quem olha. */
export const NIGHT_START_HOUR = 21;
export const MORNING_HOUR = 6;
const TICK_MS = 60_000;

export type Clock = () => Date;
const systemClock: Clock = () => new Date();

export function isNightHour(date: Date): boolean {
  const h = date.getHours();
  return h >= NIGHT_START_HOUR || h < MORNING_HOUR;
}

/**
 * Hora de descansar a tela. Reavalia a cada minuto, para uma Home aberta
 * que cruza as 21:00 mudar sozinha. `clock` é injetável para teste.
 */
export function useNightTone(clock: Clock = systemClock): { isNight: boolean } {
  const [now, setNow] = useState<Date>(() => clock());

  useEffect(() => {
    const id = setInterval(() => setNow(clock()), TICK_MS);
    return () => clearInterval(id);
  }, [clock]);

  return { isNight: isNightHour(now) };
}
