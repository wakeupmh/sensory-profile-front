import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Theme } from '@radix-ui/themes';
import i18n from '../i18n';
import DiarioPage from './DiarioPage';

const listChildren = vi.fn();
const getLogs = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok', isLoaded: true, session: { user: { id: 'u1' } } }),
}));
vi.mock('../services/api', () => ({
  childApi: { list: (...a: unknown[]) => listChildren(...a) },
  logApi: { getLogs: (...a: unknown[]) => getLogs(...a) },
}));
const ONE_CHILD = [{ id: 'c1', name: 'Ana' }];
const TWO_CHILDREN = [
  { id: 'c1', name: 'Ana' },
  { id: 'c2', name: 'Bia' },
];

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

const renderPage = (path = '/diario') =>
  render(
    <Theme>
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <Routes>
          <Route path="/diario" element={<DiarioPage />} />
          <Route path="/relato-do-dia" element={<p>RELATO</p>} />
          <Route path="/children/:childId/fechar-o-dia" element={<p>FECHAR</p>} />
          <Route path="/children/:childId/turno" element={<p>TURNO</p>} />
          <Route path="/logs" element={<p>LOGS</p>} />
        </Routes>
      </MemoryRouter>
    </Theme>,
  );

describe('DiarioPage', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    listChildren.mockReset();
    getLogs.mockReset();
    getLogs.mockResolvedValue({ data: [], total: 0, page: 1, limit: 3 });
  });

  it('reads what was told and leads to the lists, without asking to write', async () => {
    listChildren.mockResolvedValue(ONE_CHILD);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Diário', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('O que você já contou, do mais novo ao mais antigo.')).toBeInTheDocument();

    expect(await screen.findByRole('link', { name: /Relatos falados/ })).toHaveAttribute('href', '/relato-do-dia');
    expect(screen.queryByRole('button', { name: /Registrar/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Passar o turno/ })).toHaveAttribute('href', '/children/c1/turno');
    expect(screen.getByRole('link', { name: /Ver todos os registros/ })).toHaveAttribute('href', '/logs');
  });

  it('disables the child-bound card with a hint while several children have none chosen', async () => {
    listChildren.mockResolvedValue(TWO_CHILDREN);
    renderPage();

    expect(await screen.findByText('Escolha uma criança para usar esta opção.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Passar o turno/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Relatos falados/ })).toBeInTheDocument();
  });

  it('redirects ?modo=turno straight to the handoff once the single child is known', async () => {
    listChildren.mockResolvedValue(ONE_CHILD);
    renderPage('/diario?modo=turno');

    expect(await screen.findByText('TURNO')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/children/c1/turno');
  });

  it('shows the picker for ?modo=turno with several children, then goes after a choice', async () => {
    listChildren.mockResolvedValue(TWO_CHILDREN);
    const user = userEvent.setup();
    renderPage('/diario?modo=turno');

    const picker = await screen.findByRole('combobox');
    expect(screen.getByTestId('location')).toHaveTextContent('/diario?modo=turno');
    await user.selectOptions(picker, 'c2');

    expect(await screen.findByText('TURNO')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/children/c2/turno');
  });

  it('shows the last logs read-only with their type and date', async () => {
    listChildren.mockResolvedValue(ONE_CHILD);
    getLogs.mockResolvedValue({
      data: [{ id: 'l1', childId: 'c1', logType: 'sleep', occurredAt: '2026-12-13T21:00:00.000Z', data: {}, notes: null }],
      total: 1,
      page: 1,
      limit: 3,
    });
    renderPage();

    expect(await screen.findByText('Sono')).toBeInTheDocument();
    await waitFor(() => expect(getLogs).toHaveBeenCalledWith('tok', { childId: 'c1', limit: 3 }, expect.anything()));
  });
});
