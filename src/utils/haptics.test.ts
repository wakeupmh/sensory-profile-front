import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmTap } from './haptics';

const setVibrate = (value: unknown) => {
  Object.defineProperty(navigator, 'vibrate', { configurable: true, writable: true, value });
};
const setReducedMotion = (matches: boolean) => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((q: string) => ({
      matches: q.includes('prefers-reduced-motion') && matches,
      media: q,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
      onchange: null,
    })),
  });
};

describe('confirmTap', () => {
  beforeEach(() => {
    setReducedMotion(false);
    delete document.documentElement.dataset.reducedMotion;
  });
  afterEach(() => {
    setVibrate(undefined);
    vi.restoreAllMocks();
  });

  it('vibra 12 ms quando o aparelho tem vibração', () => {
    const vibrate = vi.fn().mockReturnValue(true);
    setVibrate(vibrate);
    confirmTap();
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(12);
  });

  it('não faz nada sem API de vibração', () => {
    setVibrate(undefined);
    expect(() => confirmTap()).not.toThrow();
  });

  it('não vibra quando o usuário prefere movimento reduzido (sistema)', () => {
    const vibrate = vi.fn();
    setVibrate(vibrate);
    setReducedMotion(true);
    confirmTap();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('não vibra quando o app marcou movimento reduzido', () => {
    const vibrate = vi.fn();
    setVibrate(vibrate);
    document.documentElement.dataset.reducedMotion = 'true';
    confirmTap();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('engole erro do navegador: confirmar nunca quebra o salvamento', () => {
    setVibrate(() => {
      throw new Error('blocked');
    });
    expect(() => confirmTap()).not.toThrow();
  });
});
