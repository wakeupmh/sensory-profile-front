/**
 * A single short vibration that confirms a save. No-op where the platform has
 * no vibration API, and for people who prefer reduced motion.
 */
const CONFIRM_MS = 12;

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  (Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.dataset.reducedMotion === 'true');

export function confirmTap(): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (prefersReducedMotion()) return;
  try {
    navigator.vibrate(CONFIRM_MS);
  } catch {
    /* haptics are optional */
  }
}
