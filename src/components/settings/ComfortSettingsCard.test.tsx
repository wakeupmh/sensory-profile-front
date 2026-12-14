import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import i18n from '../../i18n';
import { applyComfort, COMFORT_KEY } from '../../utils/comfort';
import ComfortSettingsCard from './ComfortSettingsCard';

const switchFor = (name: string) => screen.getByRole('switch', { name });

describe('ComfortSettingsCard', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('pt-BR');
  });
  beforeEach(() => {
    localStorage.clear();
    applyComfort({ calmColors: false, silent: false, literal: false });
  });

  it('mostra as três chaves desligadas por padrão e a linha sobre os avisos', () => {
    render(<ComfortSettingsCard />);
    expect(switchFor('Cores calmas')).toHaveAttribute('aria-checked', 'false');
    expect(switchFor('Sem som e sem vibração')).toHaveAttribute('aria-checked', 'false');
    expect(switchFor('Linguagem literal')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Os avisos por e-mail e no celular chegam juntos, uma vez por dia.')).toBeInTheDocument();
  });

  it('cada chave liga e desliga a sua preferência e grava no aparelho', () => {
    render(<ComfortSettingsCard />);

    fireEvent.click(switchFor('Cores calmas'));
    expect(switchFor('Cores calmas')).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement).toHaveAttribute('data-comfort-calm-colors');

    fireEvent.click(switchFor('Sem som e sem vibração'));
    expect(document.documentElement).toHaveAttribute('data-comfort-silent');

    fireEvent.click(switchFor('Linguagem literal'));
    expect(document.documentElement).toHaveAttribute('data-comfort-literal');
    expect(JSON.parse(localStorage.getItem(COMFORT_KEY) ?? '{}')).toEqual({ calmColors: true, silent: true, literal: true });

    fireEvent.click(switchFor('Cores calmas'));
    expect(switchFor('Cores calmas')).toHaveAttribute('aria-checked', 'false');
    expect(document.documentElement).not.toHaveAttribute('data-comfort-calm-colors');
  });

  it('ligar a linguagem literal troca os textos da própria tela', () => {
    render(<ComfortSettingsCard />);
    fireEvent.click(switchFor('Linguagem literal'));
    expect(i18n.t('sky.hint')).toBe('Arraste o controle ou toque numa opção');
    fireEvent.click(switchFor('Linguagem literal'));
    expect(i18n.t('sky.hint')).toBe('Arraste a vela ou toque no mar');
  });

  it('o link leva ao controle de movimento reduzido da Aparência', () => {
    // Stand-in for the Appearance card's reduce-motion switch.
    const motion = document.createElement('button');
    motion.setAttribute('role', 'switch');
    motion.setAttribute('aria-label', 'Reduzir animações');
    document.body.appendChild(motion);

    render(<ComfortSettingsCard />);
    const card = screen.getByTestId('comfort-card');
    fireEvent.click(within(card).getByRole('button', { name: 'Ir para Reduzir animações' }));
    expect(document.activeElement).toBe(motion);

    motion.remove();
  });
});
