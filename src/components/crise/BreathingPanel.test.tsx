import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import BreathingPanel from './BreathingPanel';

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? matches : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

describe('BreathingPanel', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('troca Inspire e Solte devagar em 4 s e 6 s, mesmo com movimento reduzido', () => {
    mockReducedMotion(true);
    render(<BreathingPanel onClose={() => undefined} />);

    expect(screen.getByText('Inspire…')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(3900); });
    expect(screen.getByText('Inspire…')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.getByText('Solte devagar…')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.getByText('Inspire…')).toBeInTheDocument();
  });

  it('o círculo marca a fase para a animação do CSS, que some com movimento reduzido', () => {
    mockReducedMotion(false);
    const { container } = render(<BreathingPanel onClose={() => undefined} />);
    const circle = container.querySelector('.crise-breath__circle');
    expect(circle).toHaveAttribute('data-phase', 'in');
    act(() => { vi.advanceTimersByTime(4000); });
    expect(container.querySelector('.crise-breath__circle')).toHaveAttribute('data-phase', 'out');
  });

  it('o botão Fechar chama onClose', () => {
    mockReducedMotion(false);
    const onClose = vi.fn();
    render(<BreathingPanel onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
