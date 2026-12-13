import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SkyPreview from './SkyPreview';

describe('SkyPreview', () => {
  it('shows the night sky for dark theme and tints the sail', () => {
    render(<SkyPreview dark accent="#ABA0E8" />);
    const el = screen.getByTestId('sky-preview');
    expect(el).toHaveAttribute('data-sky', 'night');
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el.style.getPropertyValue('--color-accent')).toBe('#ABA0E8');
  });
});
