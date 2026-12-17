import { afterEach, describe, expect, it, vi } from 'vitest';
import { installRipple, motionReduced } from './ripple';

describe('ripple', () => {
  let undo: (() => void) | undefined;
  afterEach(() => {
    undo?.();
    document.body.innerHTML = '';
    delete document.documentElement.dataset.reducedMotion;
    vi.useRealTimers();
  });

  const press = (el: Element) =>
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 10, clientY: 10 }));

  it('leaves a ring where a button is pressed, then clears it', () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<button class="gumroad-btn"><span id="label">Ok</span></button>';
    undo = installRipple();
    press(document.getElementById('label')!);
    const btn = document.querySelector('.gumroad-btn')!;
    expect(btn.classList.contains('vela-ripple-host')).toBe(true);
    expect(btn.querySelectorAll('.vela-ripple')).toHaveLength(1);
    expect(btn.querySelector('.vela-ripple')!.getAttribute('aria-hidden')).toBe('true');
    vi.advanceTimersByTime(1000);
    expect(btn.querySelectorAll('.vela-ripple')).toHaveLength(0);
  });

  it('does nothing on plain elements, disabled buttons or with motion reduced', () => {
    document.body.innerHTML = '<p id="p">x</p><button class="gumroad-btn" disabled id="d">x</button><button class="gumroad-btn" id="b">x</button>';
    undo = installRipple();
    press(document.getElementById('p')!);
    press(document.getElementById('d')!);
    document.documentElement.dataset.reducedMotion = 'true';
    expect(motionReduced()).toBe(true);
    press(document.getElementById('b')!);
    expect(document.querySelectorAll('.vela-ripple')).toHaveLength(0);
  });
});
