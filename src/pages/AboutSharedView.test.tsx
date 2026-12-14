import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const getPublic = vi.fn();
vi.mock('../services/api', () => ({ aboutApi: { getPublic: (...a: unknown[]) => getPublic(...a) } }));

import AboutSharedView from './AboutSharedView';

function renderAt(token: string) {
  return render(
    <MemoryRouter initialEntries={[`/about/${token}`]}>
      <Routes><Route path="/about/:token" element={<AboutSharedView />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => { getPublic.mockReset(); });

describe('AboutSharedView (link público)', () => {
  it('mostra a página na voz da criança, sem login', async () => {
    getPublic.mockResolvedValue({
      childId: 'c1',
      childName: 'Lia',
      updatedAt: '2026-12-10T10:00:00Z',
      content: { intro: 'Tenho 6 anos', likes: ['Dinossauros'], calms: [], bothers: ['Barulho alto me incomoda'], communication: [], helps: [], important: [] },
    });
    renderAt('tok');
    expect(await screen.findByRole('heading', { level: 1, name: 'Oi, eu sou Lia' })).toBeInTheDocument();
    expect(screen.getByText('Dinossauros')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'O que me incomoda' })).toBeInTheDocument();
    // Seção vazia não aparece.
    expect(screen.queryByRole('heading', { name: 'O que me acalma' })).not.toBeInTheDocument();
    expect(getPublic).toHaveBeenCalledWith('tok', expect.anything());
  });

  it('link revogado ou vencido (404): mensagem calma, sem dados', async () => {
    getPublic.mockImplementation(async () => { throw { response: { status: 404 } }; });
    renderAt('old');
    expect(await screen.findByRole('alert')).toHaveTextContent('Este link não está mais disponível.');
  });
});
