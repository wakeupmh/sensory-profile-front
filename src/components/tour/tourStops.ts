import type { Side } from 'driver.js';

/**
 * One stop of the Vela tour. `target` lists CSS selectors; the first one that
 * matches a visible element is used, so one table serves the phone (bottom
 * nav) and the desktop (side menu). A stop without `target` is a centred card.
 */
export interface TourStop {
  key: string;
  target?: string[];
  side?: Side;
}

export const TOUR_VERSION = 'vela.tour.v1';

export const HOME_TOUR: TourStop[] = [
  { key: 'welcome' },
  { key: 'sky', target: ['section[aria-labelledby="today-sky-ask"]'], side: 'bottom' },
  { key: 'children', target: ['.bottom-nav a[href="/children"]', 'a[href="/children"]'], side: 'top' },
  { key: 'logs', target: ['.bottom-nav a[href="/diario"]', 'a[href="/diario"]', 'a[href="/logs"]'], side: 'top' },
  { key: 'more', target: ['.bottom-nav button[aria-haspopup="dialog"]', 'a[href="/evolucao"]'], side: 'top' },
  { key: 'harbour' },
];

const isVisible = (el: Element): el is HTMLElement => {
  if (!(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};

export interface ResolvedStop {
  stop: TourStop;
  element?: HTMLElement;
}

/** Resolve each stop to a visible element now; stops with no visible target are dropped. */
export function resolveStops(stops: TourStop[], root: ParentNode = document): ResolvedStop[] {
  return stops.flatMap((stop): ResolvedStop[] => {
    if (!stop.target) return [{ stop }];
    for (const selector of stop.target) {
      const el = Array.from(root.querySelectorAll(selector)).find(isVisible);
      if (el) return [{ stop, element: el }];
    }
    return [];
  });
}
