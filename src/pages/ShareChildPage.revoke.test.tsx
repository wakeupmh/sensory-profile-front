/** "Tirar todo o acesso" tira o acesso de um profissional: só chama a API depois da confirmação. */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const getToken = vi.fn().mockResolvedValue('tok');
vi.mock('../context/AuthContext', () => ({ useAuthContext: () => ({ getToken }) }));
const toast = { success: vi.fn(), error: vi.fn() };
vi.mock('../context/ToastContext', () => ({ useToast: () => toast }));

const revokeMock = vi.fn().mockResolvedValue(undefined);
const grantMock = vi.fn().mockResolvedValue(undefined);
vi.mock('../services/api', () => ({
  professionalApi: { list: vi.fn().mockResolvedValue([{ id: 'p1', name: 'Dra. Ana', status: 'accepted' }]) },
  childSharesApi: {
    list: vi.fn().mockResolvedValue([{ professionalId: 'p1', scopes: ['daily_logs'] }]),
    revoke: (...a: unknown[]) => revokeMock(...a),
    grant: (...a: unknown[]) => grantMock(...a),
  },
  childApi: { get: vi.fn().mockResolvedValue({ name: 'Leo' }) },
}));

import ShareChildPage from './ShareChildPage';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/children/c1/share']}>
      <Routes><Route path="/children/:childId/share" element={<ShareChildPage />} /></Routes>
    </MemoryRouter>,
  );
}

describe('ShareChildPage revogar tudo', () => {
  beforeEach(() => { revokeMock.mockClear(); grantMock.mockClear(); });

  it('abre confirmação com nome e criança; cancelar não chama a API', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /Dra\. Ana/ }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog.textContent).toMatch(/Dra\. Ana/);
    expect(dialog.textContent).toMatch(/Leo/);
    const cancel = screen.getByRole('button', { name: /cancelar|cancel/i });
    expect(cancel).toHaveFocus();
    await user.click(cancel);
    expect(revokeMock).not.toHaveBeenCalled();
  });

  it('confirmar chama a API', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /Dra\. Ana/ }));
    await screen.findByRole('alertdialog');
    expect(revokeMock).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /tirar acesso|revoke access/i }));
    await waitFor(() => expect(revokeMock).toHaveBeenCalledWith('tok', 'c1', 'p1'));
  });

  it('desligar o último escopo pede a mesma confirmação antes de revogar', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /registros diários|daily logs/i, pressed: true }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog.textContent).toMatch(/Dra\. Ana/);
    expect(revokeMock).not.toHaveBeenCalled();
    expect(grantMock).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /cancelar|cancel/i }));
    expect(revokeMock).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /registros diários|daily logs/i, pressed: true }));
    await screen.findByRole('alertdialog');
    await user.click(screen.getByRole('button', { name: /tirar acesso|revoke access/i }));
    await waitFor(() => expect(revokeMock).toHaveBeenCalledWith('tok', 'c1', 'p1'));
  });
});
