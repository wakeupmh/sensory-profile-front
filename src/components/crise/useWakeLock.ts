import { useEffect } from 'react';

interface WakeLockSentinelLike {
  released?: boolean;
  release?: () => Promise<void> | void;
}

interface WakeLockLike {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>;
}

/**
 * Mantém a tela acesa enquanto `active` for verdadeiro (crise em andamento).
 * Pede de novo quando a aba volta a ficar visível, porque o navegador solta o bloqueio ao sair.
 * Sem suporte, não faz nada. Nunca lança erro: a tela apagar não pode atrapalhar a crise.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined') return;
    const wakeLock = (navigator as unknown as { wakeLock?: WakeLockLike }).wakeLock;
    if (!wakeLock || typeof wakeLock.request !== 'function') return;

    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const request = async () => {
      try {
        const next = await wakeLock.request('screen');
        if (cancelled) {
          void safeRelease(next);
          return;
        }
        sentinel = next;
      } catch {
        // Sem permissão, bateria baixa ou aba em segundo plano: segue sem bloqueio.
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) {
        void request();
      }
    };

    void request();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      const current = sentinel;
      sentinel = null;
      if (current) void safeRelease(current);
    };
  }, [active]);
}

async function safeRelease(sentinel: WakeLockSentinelLike): Promise<void> {
  try {
    await sentinel.release?.();
  } catch {
    // Já liberado pelo navegador: nada a fazer.
  }
}
