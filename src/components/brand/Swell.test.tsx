import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Swell, { swellLine } from './Swell';

describe('Swell', () => {
  it('draws three layers, foam on the front one, hidden from assistive tech', () => {
    const { container } = render(<Swell sea="#123" wave="#456" state="calm" />);
    const root = container.querySelector('.swell')!;
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(root.getAttribute('data-sea-state')).toBe('calm');
    expect(container.querySelectorAll('svg')).toHaveLength(3);
    expect(container.querySelectorAll('path[stroke]')).toHaveLength(1);
  });

  it('loops without a seam: the line repeats after one tile', () => {
    const pts = swellLine(3, 5, 20, 1.2);
    const at = (x: number) => pts.find(([px]) => px === x)![1];
    for (const x of [0, 100, 370, 800]) expect(at(x)).toBeCloseTo(at(x + 800), 1);
  });

  it('a rough week raises taller crests than a calm one', () => {
    const span = (state: 'calm' | 'rough') => {
      const { container } = render(<Swell sea="#1" wave="#2" state={state} />);
      const ys = (container.querySelector('path[stroke]')!.getAttribute('d') ?? '').match(/ (\d+(?:\.\d+)?)/g)!.map(Number);
      return Math.max(...ys) - Math.min(...ys);
    };
    expect(span('rough')).toBeGreaterThan(span('calm'));
  });
});
