import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { InsuranceDenial } from '../types/rights';
import { rightsProgressKey } from '../components/rights/rightsProgress';

const { auth, pageState } = vi.hoisted(() => ({
  auth: {
    getToken: async () => 'token-123',
    isLoaded: true,
    session: { user: { id: 'user-1' } },
    signOut: async () => undefined,
  },
  pageState: {
    children: [{ id: 'child-1', name: 'Lucas Silva' }],
    childrenLoaded: true,
    childrenError: null as string | null,
    reloadChildren: () => undefined,
    selectedChildId: 'child-1',
    setSelectedChildId: () => undefined,
    effectiveChildId: 'child-1',
    getTokenRef: { current: async () => 'token-123' },
  },
}));

const listMock = vi.fn();
const createMock = vi.fn();
const updateMock = vi.fn();
const removeMock = vi.fn();

vi.mock('../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../hooks/useDomainPage', () => ({ useDomainPage: () => pageState }));
vi.mock('../services/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../services/api')>();
  return {
    ...real,
    insuranceDenialApi: {
      list: (...args: unknown[]) => listMock(...args),
      create: (...args: unknown[]) => createMock(...args),
      update: (...args: unknown[]) => updateMock(...args),
      remove: (...args: unknown[]) => removeMock(...args),
    },
  };
});

import RightsPage from './RightsPage';

const denial = (over: Partial<InsuranceDenial> = {}): InsuranceDenial => ({
  id: 'd-1',
  childId: 'child-1',
  deniedOn: '2026-11-03',
  insurer: 'Plano Azul',
  item: 'Terapia ocupacional',
  protocol: '2026-0042',
  reason: 'Limite de sessões',
  status: 'open',
  notes: null,
  createdAt: '2026-11-03T12:00:00Z',
  updatedAt: '2026-11-03T12:00:00Z',
  ...over,
});

describe('RightsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    listMock.mockReset().mockResolvedValue([denial()]);
    createMock.mockReset().mockResolvedValue(denial({ id: 'd-2' }));
    updateMock.mockReset().mockResolvedValue(denial());
    removeMock.mockReset().mockResolvedValue(undefined);
  });

  it('mostra as quatro listas e o aviso em cada uma', async () => {
    render(<RightsPage />);
    expect(screen.getByRole('heading', { name: 'Carteira CIPTEA' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'BPC/LOAS' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Plano de saúde' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Atendimento prioritário' })).toBeInTheDocument();
    const disclaimers = screen.getAllByText(/Informação geral, não é orientação jurídica/);
    expect(disclaimers.length).toBeGreaterThanOrEqual(4);
  });

  it('marca um passo e guarda o progresso por criança', async () => {
    const user = userEvent.setup();
    render(<RightsPage />);
    const card = screen.getByRole('region', { name: 'Carteira CIPTEA' });
    const box = within(card).getByLabelText('Descubra qual órgão emite a CIPTEA na sua cidade ou no seu estado.');
    await user.click(box);
    expect(box).toBeChecked();
    expect(JSON.parse(localStorage.getItem(rightsProgressKey('child-1')) ?? '[]')).toEqual(['ciptea.steps.find']);
    expect(within(card).getByText('1 de 9 feitos')).toBeInTheDocument();
  });

  it('lista, cria, edita, apaga e gera reclamação para negativas', async () => {
    const user = userEvent.setup();
    render(<RightsPage />);

    // Lista
    expect(await screen.findByText('Terapia ocupacional')).toBeInTheDocument();
    expect(listMock).toHaveBeenCalledWith('token-123', 'child-1', expect.anything());

    // Criar: validação primeiro (item obrigatório)
    await user.click(screen.getByRole('button', { name: 'Nova negativa' }));
    await user.click(screen.getByRole('button', { name: 'Salvar negativa' }));
    expect(screen.getByText('Escreva o que foi negado.')).toBeInTheDocument();
    expect(createMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('O que foi negado'), 'Fonoaudiologia');
    await user.type(screen.getByLabelText('Protocolo'), '2026-0099');
    listMock.mockResolvedValueOnce([denial({ id: 'd-2', item: 'Fonoaudiologia', protocol: '2026-0099' }), denial()]);
    await user.click(screen.getByRole('button', { name: 'Salvar negativa' }));

    await waitFor(() =>
      expect(createMock).toHaveBeenCalledWith(
        'token-123',
        expect.objectContaining({ childId: 'child-1', item: 'Fonoaudiologia', protocol: '2026-0099', status: 'open' }),
      ),
    );
    expect(await screen.findByText('Fonoaudiologia')).toBeInTheDocument();

    // Editar: PATCH sem childId
    const rows = screen.getAllByRole('listitem').filter((li) => li.classList.contains('denial-row'));
    const firstRow = rows.find((r) => within(r).queryByText('Fonoaudiologia')) as HTMLElement;
    await user.click(within(firstRow).getByRole('button', { name: /^Editar a negativa/ }));
    expect(screen.getByRole('heading', { name: 'Editar negativa' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Situação'), 'resolved');
    listMock.mockResolvedValue([denial({ id: 'd-2', item: 'Fonoaudiologia', protocol: '2026-0099', status: 'resolved' }), denial()]);
    await user.click(screen.getByRole('button', { name: 'Salvar negativa' }));
    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    const rowAfterEdit = (await screen.findByText('Fonoaudiologia')).closest('li') as HTMLElement;
    const [, id, patch] = updateMock.mock.calls[0];
    expect(id).toBe('d-2');
    expect(patch).toMatchObject({ status: 'resolved', item: 'Fonoaudiologia' });
    expect(patch).not.toHaveProperty('childId');

    // Gerar reclamação: textos com nome da criança e dados da negativa
    await user.click(within(rowAfterEdit).getByRole('button', { name: /^Gerar reclamação da negativa/ }));
    const ouvidoria = screen.getByRole('textbox', { name: /Texto: Para a ouvidoria do plano/ }) as HTMLTextAreaElement;
    expect(ouvidoria.value).toContain('Lucas Silva');
    expect(ouvidoria.value).toContain('Negado: Fonoaudiologia.');
    const ans = screen.getByRole('textbox', { name: /Texto: Para a ANS/ }) as HTMLTextAreaElement;
    expect(ans.value).toContain('0800 701 9656');
    expect(ouvidoria.value).not.toContain('undefined');

    // Apagar: pede confirmação antes
    await user.click(within(rowAfterEdit).getByRole('button', { name: /^Apagar a negativa/ }));
    expect(removeMock).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Sim, apagar' }));
    await waitFor(() => expect(removeMock).toHaveBeenCalledWith('token-123', 'd-2'));
  });

  it('mostra a lista vazia quando não há negativas', async () => {
    listMock.mockResolvedValue([]);
    render(<RightsPage />);
    expect(await screen.findByText('Nenhuma negativa registrada.')).toBeInTheDocument();
  });
});
