import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const api = vi.hoisted(() => ({
  get: vi.fn(),
  save: vi.fn(),
  suggestions: vi.fn(),
  listShares: vi.fn(),
  createShare: vi.fn(),
  revealToken: vi.fn(),
  revokeShare: vi.fn(),
}));
vi.mock('../services/api', () => ({ aboutApi: api, aboutShareUrl: (t: string) => `http://x/about/${t}` }));
const auth = vi.hoisted(() => ({ getToken: async () => 'jwt' }));
vi.mock('../context/AuthContext', () => ({ useAuthContext: () => auth }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock('../context/ToastContext', () => ({ useToast: () => toast }));

import AboutMePage from './AboutMePage';

const empty = { intro: '', likes: [], calms: [], bothers: [], communication: [], helps: [], important: [] };

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/children/c1/about']}>
      <Routes><Route path="/children/:childId/about" element={<AboutMePage />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  api.get.mockResolvedValue({ childId: 'c1', childName: 'Lia', content: empty, updatedAt: null });
  api.suggestions.mockResolvedValue([
    { section: 'bothers', source: 'sensory_profile', key: 'about.suggest.sensory.auditory' },
  ]);
  api.listShares.mockResolvedValue([{ id: 's1', childId: 'c1', expiresAt: null, createdAt: '2026-12-01T00:00:00Z' }]);
  api.save.mockImplementation(async (_t: string, _c: string, content: unknown) => ({ childId: 'c1', childName: 'Lia', content, updatedAt: '2026-12-14T00:00:00Z' }));
});

describe('AboutMePage (editor)', () => {
  it('sugestão entra com um toque, mas só é salva quando a família salva', async () => {
    renderPage();
    const sug = await screen.findByRole('button', { name: 'Trazer "Barulho alto me incomoda"' });
    fireEvent.click(sug);
    expect(api.save).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Trazer "Barulho alto me incomoda"' })).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox', { name: 'Adicionar em "Do que eu gosto"' }), { target: { value: 'Dinossauros' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Adicionar/ })[0]);

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(1));
    expect(api.save.mock.calls[0][2]).toMatchObject({ likes: ['Dinossauros'], bothers: ['Barulho alto me incomoda'] });
    expect(toast.success).toHaveBeenCalledWith('Página salva');
  });

  it('tirar o acesso de um link passa pela confirmação', async () => {
    api.revokeShare.mockResolvedValue(undefined);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Tirar acesso' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(api.revokeShare).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: /Revogar|Tirar|Remover/ }));
    await waitFor(() => expect(api.revokeShare).toHaveBeenCalledWith('jwt', 'c1', 's1'));
  });
});

