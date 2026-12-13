import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import LandingPage from './LandingPage';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
vi.mock('../context/AuthContext', () => ({ useAuthContext: () => ({ session: null }) }));
vi.mock('../context/ThemeContext', () => ({ useTheme: () => ({ resolvedTheme: 'dark', theme: 'dark', setTheme: vi.fn() }) }));
vi.mock('../components/design-system/ThemeToggleButton', () => ({ default: () => null }));

describe('LandingPage', () => {
  it('keeps the heading, one hero CTA and the legal links', () => {
    render(<MemoryRouter><LandingPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: 'landing.hero.title' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'landing.hero.startCta' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'landing.footer.terms' })).toHaveAttribute('href', '/termos');
    expect(screen.getByRole('link', { name: 'landing.footer.privacy' })).toHaveAttribute('href', '/privacidade');
  });
});
