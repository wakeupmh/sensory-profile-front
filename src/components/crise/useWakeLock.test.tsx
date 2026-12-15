import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useWakeLock } from './useWakeLock';

type Sentinel = { released: boolean; release: ReturnType<typeof vi.fn> };

function makeSentinel(): Sentinel {
  const s: Sentinel = { released: false, release: vi.fn(async () => { s.released = true; }) };
  return s;
}

function setVisibility(value: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
}

describe('useWakeLock', () => {
  let request: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    request = vi.fn(async () => makeSentinel());
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    setVisibility('visible');
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'wakeLock');
    Reflect.deleteProperty(document, 'visibilityState');
    vi.restoreAllMocks();
  });

  it('pede a tela acesa quando ativo e solta ao desmontar', async () => {
    const { unmount } = renderHook(() => useWakeLock(true));
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));
    const sentinel = await request.mock.results[0].value;
    unmount();
    await waitFor(() => expect(sentinel.release).toHaveBeenCalled());
  });

  it('não pede nada quando inativo', () => {
    renderHook(() => useWakeLock(false));
    expect(request).not.toHaveBeenCalled();
  });

  it('pede de novo quando a aba volta a ficar visível', async () => {
    renderHook(() => useWakeLock(true));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    const first = await request.mock.results[0].value;
    first.released = true;

    setVisibility('hidden');
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(request).toHaveBeenCalledTimes(1);

    setVisibility('visible');
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  });

  it('sem suporte, não faz nada e não lança erro', () => {
    Reflect.deleteProperty(navigator, 'wakeLock');
    expect(() => renderHook(() => useWakeLock(true))).not.toThrow();
  });

  it('se o pedido falha, não lança erro', async () => {
    request.mockRejectedValueOnce(new Error('NotAllowedError'));
    const { unmount } = renderHook(() => useWakeLock(true));
    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(() => unmount()).not.toThrow();
  });
});
