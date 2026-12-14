import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { api, auth } = vi.hoisted(() => ({
  api: { setCalmUntil: vi.fn() },
  auth: { getToken: async () => 'token-1', isLoaded: true, session: { user: { id: 'u1' } } },
}));

vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../../services/api', () => ({ notificationApi: api }));

import SituationsList from './SituationsList';
import { getCalmState, resetCalmState, setCalmUntil } from '../../utils/calmMode';

const future = () => new Date(Date.now() + 5 * 3600_000).toISOString();

const renderList = (onNavigate?: () => void) =>
  render(
    <MemoryRouter>
      <SituationsList onNavigate={onNavigate} />
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  resetCalmState();
  api.setCalmUntil.mockReset().mockResolvedValue({});
});

describe('SituationsList', () => {
  it('mostra o título da seção e as situações como links', () => {
    renderList();
    expect(screen.getByRole('heading', { name: 'O que você precisa agora?' })).toBeInTheDocument();

    const expected: Array<[string, string]> = [
      ['A escola pediu um documento', '/papeis/pacote?destino=escola'],
      ['Vou a uma consulta', '/medical'],
      ['O plano negou algo', '/direitos'],
      ['Uma crise agora', '/crise'],
      ['Passar o turno para alguém', '/diario?modo=turno'],
      ['Algo vai vencer?', '/papeis/papelada'],
    ];
    for (const [title, href] of expected) {
      expect(screen.getByRole('link', { name: new RegExp(`^${title}`) })).toHaveAttribute('href', href);
    }
  });

  it('a linha "Hoje está difícil" liga o modo calmo e some quando ele já está ligado', async () => {
    const onNavigate = vi.fn();
    renderList(onNavigate);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /Hoje está difícil/ }));

    expect(getCalmState().until).not.toBeNull();
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Hoje está difícil/ })).not.toBeInTheDocument();
  });

  it('esconde a linha "Hoje está difícil" quando o modo calmo já está ativo', () => {
    setCalmUntil(future());
    renderList();
    expect(screen.queryByRole('button', { name: /Hoje está difícil/ })).not.toBeInTheDocument();
    const list = within(screen.getByRole('list'));
    expect(list.getAllByRole('link')).toHaveLength(6);
  });

  it('chama onNavigate ao tocar num link', async () => {
    const onNavigate = vi.fn();
    renderList(onNavigate);
    await userEvent.setup().click(screen.getByRole('link', { name: /Vou a uma consulta/ }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });
});
