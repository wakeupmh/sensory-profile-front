import { isComfortSilent } from './comfort';

/**
 * A single short vibration that confirms a save. No-op where the platform has
 * no vibration API, for people who prefer reduced motion, and when the carer
 * chose "Sem som e sem vibração" in Conforto.
 */
const CONFIRM_MS = 12;

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  (Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.dataset.reducedMotion === 'true');

export function confirmTap(): void {
  if (isComfortSilent()) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (prefersReducedMotion()) return;
  try {
    navigator.vibrate(CONFIRM_MS);
  } catch {
    /* haptics are optional */
  }
}
