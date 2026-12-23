import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { childApi, type ChildData } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import { selectedChildStorageKey } from './useDomainPage';

const NONE: ChildData[] = [];

/** Lembra de quem é a tela aberta: a aba e as outras páginas seguem a mesma criança. */
export function rememberChild(userId: string | undefined, childId: string): void {
  if (!userId) return;
  try {
    localStorage.setItem(selectedChildStorageKey(userId), childId);
  } catch {
    /* sem armazenamento: a aba volta para a primeira criança */
  }
}

/**
 * A criança da aba de baixo: a da tela aberta, senão a última usada neste
 * aparelho, senão a primeira. Sem criança (ou enquanto a lista não chega), null.
 */
export function useMyChild(): { child: ChildData | null; children: ChildData[] } {
  const { getToken, session } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const { pathname } = useLocation();
  const userId = session?.user?.id;
  const [loaded, setLoaded] = useState<{ userId: string; children: ChildData[] } | null>(null);
  // Só a lista de outra conta seria um erro; a desta serve até a nova chegar.
  const children = loaded && loaded.userId === userId ? loaded.children : NONE;

  // `childApi.list` guarda a lista por alguns segundos e a esquece quando uma
  // criança muda: buscar a cada tela quase nunca vai à rede.
  useEffect(() => {
    if (!userId) return;
    const ctrl = new AbortController();
    void (async () => {
      try {
        const list = await childApi.list(await getTokenRef.current(), ctrl.signal);
        if (!ctrl.signal.aborted) setLoaded({ userId, children: list });
      } catch {
        /* a aba continua levando à lista de crianças */
      }
    })();
    return () => ctrl.abort();
  }, [userId, pathname]);

  const child = useMemo(() => {
    const open = pathname.match(/^\/children\/([^/]+)/)?.[1];
    let saved: string | null = null;
    try {
      saved = userId ? localStorage.getItem(selectedChildStorageKey(userId)) : null;
    } catch {
      /* segue sem a lembrança */
    }
    return children.find((c) => c.id === open) ?? children.find((c) => c.id === saved) ?? children[0] ?? null;
  }, [children, pathname, userId]);

  return { child, children };
}
