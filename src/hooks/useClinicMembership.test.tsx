import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const listMine = vi.fn();
vi.mock('../services/api', () => ({ clinicApi: { listMine: (...a: unknown[]) => listMine(...a) } }));
let userId = 'u1';
vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 't', isLoaded: true, session: { user: { id: userId } } }),
}));

import { useClinicMembership, resetClinicMembershipCache } from './useClinicMembership';

beforeEach(() => {
  resetClinicMembershipCache();
  listMine.mockReset();
  userId = 'u1';
});

describe('useClinicMembership', () => {
  it('deduplica chamadas concorrentes (Menu + BottomNav) e mantém cache na sessão', async () => {
    listMine.mockResolvedValueOnce([{ id: 'clinic-1' }]);
    const menu = renderHook(() => useClinicMembership());
    const bottomNav = renderHook(() => useClinicMembership());
    await waitFor(() => {
      expect(menu.result.current).toBe(true);
      expect(bottomNav.result.current).toBe(true);
    });
    expect(listMine).toHaveBeenCalledTimes(1);

    menu.unmount();
    bottomNav.unmount();
    const afterNav = renderHook(() => useClinicMembership());
    await waitFor(() => expect(afterNav.result.current).toBe(true));
    expect(listMine).toHaveBeenCalledTimes(1);
  });

  it('não herda o cache da conta anterior ao trocar de usuário', async () => {
    listMine.mockResolvedValueOnce([{ id: 'clinic-1' }]);
    const first = renderHook(() => useClinicMembership());
    await waitFor(() => expect(first.result.current).toBe(true));
    first.unmount();

    userId = 'u2';
    listMine.mockResolvedValueOnce([]);
    const second = renderHook(() => useClinicMembership());
    await waitFor(() => expect(listMine).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(second.result.current).toBe(false));
  });

  it('reset depois de aceitar um convite atualiza o hook já montado', async () => {
    listMine.mockResolvedValueOnce([]);
    const nav = renderHook(() => useClinicMembership());
    await waitFor(() => expect(nav.result.current).toBe(false));

    listMine.mockResolvedValueOnce([{ id: 'clinic-1' }]);
    act(() => resetClinicMembershipCache());
    await waitFor(() => expect(nav.result.current).toBe(true));
  });
});
