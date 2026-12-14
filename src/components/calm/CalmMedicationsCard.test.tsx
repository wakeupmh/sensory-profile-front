import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import { ToastProvider } from '../../context/ToastContext';
import CalmMedicationsCard from './CalmMedicationsCard';
import type { ChildData } from '../../services/api';

const api = vi.hoisted(() => ({
  medicationApi: { list: vi.fn() },
  medicationDoseApi: { list: vi.fn(), give: vi.fn() },
}));
vi.mock('../../services/api', () => api);
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => ({ getToken: async () => 'tok' }) }));

const kids = [{ id: 'c1', name: 'Ana' }] as ChildData[];
const med = { id: 'm1', childId: 'c1', name: 'Risperidona', dosage: '1 mg', active: true };

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

beforeEach(() => {
  vi.clearAllMocks();
  api.medicationApi.list.mockResolvedValue([med]);
});

const renderCard = () => render(<ToastProvider><CalmMedicationsCard childrenList={kids} /></ToastProvider>);

describe('CalmMedicationsCard', () => {
  it('quando o histórico de doses não carrega, não diz que não houve dose', async () => {
    api.medicationDoseApi.list.mockRejectedValue(new Error('offline'));
    renderCard();
    await waitFor(() => expect(screen.getByText('Risperidona')).toBeInTheDocument());
    expect(screen.getByText('Não deu para ver a última dose. Confira antes de dar.')).toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma dose registrada/)).not.toBeInTheDocument();
  });

  it('diz "ontem" quando a última dose foi ontem à noite', async () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(22, 0, 0, 0);
    api.medicationDoseApi.list.mockResolvedValue([{ id: 'd1', medicationId: 'm1', givenAt: yesterday.toISOString() }]);
    renderCard();
    await waitFor(() => expect(screen.getByText(/^Última dose ontem às/)).toBeInTheDocument());
  });

  it('quando a lista de remédios não carrega, não diz que não há remédio', async () => {
    api.medicationApi.list.mockRejectedValue(new Error('offline'));
    api.medicationDoseApi.list.mockResolvedValue([]);
    renderCard();
    await waitFor(() => expect(screen.getByText('Não deu para carregar os remédios agora.')).toBeInTheDocument());
    expect(screen.queryByText('Nenhum remédio ativo cadastrado.')).not.toBeInTheDocument();
  });
});
