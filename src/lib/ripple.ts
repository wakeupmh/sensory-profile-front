/**
 * A touch leaves a ring on water: wherever a finger lands on a button, a row
 * or a tab, a soft ring spreads from that point and fades. One listener for
 * the whole app; nothing is added when motion is reduced.
 */

export const RIPPLE_TARGETS = [
  '.gumroad-btn',
  '.vela-row-link',
  '.vela-main a > .gumroad-card',
  '.vela-main .gumroad-card[role="button"]',
  '.bottom-nav a',
  '.scenario-item',
].join(', ');

export function motionReduced(win: Window = window): boolean {
  if (win.document.documentElement.dataset.reducedMotion === 'true') return true;
  return win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function spawnRipple(host: HTMLElement, clientX: number, clientY: number): HTMLSpanElement {
  const box = host.getBoundingClientRect();
  // Big enough to reach the farthest corner from the touch point.
  const reach = Math.hypot(Math.max(clientX - box.left, box.right - clientX), Math.max(clientY - box.top, box.bottom - clientY));
  const ring = host.ownerDocument.createElement('span');
  ring.className = 'vela-ripple';
  ring.setAttribute('aria-hidden', 'true');
  ring.style.left = `${clientX - box.left - reach}px`;
  ring.style.top = `${clientY - box.top - reach}px`;
  ring.style.width = ring.style.height = `${reach * 2}px`;
  host.classList.add('vela-ripple-host');
  host.appendChild(ring);
  // Both layers (the disc and the ring) are done within a second.
  host.ownerDocument.defaultView?.setTimeout(() => ring.remove(), 1000);
  return ring;
}

export function installRipple(win: Window = window): () => void {
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || motionReduced(win)) return;
    const host = (e.target as Element | null)?.closest?.(RIPPLE_TARGETS) as HTMLElement | null;
    if (!host || (host as HTMLButtonElement).disabled) return;
    spawnRipple(host, e.clientX, e.clientY);
  };
  win.document.addEventListener('pointerdown', onDown, { passive: true });
  return () => win.document.removeEventListener('pointerdown', onDown);
}
