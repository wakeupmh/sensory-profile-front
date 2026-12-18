import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { createAccountFlag } from './createAccountFlag';

const authState = {
  isLoaded: true,
  session: { user: { id: 'user-a' } } as { user: { id: string } } | null,
  getToken: vi.fn(async () => 'tok-a'),
};

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => authState,
}));

describe('createAccountFlag', () => {
  beforeEach(() => {
    authState.isLoaded = true;
    authState.session = { user: { id: 'user-a' } };
    authState.getToken.mockReset().mockResolvedValue('tok-a');
  });

  it('does not leak previous user cached flag on first render after in-tab account switch', async () => {
    let resolveUserB!: (v: boolean) => void;
    const load = vi.fn((token: string | null) => {
      if (token === 'tok-a') return Promise.resolve(true);
      return new Promise<boolean>((resolve) => {
        resolveUserB = resolve;
      });
    });

    const flag = createAccountFlag(load);
    const { result, rerender, unmount } = renderHook(() => flag.useFlag());

    await waitFor(() => expect(result.current).toBe(true));
    expect(load).toHaveBeenCalledTimes(1);

    // Switch account in the same tab (both mounted rerender and fresh mount)
    authState.session = { user: { id: 'user-b' } };
    authState.getToken.mockResolvedValue('tok-b');
    rerender();
    expect(result.current).toBe(false);

    unmount();
    const fresh = renderHook(() => flag.useFlag());
    expect(fresh.result.current).toBe(false);

    await waitFor(() => expect(load).toHaveBeenCalledWith('tok-b'));
    await act(async () => {
      resolveUserB(false);
    });
    expect(fresh.result.current).toBe(false);
  });

  it('returns false immediately when signed out', async () => {
    const load = vi.fn().mockResolvedValue(true);
    const flag = createAccountFlag(load);
    const { result, rerender } = renderHook(() => flag.useFlag());

    await waitFor(() => expect(result.current).toBe(true));

    authState.session = null;
    rerender();
    expect(result.current).toBe(false);
  });
});
