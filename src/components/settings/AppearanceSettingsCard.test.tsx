import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import i18n from '../../i18n';
import { ThemeProvider } from '../../context/ThemeContext';
import { applyComfort, COMFORT_KEY } from '../../utils/comfort';
import AppearanceSettingsCard from './AppearanceSettingsCard';

const switchFor = (name: string) => screen.getByRole('switch', { name });
const renderCard = () =>
  render(
    <ThemeProvider>
      <AppearanceSettingsCard />
    </ThemeProvider>,
  );

describe('AppearanceSettingsCard (Aparência e conforto)', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('pt-BR');
  });
  beforeEach(() => {
    localStorage.clear();
    applyComfort({ calmColors: false, silent: false, literal: false });
  });

  it('mostra um único título, um único controle de movimento e nenhum link para ele', () => {
    renderCard();
    expect(screen.getByRole('heading', { name: 'Aparência e conforto' })).toBeInTheDocument();
    expect(screen.getAllByRole('switch', { name: 'Reduzir animações' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Ir para Reduzir animações' })).toBeNull();
    expect(screen.queryByTestId('comfort-card')).toBeNull();
  });

  it('mostra as três chaves de conforto desligadas por padrão', () => {
    renderCard();
    expect(switchFor('Cores calmas')).toHaveAttribute('aria-checked', 'false');
    expect(switchFor('Sem som e sem vibração')).toHaveAttribute('aria-checked', 'false');
    expect(switchFor('Linguagem literal')).toHaveAttribute('aria-checked', 'false');
  });

  it('cada chave de conforto liga e desliga a sua preferência e grava no aparelho', () => {
    renderCard();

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
    renderCard();
    fireEvent.click(switchFor('Linguagem literal'));
    expect(i18n.t('sky.hint')).toBe('Arraste o controle ou toque numa opção');
    fireEvent.click(switchFor('Linguagem literal'));
    expect(i18n.t('sky.hint')).toBe('Arraste a vela ou toque no mar');
  });

  it('"Mais opções de aparência" começa fechado e abre e fecha o estilo visual e a cor de destaque', () => {
    renderCard();
    const toggle = screen.getByRole('button', { name: 'Mais opções de aparência' });
    const region = document.getElementById(toggle.getAttribute('aria-controls') ?? '');

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(region).not.toBeNull();
    expect(region).toHaveAttribute('hidden');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(region).not.toHaveAttribute('hidden');
    expect(region?.querySelectorAll('[aria-pressed]').length).toBeGreaterThan(0);

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(region).toHaveAttribute('hidden');
  });
});
