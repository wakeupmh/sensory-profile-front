import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkForNewBuild, isBusyPath, publishedMainScript } from './freshness';

function running(src: string | null) {
  document.querySelectorAll('script[data-test]').forEach((s) => s.remove());
  if (!src) return;
  const s = document.createElement('script');
  s.type = 'module';
  s.setAttribute('src', src);
  s.dataset.test = '1';
  document.head.appendChild(s);
}

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

const html = (hash: string) => `<script type="module" crossorigin src="/assets/index-${hash}.js"></script>`;

afterEach(() => running(null));

describe('checkForNewBuild', () => {
  it('reloads once when the published build differs from the running one', async () => {
    running('/assets/index-OLD.js');
    const reload = vi.fn();
    const storage = memoryStorage();
    const opts = { reason: 'load' as const, fetchHtml: async () => html('NEW'), reload, storage, pathname: '/' };
    expect(await checkForNewBuild(opts)).toBe(true);
    expect(await checkForNewBuild(opts)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does nothing on the same build, in dev, or offline', async () => {
    const reload = vi.fn();
    running('/assets/index-SAME.js');
    expect(await checkForNewBuild({ reason: 'load', fetchHtml: async () => html('SAME'), reload, storage: memoryStorage() })).toBe(false);
    expect(await checkForNewBuild({ reason: 'load', fetchHtml: async () => { throw new Error('offline'); }, reload, storage: memoryStorage() })).toBe(false);
    running('/src/main.tsx');
    expect(await checkForNewBuild({ reason: 'load', fetchHtml: async () => html('NEW'), reload, storage: memoryStorage() })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('does not interrupt a crisis or a form when coming back from background', async () => {
    running('/assets/index-OLD.js');
    const reload = vi.fn();
    for (const pathname of ['/crise', '/forms/abc', '/pausa']) {
      expect(isBusyPath(pathname)).toBe(true);
      expect(await checkForNewBuild({ reason: 'return', fetchHtml: async () => html('NEW'), reload, storage: memoryStorage(), pathname })).toBe(false);
    }
    expect(await checkForNewBuild({ reason: 'return', fetchHtml: async () => html('NEW'), reload, storage: memoryStorage(), pathname: '/dashboard' })).toBe(true);
  });

  it('reads the main script from published html', () => {
    expect(publishedMainScript(html('Ab_c-1'))).toBe('/assets/index-Ab_c-1.js');
    expect(publishedMainScript('<html></html>')).toBeNull();
  });
});
