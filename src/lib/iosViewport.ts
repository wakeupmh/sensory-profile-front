/**
 * What the iPhone needs that CSS alone cannot give:
 *
 * - `--vvh` / `--vv-top`: the part of the screen the keyboard leaves
 *   visible. Safari keeps `100dvh` and `position: fixed` at the full
 *   screen while the keyboard is up, so a bottom sheet ends up behind it.
 *   Sheets size and place themselves with these instead.
 * - `html.keyboard-open` while a text field has focus on a touch screen:
 *   the bottom bar and the floating "+" step aside instead of riding on
 *   top of the keyboard.
 * - No auto-zoom when a field gets focus (iOS zooms into any field under
 *   16px). Only on iOS, where pinch-zoom keeps working regardless; on
 *   Android `maximum-scale` would block zoom, so it is never set there.
 */

const TEXT_INPUT_TYPES = new Set(['text', 'search', 'email', 'tel', 'url', 'password', 'number', 'date', 'datetime-local', 'time', 'month', 'week', '']);

export function isTextField(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) return TEXT_INPUT_TYPES.has(el.type);
  return (el as HTMLElement).isContentEditable === true;
}

export function isIOS(nav: Navigator = navigator): boolean {
  return /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

export function installIosViewport(win: Window = window): () => void {
  const doc = win.document;
  const root = doc.documentElement;

  if (isIOS(win.navigator)) {
    const meta = doc.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (meta && !/maximum-scale/.test(meta.content)) meta.content = `${meta.content}, maximum-scale=1`;
  }

  const vv = win.visualViewport;
  const sync = () => {
    if (!vv) return;
    root.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
    root.style.setProperty('--vv-top', `${Math.round(vv.offsetTop)}px`);
  };
  sync();
  vv?.addEventListener('resize', sync);
  vv?.addEventListener('scroll', sync);

  const touch = win.matchMedia?.('(pointer: coarse)').matches ?? false;
  let blurTimer: number | undefined;
  const onFocusIn = (e: FocusEvent) => {
    if (!touch || !isTextField(e.target as Element)) return;
    win.clearTimeout(blurTimer);
    root.classList.add('keyboard-open');
    // Inside a sheet, bring the field above the keyboard once it has opened.
    const field = e.target as HTMLElement;
    if (field.closest('[role="dialog"]')) {
      win.setTimeout(() => field.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 320);
    }
  };
  // Moving from one field to the next must not flash the bar back in.
  const onFocusOut = () => {
    blurTimer = win.setTimeout(() => {
      if (!isTextField(doc.activeElement)) root.classList.remove('keyboard-open');
    }, 120);
  };
  doc.addEventListener('focusin', onFocusIn);
  doc.addEventListener('focusout', onFocusOut);

  return () => {
    vv?.removeEventListener('resize', sync);
    vv?.removeEventListener('scroll', sync);
    doc.removeEventListener('focusin', onFocusIn);
    doc.removeEventListener('focusout', onFocusOut);
    win.clearTimeout(blurTimer);
  };
}
