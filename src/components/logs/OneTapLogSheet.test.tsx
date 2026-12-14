import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../i18n';
import OneTapLogSheet, { ONE_TAP_CHILD_KEY } from './OneTapLogSheet';
import { clearLogQueue, getQueuedLogs } from '../../services/offlineLogQueue';

const createLog = vi.fn();
const deleteLog = vi.fn();
const success = vi.fn();
const info = vi.fn();
const error = vi.fn();
const navigate = vi.fn();

// Stable like the real context: effects depend on getToken's identity.
const stableAuth = vi.hoisted(() => ({ getToken: async () => 'tok', session: { user: { id: 'u1' } } }));

vi.mock('../../services/api', () => ({
  logApi: {
    createLog: (...a: unknown[]) => createLog(...a),
    deleteLog: (...a: unknown[]) => deleteLog(...a),
  },
}));
vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => stableAuth,
}));
vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({ success, info, error }),
}));
vi.mock('react-router-dom', async (orig) => ({
  ...(await orig<typeof import('react-router-dom')>()),
  useNavigate: () => navigate,
}));

const kids = [
  { id: 'c1', name: 'Ana' },
  { id: 'c2', name: 'Bia' },
];

function renderSheet(props: Partial<React.ComponentProps<typeof OneTapLogSheet>> = {}) {
  const onClose = vi.fn();
  render(
    <MemoryRouter>
      <OneTapLogSheet open onClose={onClose} childrenList={kids} onMore={vi.fn()} {...props} />
    </MemoryRouter>,
  );
  return { onClose };
}

type Action = { label: string; onClick: () => void };
const lastActions = (): Action[] => success.mock.calls[success.mock.calls.length - 1][2].actions;

describe('OneTapLogSheet', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.clearAllMocks();
    localStorage.clear();
    createLog.mockResolvedValue({ id: 'log-1' });
    deleteLog.mockResolvedValue(undefined);
  });

  it('saves a sleep entry for the selected child with one tap, timestamped now', async () => {
    const before = Date.now();
    const { onClose } = renderSheet();
    fireEvent.click(screen.getByRole('button', { name: /Sono/ }));
    await waitFor(() => expect(createLog).toHaveBeenCalledTimes(1));
    const [token, payload] = createLog.mock.calls[0];
    expect(token).toBe('tok');
    expect(payload).toMatchObject({ childId: 'c1', logType: 'sleep', data: {}, notes: null });
    const at = Date.parse(payload.occurredAt);
    expect(at).toBeGreaterThanOrEqual(before);
    expect(at).toBeLessThanOrEqual(Date.now());
    expect(onClose).toHaveBeenCalled();
  });

  it('offline: keeps the tap in the outbox instead of failing', async () => {
    clearLogQueue();
    createLog.mockRejectedValue(new TypeError('Failed to fetch'));
    const { onClose } = renderSheet();
    fireEvent.click(screen.getByRole('button', { name: /Sono/ }));
    await waitFor(() => expect(info).toHaveBeenCalledWith(expect.stringMatching(/salvo no aparelho/)));
    expect(error).not.toHaveBeenCalled();
    expect(success).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
    expect(getQueuedLogs().map((q) => q.payload)).toEqual([expect.objectContaining({ childId: 'c1', logType: 'sleep' })]);
    clearLogQueue();
  });

  it('maps a crisis to a complete ABC entry', async () => {
    renderSheet();
    fireEvent.click(screen.getByRole('button', { name: /Crise/ }));
    await waitFor(() => expect(createLog).toHaveBeenCalled());
    expect(createLog.mock.calls[0][1]).toMatchObject({
      logType: 'abc',
      data: { antecedent: 'Não informado', behavior: 'Crise', consequence: 'Não informado' },
    });
  });

  it('saves mood on the second tap with the chosen level', async () => {
    renderSheet();
    fireEvent.click(screen.getByRole('button', { name: /Humor/ }));
    expect(createLog).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Bem' }));
    await waitFor(() => expect(createLog).toHaveBeenCalled());
    expect(createLog.mock.calls[0][1]).toMatchObject({ logType: 'mood', data: { level: 4 } });
  });

  it('undo deletes the saved entry; details opens its edit form', async () => {
    renderSheet();
    fireEvent.click(screen.getByRole('button', { name: /Alimentação/ }));
    await waitFor(() => expect(success).toHaveBeenCalled());
    const [undo, details] = lastActions();
    expect(undo.label).toBe('Desfazer');
    undo.onClick();
    await waitFor(() => expect(deleteLog).toHaveBeenCalledWith('tok', 'log-1'));
    expect(info).toHaveBeenCalled();
    expect(details.label).toBe('Adicionar detalhes');
    details.onClick();
    expect(navigate).toHaveBeenCalledWith('/logs?edit=log-1');
  });

  it('remembers the chosen child for the next time', async () => {
    const first = renderSheet();
    fireEvent.click(screen.getByRole('radio', { name: 'Bia' }));
    expect(localStorage.getItem(ONE_TAP_CHILD_KEY)).toBe('c2');
    fireEvent.click(screen.getByRole('button', { name: /Sono/ }));
    await waitFor(() => expect(createLog).toHaveBeenCalled());
    expect(createLog.mock.calls[0][1].childId).toBe('c2');
    expect(first.onClose).toHaveBeenCalled();
  });

  it('starts on the remembered child', () => {
    localStorage.setItem(ONE_TAP_CHILD_KEY, 'c2');
    renderSheet({ preferredChildId: 'c1' });
    expect(screen.getByRole('radio', { name: 'Bia' })).toHaveAttribute('aria-checked', 'true');
  });
});
