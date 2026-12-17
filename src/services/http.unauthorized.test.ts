import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InternalAxiosRequestConfig } from 'axios';
import { api, setUnauthorizedHandler } from './http';

/** Answers every request with the given status, without a network. */
function respondWith(status: number) {
  api.defaults.adapter = (config: InternalAxiosRequestConfig) =>
    Promise.reject(
      Object.assign(new Error(`HTTP ${status}`), {
        isAxiosError: true,
        config,
        response: { status, data: {}, headers: {}, config, statusText: '' },
      }),
    );
}

describe('a 401 on an authenticated call', () => {
  const original = api.defaults.adapter;
  afterEach(() => {
    api.defaults.adapter = original;
    vi.restoreAllMocks();
  });

  it('tells the registered handler, once per response', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = vi.fn();
    const stop = setUnauthorizedHandler(handler);
    respondWith(401);

    await expect(api.get('/api/children', { headers: { Authorization: 'Bearer t' } })).rejects.toThrow();
    expect(handler).toHaveBeenCalledTimes(1);
    stop();
  });

  it('ignores a 401 from a call that sent no credentials (public links)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = vi.fn();
    const stop = setUnauthorizedHandler(handler);
    respondWith(401);

    await expect(api.get('/api/smart-forms/parts/public/x')).rejects.toThrow();
    expect(handler).not.toHaveBeenCalled();
    stop();
  });

  it('ignores other errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = vi.fn();
    const stop = setUnauthorizedHandler(handler);
    respondWith(403);

    await expect(api.get('/api/children', { headers: { Authorization: 'Bearer t' } })).rejects.toThrow();
    expect(handler).not.toHaveBeenCalled();
    stop();
  });
});
