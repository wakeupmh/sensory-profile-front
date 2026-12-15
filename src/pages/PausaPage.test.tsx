import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';
import PausaPage from './PausaPage';

const LAST_KEY = 'vela.pausa.lastValue';

function renderPage(path = '/pausa') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/pausa" element={<PausaPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function closeBreathing(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Fechar' }));
}

describe('PausaPage', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await i18n.changeLanguage('pt-BR');
  });

  it('starts with breathing and shows the value chips only after it is closed', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByRole('heading', { name: 'Uma pausa para você' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Respirar comigo' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Presença' })).not.toBeInTheDocument();

    await closeBreathing(user);

    expect(screen.queryByRole('region', { name: 'Respirar comigo' })).not.toBeInTheDocument();
    for (const label of ['Paciência', 'Presença', 'Cuidar de mim', 'Leveza', 'Conexão', 'Coragem']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
  });

  it('shows the action for a chosen value, then a closing line and an extra link on Feito', async () => {
    const user = userEvent.setup();
    renderPage();
    await closeBreathing(user);

    await user.click(screen.getByRole('button', { name: 'Presença' }));
    expect(
      screen.getByText('Escolha um momento de 5 minutos hoje só para estar junto, sem corrigir nada.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Feito' }));
    expect(screen.getByText('Que bom que você parou um minuto para você.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mais ideias para você' })).toHaveAttribute('href', '/cuidar-de-voce');
  });

  it('remembers the last value and preselects it next time', async () => {
    const user = userEvent.setup();
    const first = renderPage();
    await closeBreathing(user);
    await user.click(screen.getByRole('button', { name: 'Leveza' }));
    expect(window.localStorage.getItem(LAST_KEY)).toBe('leveza');
    first.unmount();

    renderPage();
    await closeBreathing(user);

    expect(screen.getByRole('button', { name: 'Leveza' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Escolha uma coisa pequena e deixe para amanhã, sem culpa.')).toBeInTheDocument();
  });

  it('ignores a stored value that is not a known value', async () => {
    window.localStorage.setItem(LAST_KEY, 'nao-existe');
    const user = userEvent.setup();
    renderPage();
    await closeBreathing(user);

    for (const label of ['Paciência', 'Presença', 'Cuidar de mim', 'Leveza', 'Conexão', 'Coragem']) {
      expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('Voltar goes to a safe relative ?from= path', () => {
    renderPage('/pausa?from=%2Fdiario');
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/diario');
  });

  it('Voltar rejects a protocol-relative ?from= and falls back to /dashboard', () => {
    renderPage('/pausa?from=%2F%2Fevil');
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/dashboard');
  });

  it('Voltar rejects a backslash path and an absolute URL', () => {
    renderPage('/pausa?from=%2F%5Cevil');
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/dashboard');
  });

  it('shows the CVV 188 footnote', () => {
    renderPage();
    expect(screen.getByRole('link', { name: 'Ligar 188' })).toHaveAttribute('href', 'tel:188');
  });
});
