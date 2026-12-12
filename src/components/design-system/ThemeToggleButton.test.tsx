import { describe, expect, it, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import '../../i18n';
import { ThemeProvider, THEME_STORAGE_KEY } from '../../context/ThemeContext';
import ThemeToggleButton from './ThemeToggleButton';

describe('ThemeToggleButton', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('returns null safely when rendered outside ThemeProvider', () => {
    const { container } = render(<ThemeToggleButton />);
    expect(container.firstChild).toBeNull();
  });

  it('toggles between light and dark modes, updates <html data-theme>, and persists preference', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    render(
      <ThemeProvider>
        <ThemeToggleButton showLabel />
      </ThemeProvider>,
    );

    expect(document.documentElement.dataset.theme).toBe('dark');
    const toggle = screen.getByRole('button');
    expect(toggle).toHaveStyle({ minWidth: '44px', minHeight: '44px' });

    fireEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    fireEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });
});
