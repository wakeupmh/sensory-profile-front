import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Theme } from '@radix-ui/themes';
import i18n from '../../i18n';
import WeeklyPracticeCard from './WeeklyPracticeCard';

const practiceTitle = () => screen.getByRole('heading', { level: 3 }).textContent ?? '';

const renderCard = (childId = 'c1') =>
  render(
    <Theme>
      <WeeklyPracticeCard childId={childId} />
    </Theme>,
  );

describe('WeeklyPracticeCard', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    localStorage.clear();
  });

  it('mostra o título da seção, a sugestão da semana e a nota de rodapé', () => {
    renderCard();
    expect(screen.getByRole('heading', { name: 'Prática da semana', level: 2 })).toBeInTheDocument();
    expect(practiceTitle().length).toBeGreaterThan(0);
    expect(screen.getByText('Uma sugestão para o dia a dia. Converse com a equipe que acompanha a criança.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Funcionou' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mais ou menos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ainda não' })).toBeInTheDocument();
  });

  it('tocar em um botão soma a contagem, grava e mostra a linha de status', () => {
    renderCard();

    fireEvent.click(screen.getByRole('button', { name: 'Funcionou' }));
    expect(screen.getByText('Você tentou 1 vez esta semana.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ainda não' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais ou menos' }));
    expect(screen.getByText('Você tentou 3 vezes esta semana.')).toBeInTheDocument();

    const saved = JSON.parse(localStorage.getItem('vela.practice.c1') ?? '{}');
    expect(saved.tries).toEqual({ worked: 1, some: 1, notYet: 1 });
  });

  it('Trocar muda a prática e zera as contagens', () => {
    renderCard();
    const before = practiceTitle();
    fireEvent.click(screen.getByRole('button', { name: 'Funcionou' }));
    expect(screen.getByText('Você tentou 1 vez esta semana.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Trocar' }));

    expect(practiceTitle()).not.toBe(before);
    expect(screen.queryByText('Você tentou 1 vez esta semana.')).not.toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem('vela.practice.c1') ?? '{}');
    expect(saved.offset).toBe(1);
    expect(saved.tries).toEqual({ worked: 0, some: 0, notYet: 0 });
  });
});
