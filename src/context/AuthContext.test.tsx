import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { AuthProvider, useAuthContext } from './AuthContext';
import { queueLog, getQueuedLogs } from '../services/offlineLogQueue';
import { selectedChildStorageKey } from '../hooks/useDomainPage';
import { api } from '../services/http';

const refreshSession = vi.hoisted(() => vi.fn());

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signOut: () => Promise.resolve({ error: null }),
      refreshSession,
    },
  },
}));

describe('signOut', () => {
  it('removes the offline log queue, form drafts and the selected child from the device', async () => {
    queueLog({ childId: 'c1' } as never, { userId: 'u1', delegateChildId: null });
    localStorage.setItem('draft:sensory_assessment:u1', '{"payload":{}}');
    localStorage.setItem('draft:anamnese:u1', '{"payload":{}}');
    localStorage.setItem(selectedChildStorageKey('u1'), 'c1');
    localStorage.setItem('delegateChild', '{"id":"c2","name":"Ana"}');
    localStorage.setItem('caregiverChildren', '[{"id":"c2","name":"Ana"}]');
    localStorage.setItem('sensory-profile-theme', 'dark');

    let signOut: () => Promise<void> = async () => {};
    function Grab() {
      signOut = useAuthContext().signOut;
      return null;
    }
    render(<AuthProvider><Grab /></AuthProvider>);
    await act(() => signOut());

    expect(getQueuedLogs()).toEqual([]);
    expect(localStorage.getItem('offline-log-queue')).toBeNull();
    expect(localStorage.getItem('draft:sensory_assessment:u1')).toBeNull();
    expect(localStorage.getItem('draft:anamnese:u1')).toBeNull();
    expect(localStorage.getItem(selectedChildStorageKey('u1'))).toBeNull();
    expect(localStorage.getItem('delegateChild')).toBeNull();
    expect(localStorage.getItem('caregiverChildren')).toBeNull();
    expect(localStorage.getItem('sensory-profile-theme')).toBe('dark');
  });
});

describe('a 401 from the server', () => {
  async function answer401() {
    const original = api.defaults.adapter;
    api.defaults.adapter = (config) =>
      Promise.reject(Object.assign(new Error('401'), { isAxiosError: true, config, response: { status: 401, config } }));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await api.get('/api/children', { headers: { Authorization: 'Bearer t' } }).catch(() => {});
    api.defaults.adapter = original;
    // Let the handler's awaits settle.
    for (let i = 0; i < 10; i++) await Promise.resolve();
  }

  it('signs out and clears health data when the session cannot be renewed', async () => {
    refreshSession.mockResolvedValue({ data: { session: null }, error: new Error('expired') });
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, pathname: '/children', assign });
    localStorage.setItem('draft:anamnese:u1', '{"payload":{}}');

    render(<AuthProvider><span /></AuthProvider>);
    await act(answer401);

    expect(localStorage.getItem('draft:anamnese:u1')).toBeNull();
    expect(assign).toHaveBeenCalledWith('/sign-in');
    vi.unstubAllGlobals();
  });

  it('keeps the person signed in when the session renews', async () => {
    refreshSession.mockResolvedValue({ data: { session: { access_token: 'new' } }, error: null });
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, pathname: '/children', assign });
    localStorage.setItem('draft:anamnese:u1', '{"payload":{}}');

    render(<AuthProvider><span /></AuthProvider>);
    await act(answer401);

    expect(localStorage.getItem('draft:anamnese:u1')).not.toBeNull();
    expect(assign).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    localStorage.clear();
  });
});
