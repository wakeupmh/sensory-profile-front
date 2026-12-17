import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Fold from './Fold';

describe('Fold', () => {
  it('shows one row and opens on tap', () => {
    const { container } = render(<Fold title="Idioma" meta="Português">conteúdo</Fold>);
    const details = container.querySelector('details')!;
    expect(details.open).toBe(false);
    expect(screen.getByRole('heading', { name: 'Idioma' })).toBeInTheDocument();
    expect(screen.getByText('Português')).toBeInTheDocument();
    fireEvent.click(container.querySelector('summary')!);
    expect(details.open).toBe(true);
  });

  it('can start open and name a region', () => {
    const { container } = render(<Fold title="Zona de risco" tone="danger" titleId="t1" defaultOpen>x</Fold>);
    expect(container.querySelector('details')!.open).toBe(true);
    expect(container.querySelector('#t1')).toHaveTextContent('Zona de risco');
    expect(container.querySelector('.vela-fold--danger')).not.toBeNull();
  });
});
