import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../i18n';

const auth = vi.hoisted(() => ({
  getToken: async () => 'token-123',
  isLoaded: true,
  session: { user: { id: 'user-1' } },
  signOut: async () => undefined,
}));

const getLogs = vi.fn();

vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../../services/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../services/api')>();
  return {
    ...real,
    logApi: {
      ...real.logApi,
      getLogs: (...a: unknown[]) => getLogs(...a),
    },
  };
});

import PendingCrisesCard from './PendingCrisesCard';

const recent = new Date(Date.now() - 60 * 60 * 1000).toISOString();

function crisisLog(id: string, occurredAt: string) {
  return {
    id,
    childId: 'child-1',
    logType: 'abc',
    occurredAt,
    data: { antecedent: 'Não informado', behavior: 'Crise' },
    createdAt: occurredAt,
    updatedAt: occurredAt,
  };
}

function renderCard() {
  return render(
    <MemoryRouter>
      <PendingCrisesCard childId="child-1" />
    </MemoryRouter>,
  );
}

describe('PendingCrisesCard', () => {
  beforeEach(async () => {
    getLogs.mockReset();
    await i18n.changeLanguage('pt-BR');
  });

  it('asks for abc logs of this child from the last 7 days', async () => {
    getLogs.mockResolvedValue({ data: [], total: 0, page: 1, limit: 50 });
    renderCard();

    await waitFor(() => expect(getLogs).toHaveBeenCalledTimes(1));
    const [token, params] = getLogs.mock.calls[0];
    expect(token).toBe('token-123');
    expect(params).toMatchObject({ childId: 'child-1', logType: 'abc', limit: 50 });
    const from = Date.parse((params as { from: string }).from);
    expect(Math.abs(Date.now() - 7 * 24 * 60 * 60 * 1000 - from)).toBeLessThan(60_000);
  });

  it('renders nothing when there are no pending crises', async () => {
    getLogs.mockResolvedValue({
      data: [{ ...crisisLog('answered', recent), data: { antecedent: 'Barulho', behavior: 'Crise' } }],
      total: 1,
      page: 1,
      limit: 50,
    });
    const { container } = renderCard();

    await waitFor(() => expect(getLogs).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(screen.queryByText('Para completar quando puder')).not.toBeInTheDocument();
  });

  it('renders nothing when the request fails', async () => {
    getLogs.mockRejectedValue(new Error('offline'));
    const { container } = renderCard();

    await waitFor(() => expect(getLogs).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('lists links to each pending crisis', async () => {
    getLogs.mockResolvedValue({
      data: [crisisLog('log-1', recent), crisisLog('log-2', recent)],
      total: 2,
      page: 1,
      limit: 50,
    });
    renderCard();

    expect(await screen.findByRole('heading', { name: 'Para completar quando puder' })).toBeInTheDocument();
    expect(screen.getAllByText(/^Crise · /)).toHaveLength(2);
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/crise/completar/log-1',
      '/crise/completar/log-2',
    ]);
  });
});
