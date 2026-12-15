import { describe, expect, it } from 'vitest';
import { HOME_TOUR, resolveStops, type TourStop } from './tourStops';

const shown = (el: HTMLElement) => {
  el.getBoundingClientRect = () => ({ width: 40, height: 20 }) as DOMRect;
  return el;
};

describe('resolveStops', () => {
  it('keeps centred stops, uses the first visible target and drops stops with nothing on screen', () => {
    document.body.innerHTML = `
      <nav class="bottom-nav"><a href="/logs" id="hidden-tab">Registros</a></nav>
      <aside><a href="/logs" id="menu-link">Registros</a></aside>`;
    shown(document.getElementById('menu-link')!);

    const stops: TourStop[] = [
      { key: 'welcome' },
      { key: 'logs', target: ['.bottom-nav a[href="/logs"]', 'a[href="/logs"]'] },
      { key: 'gone', target: ['#nowhere'] },
    ];
    const resolved = resolveStops(stops);

    expect(resolved.map((r) => r.stop.key)).toEqual(['welcome', 'logs']);
    expect(resolved[0].element).toBeUndefined();
    expect(resolved[1].element?.id).toBe('menu-link');
  });
});

describe('HOME_TOUR', () => {
  it('has three stops: welcome, the children and the Registrar tab', () => {
    expect(HOME_TOUR.map((s) => s.key)).toEqual(['welcome', 'children', 'logs']);
  });
});
