import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { auth, pageState } = vi.hoisted(() => ({
  auth: {
    getToken: async () => 'token-123',
    isLoaded: true,
    session: { user: { id: 'user-1' } },
    signOut: async () => undefined,
  },
  pageState: {
    children: [{ id: 'child-1', name: 'Lucas Silva', birthDate: '2019-03-10', sensoryTriggers: 'secador de cabelo', calmingStrategies: 'peso nos ombros' }],
    childrenLoaded: true,
    childrenError: null as string | null,
    reloadChildren: () => undefined,
    selectedChildId: 'child-1',
    setSelectedChildId: () => undefined,
    effectiveChildId: 'child-1',
    getTokenRef: { current: async () => 'token-123' },
  },
}));

const medsList = vi.fn();
const comorbList = vi.fn();
const plansList = vi.fn();
const logsList = vi.fn();
const denialCreate = vi.fn();

vi.mock('../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../hooks/useDomainPage', () => ({ useDomainPage: () => pageState }));
vi.mock('../services/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../services/api')>();
  return {
    ...real,
    medicationApi: { ...real.medicationApi, list: (...a: unknown[]) => medsList(...a) },
    comorbidityApi: { ...real.comorbidityApi, list: (...a: unknown[]) => comorbList(...a) },
    educationPlanApi: { ...real.educationPlanApi, list: (...a: unknown[]) => plansList(...a) },
    logApi: { ...real.logApi, getLogs: (...a: unknown[]) => logsList(...a) },
    insuranceDenialApi: { ...real.insuranceDenialApi, create: (...a: unknown[]) => denialCreate(...a) },
  };
});

import MessagesPage from './MessagesPage';

const fullData = () => {
  medsList.mockResolvedValue([{ name: 'Risperidona', dosage: '0,5 mg', active: true }]);
  comorbList.mockResolvedValue([{ conditionName: 'TEA' }]);
  plansList.mockResolvedValue([{ schoolName: 'Colégio Azul', startDate: '2026-02-01' }]);
  logsList.mockResolvedValue({ data: [{ logType: 'abc', occurredAt: '2026-12-01T10:00:00Z', data: { behavior: 'Crise' } }], total: 1, page: 1, limit: 100 });
};

const emptyData = () => {
  medsList.mockResolvedValue([]);
  comorbList.mockResolvedValue([]);
  plansList.mockResolvedValue([]);
  logsList.mockResolvedValue({ data: [], total: 0, page: 1, limit: 100 });
};

async function openItem(user: ReturnType<typeof userEvent.setup>, title: string) {
  const card = (await screen.findByText(title)).closest('.scenario-item') as HTMLElement;
  await user.click(within(card).getByRole('button', { name: /^Abrir: / }));
  return card;
}

describe('MessagesPage', () => {
  beforeEach(() => {
    medsList.mockReset();
    comorbList.mockReset();
    plansList.mockReset();
    logsList.mockReset();
    denialCreate.mockReset().mockResolvedValue({});
    fullData();
  });

  it('mostra os cinco destinos e preenche com os dados da criança', async () => {
    const user = userEvent.setup();
    render(<MessagesPage />);
    for (const dest of ['Escola', 'Médico', 'Terapeuta', 'Plano de saúde', 'Família e rede']) {
      expect(await screen.findByRole('heading', { name: dest })).toBeInTheDocument();
    }
    await waitFor(() => expect(medsList).toHaveBeenCalledWith('token-123', { childId: 'child-1' }));

    const card = await openItem(user, 'Pedir renovação de receita');
    const text = (await within(card).findByRole('textbox')) as HTMLTextAreaElement;
    await waitFor(() => expect(text.value).toContain('Remédios'));
    expect(text.value).toContain('Lucas');
    expect(text.value).toContain('Remédios em uso: Risperidona 0,5 mg.');
    expect(text.value).not.toContain('undefined');
    expect(text.value).not.toContain('[[');
  });

  it('sem dados extras, a linha some e a mensagem continua sem marcador', async () => {
    emptyData();
    const user = userEvent.setup();
    render(<MessagesPage />);
    const card = await openItem(user, 'Pedir renovação de receita');
    const text = (within(card).getByRole('textbox') as HTMLTextAreaElement).value;
    expect(text).not.toContain('Remédios');
    expect(text).toContain('Lucas');
    expect(text).not.toContain('[[');
  });

  it('copia e abre no WhatsApp com o texto editado', async () => {
    const user = userEvent.setup();
    // Depois do setup: o userEvent instala o próprio clipboard.
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<MessagesPage />);
    const card = await openItem(user, 'Remarcar sessão');
    const text = within(card).getByRole('textbox') as HTMLTextAreaElement;
    await user.clear(text);
    await user.type(text, 'Oi & tchau');

    await user.click(within(card).getByRole('button', { name: 'Copiar' }));
    expect(writeText).toHaveBeenCalledWith('Oi & tchau');
    expect(await screen.findByText('Texto copiado.')).toBeInTheDocument();

    await user.click(within(card).getByRole('button', { name: 'Abrir no WhatsApp' }));
    expect(open).toHaveBeenCalledWith('https://wa.me/?text=Oi%20%26%20tchau', '_blank', 'noopener,noreferrer');
    open.mockRestore();
  });

  it('roteiro de ligação do plano preenche a frase e salva o protocolo como negativa', async () => {
    const user = userEvent.setup();
    render(<MessagesPage />);
    const card = await openItem(user, 'Pedir autorização de terapia');
    await user.click(within(card).getByRole('tab', { name: 'Roteiro de ligação' }));

    expect(within(card).getByText('Tenha em mãos')).toBeInTheDocument();
    expect(within(card).getByText(/Estou ligando para pedir autorização de terapia para Lucas/)).toBeInTheDocument();

    await user.type(within(card).getByLabelText('Anote o protocolo'), 'PROT-778');
    await user.click(within(card).getByRole('button', { name: 'Salvar como negativa do plano' }));
    await waitFor(() =>
      expect(denialCreate).toHaveBeenCalledWith(
        'token-123',
        expect.objectContaining({ childId: 'child-1', item: 'Terapia', protocol: 'PROT-778', status: 'open' }),
      ),
    );
    expect(await within(card).findByText(/Negativa salva/)).toBeInTheDocument();

    // Um segundo toque não cria a mesma negativa de novo.
    expect(within(card).getByRole('button', { name: 'Salvar como negativa do plano' })).toBeDisabled();
    expect(denialCreate).toHaveBeenCalledTimes(1);
  });

  it('roteiro de escola não oferece salvar negativa', async () => {
    const user = userEvent.setup();
    render(<MessagesPage />);
    const card = await openItem(user, 'Pedir reunião');
    await user.click(within(card).getByRole('tab', { name: 'Roteiro de ligação' }));
    expect(within(card).queryByRole('button', { name: 'Salvar como negativa do plano' })).toBeNull();
    expect(within(card).getByLabelText('Anote o protocolo')).toBeInTheDocument();
  });
});
