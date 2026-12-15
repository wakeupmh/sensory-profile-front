import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import SafetyPanel from './SafetyPanel';

describe('SafetyPanel', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
  });

  it('começa fechado e abre a lista com o texto exato e o link do SAMU', () => {
    render(<SafetyPanel />);
    const toggle = screen.getByRole('button', { name: 'Se houver risco de se machucar' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Afaste objetos que possam machucar.')).toBeNull();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Afaste objetos que possam machucar.')).toBeInTheDocument();
    expect(screen.getByText('Proteja a cabeça com uma almofada ou cobertor, sem segurar à força.')).toBeInTheDocument();
    expect(screen.getByText('Fale pouco, com voz baixa.')).toBeInTheDocument();
    expect(screen.getByText('Se alguém se machucou ou você não consegue manter a segurança, ligue para o SAMU.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ligar para o SAMU (192)' })).toHaveAttribute('href', 'tel:192');
  });
});
