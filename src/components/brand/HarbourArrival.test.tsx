import { describe, expect, it, vi, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../../i18n';
import HarbourArrival from './HarbourArrival';

beforeAll(() => {
  i18n.changeLanguage('pt-BR');
});

describe('HarbourArrival', () => {
  it('shows title, body, note and focuses the heading', () => {
    render(<HarbourArrival title="Convite aceito" body="Você agora acompanha o Pedro" note="nota" actionLabel="Seguir" onAction={() => {}} part="day" />);
    const heading = screen.getByRole('heading', { level: 2, name: 'Convite aceito' });
    expect(heading).toHaveFocus();
    expect(screen.getByText('Você agora acompanha o Pedro')).toBeInTheDocument();
    expect(screen.getByText('nota')).toBeInTheDocument();
    expect(screen.getByText('Chegamos ao porto')).toBeInTheDocument();
  });

  it('has one primary action and an optional quiet one', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const onQuiet = vi.fn();
    render(<HarbourArrival title="t" body="b" actionLabel="Seguir" onAction={onAction} quietAction={{ label: 'Depois', onClick: onQuiet }} part="night" />);
    expect(screen.getAllByRole('button')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Seguir' }));
    await user.click(screen.getByRole('button', { name: 'Depois' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onQuiet).toHaveBeenCalledTimes(1);
  });

  it('paints the sky of the given hour, with stars only at night', () => {
    const { container, rerender } = render(<HarbourArrival title="t" body="b" actionLabel="a" onAction={() => {}} part="night" />);
    expect(screen.getByTestId('harbour-arrival')).toHaveAttribute('data-daypart', 'night');
    expect(container.querySelectorAll('.vs-star').length).toBeGreaterThan(0);
    rerender(<HarbourArrival title="t" body="b" actionLabel="a" onAction={() => {}} part="day" />);
    expect(container.querySelectorAll('.vs-star')).toHaveLength(0);
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });
});
