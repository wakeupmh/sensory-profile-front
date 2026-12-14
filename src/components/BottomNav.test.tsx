import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 't', isLoaded: true, session: null, signOut: async () => undefined }),
}));
vi.mock('../hooks/useCareTeamCaseload', () => ({ useCareTeamCaseload: () => false }));
vi.mock('../hooks/useClinicMembership', () => ({ useClinicMembership: () => false }));
vi.mock('../hooks/useSignOut', () => ({ useSignOut: () => () => undefined }));
vi.mock('./GlobalSearch', () => ({ default: () => null }));
vi.mock('../services/api', () => ({ notificationApi: { setCalmUntil: vi.fn().mockResolvedValue({}) } }));

import BottomNav from './BottomNav';
import { resetCalmState } from '../utils/calmMode';

const renderNav = (path = '/dashboard') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <BottomNav />
    </MemoryRouter>,
  );

describe('BottomNav', () => {
  it('abas: Início, Criança, Registrar, Papéis e Mais', () => {
    localStorage.clear();
    resetCalmState();
    renderNav();
    const nav = screen.getByRole('navigation', { name: /navega/i });
    const tabs = nav.querySelectorAll('a');
    expect([...tabs].map((a) => a.getAttribute('href'))).toEqual(['/dashboard', '/children', '/diario', '/papeis']);
    expect(screen.getByRole('button', { name: 'Mais' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('o menu Mais abre com a lista de situações e "Todas as telas" fechada', async () => {
    localStorage.clear();
    resetCalmState();
    renderNav();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Mais' }));

    expect(screen.getByRole('heading', { name: 'O que você precisa agora?' })).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Todas as telas' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Evolução' })).not.toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Evolução' })).toHaveAttribute('href', '/evolucao');
    expect(screen.getByRole('link', { name: 'Avaliações' })).toHaveAttribute('href', '/assessments');
  });

  it('tocar numa situação fecha o menu', async () => {
    localStorage.clear();
    resetCalmState();
    renderNav();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Mais' }));
    await user.click(screen.getByRole('link', { name: /Vou a uma consulta/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
