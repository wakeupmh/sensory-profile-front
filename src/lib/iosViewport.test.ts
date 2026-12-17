import { afterEach, describe, expect, it, vi } from 'vitest';
import { installIosViewport, isIOS, isTextField } from './iosViewport';

function fakeWindow(userAgent: string, coarse = true): Window {
  return new Proxy(window, {
    get(target, key) {
      if (key === 'navigator') return { userAgent, platform: 'iPhone', maxTouchPoints: 5 };
      if (key === 'matchMedia') return () => ({ matches: coarse });
      const v = Reflect.get(target, key);
      return typeof v === 'function' ? v.bind(target) : v;
    },
  }) as Window;
}

describe('iosViewport', () => {
  let undo: (() => void) | undefined;
  afterEach(() => {
    undo?.();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.classList.remove('keyboard-open');
    vi.useRealTimers();
  });

  it('recognises text fields but not buttons or checkboxes', () => {
    const input = document.createElement('input');
    const check = document.createElement('input');
    check.type = 'checkbox';
    expect(isTextField(input)).toBe(true);
    expect(isTextField(document.createElement('textarea'))).toBe(true);
    expect(isTextField(check)).toBe(false);
    expect(isTextField(document.createElement('button'))).toBe(false);
    expect(isTextField(null)).toBe(false);
  });

  it('detects iPhone and iPad, not Android', () => {
    expect(isIOS({ userAgent: 'iPhone OS 18', platform: 'iPhone', maxTouchPoints: 5 } as Navigator)).toBe(true);
    expect(isIOS({ userAgent: 'Macintosh', platform: 'MacIntel', maxTouchPoints: 5 } as Navigator)).toBe(true);
    expect(isIOS({ userAgent: 'Android 15', platform: 'Linux', maxTouchPoints: 5 } as Navigator)).toBe(false);
  });

  it('stops iOS focus-zoom only on iOS', () => {
    document.head.innerHTML = '<meta name="viewport" content="width=device-width">';
    undo = installIosViewport(fakeWindow('Android 15'));
    expect(document.querySelector('meta')!.getAttribute('content')).toBe('width=device-width');
    undo();
    undo = installIosViewport(fakeWindow('iPhone OS 18'));
    expect(document.querySelector('meta')!.getAttribute('content')).toBe('width=device-width, maximum-scale=1');
  });

  it('marks the keyboard open while a text field has focus on touch', () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<input id="a"><input id="b"><button id="c">x</button>';
    undo = installIosViewport(fakeWindow('iPhone OS 18'));
    const root = document.documentElement;
    document.getElementById('a')!.focus();
    expect(root.classList.contains('keyboard-open')).toBe(true);
    document.getElementById('b')!.focus();
    vi.advanceTimersByTime(200);
    expect(root.classList.contains('keyboard-open')).toBe(true);
    document.getElementById('c')!.focus();
    vi.advanceTimersByTime(200);
    expect(root.classList.contains('keyboard-open')).toBe(false);
  });

  it('ignores focus on desktop', () => {
    document.body.innerHTML = '<input id="a">';
    undo = installIosViewport(fakeWindow('Windows', false));
    document.getElementById('a')!.focus();
    expect(document.documentElement.classList.contains('keyboard-open')).toBe(false);
  });
});
