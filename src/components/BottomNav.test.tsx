import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ getToken: async () => 't', session: { user: { id: 'u1' } } }));
const list = vi.hoisted(() => vi.fn());
vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: auth.getToken, isLoaded: true, session: auth.session, signOut: async () => undefined }),
}));
vi.mock('../hooks/useSignOut', () => ({ useSignOut: () => () => undefined }));
vi.mock('../services/api', () => ({ childApi: { list }, notificationApi: { setCalmUntil: vi.fn().mockResolvedValue({}) } }));

import BottomNav from './BottomNav';
import { resetCalmState } from '../utils/calmMode';

import MoreSheet from './nav/MoreSheet';
import { MORE_GROUPS } from './navConfig';

const renderNav = (path = '/dashboard') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <BottomNav />
    </MemoryRouter>,
  );
const tabs = () => [...screen.getByRole('navigation', { name: /navega/i }).querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]);

beforeEach(() => {
  localStorage.clear();
  resetCalmState();
  list.mockResolvedValue([{ id: 'a', name: 'Lia Souza' }, { id: 'b', name: 'Theo' }]);
});

describe('BottomNav', () => {
  it('três abas: Início, Contar e a criança pelo nome', async () => {
    renderNav();
    await screen.findByText('Lia');
    expect(tabs()).toEqual([['Início', '/dashboard'], ['Contar', '/falar'], ['Lia', '/children/a']]);
  });

  it('segue a criança da tela aberta, e a última usada nas outras telas', async () => {
    const { unmount } = renderNav('/children/b');
    expect(await screen.findByText('Theo')).toBeInTheDocument();
    unmount();
    localStorage.setItem('sensory-profile-selected-child:u1', 'b');
    renderNav('/medical');
    await screen.findByText('Theo');
    expect(screen.getByRole('link', { name: 'Theo' })).toHaveAttribute('aria-current', 'page');
  });

  it('sem criança, a aba leva à lista', async () => {
    list.mockResolvedValue([]);
    renderNav();
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(tabs()[2]).toEqual(['Crianças', '/children']);
  });
});

describe('MoreSheet', () => {
  const renderSheet = () => {
    const onOpenChange = vi.fn();
    render(<MemoryRouter><MoreSheet open onOpenChange={onOpenChange} onSearch={() => undefined} groups={MORE_GROUPS} /></MemoryRouter>);
    return onOpenChange;
  };

  it('abre com as situações e Configurações à vista, e "Todas as telas" dobrada', async () => {
    renderSheet();
    const user = userEvent.setup();
    expect(screen.getByRole('heading', { name: 'O que você precisa agora?' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Configurações' })).toHaveAttribute('href', '/settings');
    const toggle = screen.getByRole('button', { name: 'Todas as telas' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Evolução' })).not.toBeInTheDocument();
    await user.click(toggle);
    expect(screen.getByRole('link', { name: 'Evolução' })).toHaveAttribute('href', '/evolucao');
    expect(screen.getByRole('link', { name: 'Papéis' })).toHaveAttribute('href', '/papeis');
    expect(screen.getAllByRole('link', { name: 'Configurações' })).toHaveLength(1);
  });

  it('tocar numa situação fecha o menu', async () => {
    const onOpenChange = renderSheet();
    await userEvent.setup().click(screen.getByRole('link', { name: /Vou a uma consulta/ }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
