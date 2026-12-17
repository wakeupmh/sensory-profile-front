import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LivingSea from './LivingSea';

describe('LivingSea', () => {
  it('is decorative and follows the clock', () => {
    const { container } = render(<LivingSea now={() => new Date(2026, 0, 1, 12)} />);
    const sea = container.querySelector('.living-sea')!;
    expect(sea.getAttribute('aria-hidden')).toBe('true');
    expect(sea.getAttribute('data-part')).toBe('day');
    expect(document.documentElement.dataset.daypart).toBe('day');
    expect(container.querySelectorAll('.living-sea__star')).toHaveLength(0);
  });

  it('shows stars at night', () => {
    const { container } = render(<LivingSea now={() => new Date(2026, 0, 1, 23)} />);
    expect(container.querySelector('.living-sea')!.getAttribute('data-part')).toBe('night');
    expect(container.querySelectorAll('.living-sea__star').length).toBeGreaterThan(0);
  });
});
