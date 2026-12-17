import { describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ fail: true }));

vi.mock('../supabase', () => {
  if (state.fail) throw new Error('network');
  return { supabase: { marker: 'client' } };
});

describe('loadSupabase', () => {
  it('a failed download is forgotten, so the next call downloads again', async () => {
    const { loadSupabase, onSupabaseLoaded } = await import('../loadSupabase');
    const seen = vi.fn();
    onSupabaseLoaded(seen);

    await expect(loadSupabase()).rejects.toThrow();
    expect(seen).not.toHaveBeenCalled();

    state.fail = false;
    vi.resetModules();
    // Same module instance of loadSupabase: only the inner import is retried.
    await expect(loadSupabase()).resolves.toEqual({ marker: 'client' });
    expect(seen).toHaveBeenCalledWith({ marker: 'client' });
  });
});
