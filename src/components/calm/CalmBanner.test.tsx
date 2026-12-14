import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import '../../i18n';
import CalmBanner from './CalmBanner';
import { getCalmState, resetCalmState, setCalmUntil } from '../../utils/calmMode';

const api = vi.hoisted(() => ({ getPreferences: vi.fn(), setCalmUntil: vi.fn() }));
const auth = vi.hoisted(() => ({ getToken: async () => 't', isLoaded: true, session: { user: { id: 'u1' } } }));
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../../services/api', () => ({ notificationApi: api }));

const tomorrow = () => new Date(Date.now() + 20 * 3600_000).toISOString();

beforeEach(() => {
  localStorage.clear();
  resetCalmState();
  api.getPreferences.mockReset();
  api.setCalmUntil.mockReset().mockResolvedValue({});
});

describe('CalmBanner: o mesmo modo em todos os aparelhos', () => {
  it('ligado em outro aparelho: aparece aqui ao abrir o app', async () => {
    api.getPreferences.mockResolvedValue({ email: null, reminderEmailsEnabled: true, calmUntil: tomorrow() });
    render(<CalmBanner />);
    expect(await screen.findByText('Modo dia difícil ligado')).toBeInTheDocument();
    expect(api.setCalmUntil).not.toHaveBeenCalled();
  });

  it('desligado em outro aparelho: some daqui quando o app volta para a frente', async () => {
    api.getPreferences.mockResolvedValueOnce({ email: null, reminderEmailsEnabled: true, calmUntil: tomorrow() });
    render(<CalmBanner />);
    await screen.findByText('Modo dia difícil ligado');
    api.getPreferences.mockResolvedValueOnce({ email: null, reminderEmailsEnabled: true, calmUntil: null });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => expect(screen.queryByText('Modo dia difícil ligado')).not.toBeInTheDocument());
  });

  it('ligado aqui sem rede: envia ao voltar, e não adota o servidor antigo', async () => {
    const until = tomorrow();
    setCalmUntil(until);
    render(<CalmBanner />);
    await waitFor(() => expect(api.setCalmUntil).toHaveBeenCalledWith('t', until));
    expect(api.getPreferences).not.toHaveBeenCalled();
    await waitFor(() => expect(getCalmState()).toEqual({ until }));
  });
});
