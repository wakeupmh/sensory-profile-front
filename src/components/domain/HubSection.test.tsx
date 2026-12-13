import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import HubSection from './HubSection';

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

describe('HubSection', () => {
  it('opens the section from the whole header and shows the count quietly', () => {
    const onOpen = vi.fn();
    render(<HubSection title="Medicações" count={2} onOpen={onOpen}><p>Ritalina</p></HubSection>);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir Medicações (2)' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Medicações');
    expect(screen.queryByRole('button', { name: /Adicionar/ })).toBeNull();
  });

  it('offers one thing to do when empty: add', () => {
    const onOpen = vi.fn();
    render(<HubSection title="Consultas" count={0} onOpen={onOpen}><p>Nada ainda</p></HubSection>);
    fireEvent.click(screen.getByRole('button', { name: /Adicionar/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('stays still without a child selected', () => {
    render(<HubSection title="Consultas" count={0} onOpen={() => {}} disabled><p /></HubSection>);
    expect(screen.getByRole('button', { name: 'Abrir Consultas (0)' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Adicionar/ })).toBeNull();
  });
});
