import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SkyPreview from './SkyPreview';
import { SKIES } from '../smart-forms/conversation/SkyVoyage';

describe('SkyPreview', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the night sky for dark theme, tints the sail, and pins light ink for contrast', () => {
    render(<SkyPreview dark accent="#ABA0E8" />);
    const el = screen.getByTestId('sky-preview');
    expect(el).toHaveAttribute('data-sky', 'night');
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el.style.getPropertyValue('--color-accent')).toBe('#ABA0E8');
    expect(el.style.getPropertyValue('--color-ink')).toBe('#EAECEF');
    expect(el.style.background).toContain('12, 22, 52');
  });

  it('always shows the bright daytime sky with dark ink for light theme, even at night', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15, 1, 30, 0));

    render(<SkyPreview dark={false} />);
    const el = screen.getByTestId('sky-preview');
    expect(el).toHaveAttribute('data-sky', 'day');
    expect(el.style.getPropertyValue('--color-ink')).toBe('#0A0A1A');
    expect(el.style.background).not.toBe(SKIES.night.sky);
    expect(el.style.background).not.toContain('12, 22, 52');
  });
});
