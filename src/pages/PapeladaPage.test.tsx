import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';

const auth = vi.hoisted(() => ({
  getToken: async () => 'token-123',
  isLoaded: true,
  session: { user: { id: 'user-1' } },
  signOut: async () => undefined,
}));

const childList = vi.fn();
const docList = vi.fn();
const medList = vi.fn();

vi.mock('../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../services/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../services/api')>();
  return {
    ...real,
    childApi: { ...real.childApi, list: (...a: unknown[]) => childList(...a) },
    documentApi: { ...real.documentApi, list: (...a: unknown[]) => docList(...a) },
    medicationApi: { ...real.medicationApi, list: (...a: unknown[]) => medList(...a) },
  };
});

import PapeladaPage from './PapeladaPage';

function renderPage() {
  return render(<MemoryRouter><PapeladaPage /></MemoryRouter>);
}

beforeEach(async () => {
  await i18n.changeLanguage('pt-BR');
  childList.mockReset().mockResolvedValue([
    { id: 'c1', name: 'Lia Souza' },
    { id: 'c2', name: 'Pedro Lima' },
  ]);
  docList.mockReset().mockImplementation(async (_t: string, params: { childId: string }) => (
    params.childId === 'c1'
      ? [
        { id: 'd1', childId: 'c1', title: 'Laudo neuropediatra', expiresAt: '2020-01-01', mimeType: 'application/pdf' },
        { id: 'd2', childId: 'c1', title: 'Carteira CIPTEA', expiresAt: '2099-06-01', mimeType: 'image/jpeg' },
        { id: 'd3', childId: 'c1', title: 'Foto', mimeType: 'image/jpeg' },
      ]
      : []
  ));
  medList.mockReset().mockImplementation(async (_t: string, params: { childId: string }) => (
    params.childId === 'c2'
      ? [
        { id: 'm1', childId: 'c2', name: 'Risperidona', active: true, endDate: '2020-02-01' },
        { id: 'm2', childId: 'c2', name: 'Melatonina', active: false, endDate: '2020-02-01' },
      ]
      : []
  ));
});

describe('PapeladaPage', () => {
  it('agrupa por vencido, próximos 30 dias e mais adiante, com próximo passo e link', async () => {
    renderPage();
    const overdue = await screen.findByRole('heading', { name: 'Vencido' });
    const overdueSection = overdue.closest('section') as HTMLElement;
    expect(within(overdueSection).getByText('Laudo neuropediatra')).toBeInTheDocument();
    expect(within(overdueSection).getByText('Risperidona')).toBeInTheDocument();
    expect(within(overdueSection).getByText('Pedir laudo atualizado na próxima consulta.')).toBeInTheDocument();
    expect(within(overdueSection).getByText('Ver com o médico se continua.')).toBeInTheDocument();

    const later = screen.getByRole('heading', { name: 'Mais adiante' }).closest('section') as HTMLElement;
    expect(within(later).getByText('Carteira CIPTEA')).toBeInTheDocument();
    expect(within(later).getByText('Renovar a carteirinha (CIPTEA).')).toBeInTheDocument();

    expect(screen.queryByRole('heading', { name: 'Próximos 30 dias' })).not.toBeInTheDocument();
    expect(screen.queryByText('Foto')).not.toBeInTheDocument();
    expect(screen.queryByText('Melatonina')).not.toBeInTheDocument();

    const docLink = within(overdueSection).getByRole('link', { name: 'Abrir o documento' });
    expect(docLink).toHaveAttribute('href', '/documents?childId=c1');
    expect(within(overdueSection).getByRole('link', { name: 'Abrir remédios' })).toHaveAttribute('href', '/medical?childId=c2');
    expect(within(overdueSection).getByText('Documento · Lia')).toBeInTheDocument();
    expect(within(overdueSection).getByText('Remédio · Pedro')).toBeInTheDocument();
  });

  it('sem nada com validade, mostra o estado vazio', async () => {
    docList.mockResolvedValue([]);
    medList.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(
      'Nada vencendo. Quando você cadastrar uma data de validade, ela aparece aqui.',
    )).toBeInTheDocument();
  });

  it('falha ao carregar mostra tentar de novo', async () => {
    const user = userEvent.setup();
    childList.mockRejectedValueOnce(new Error('offline'));
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('heading', { name: 'Vencido' })).toBeInTheDocument();
  });
});
