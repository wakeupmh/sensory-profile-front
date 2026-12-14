import { useCallback, useEffect, useState } from 'react';
import { readRightsProgress, toggleId, writeRightsProgress } from './rightsProgress';

/** Itens marcados da criança, salvos a cada mudança. Troca de criança recarrega o progresso dela. */
export function useRightsProgress(childId: string) {
  const [checked, setChecked] = useState<string[]>(() => readRightsProgress(childId));

  useEffect(() => {
    setChecked(readRightsProgress(childId));
  }, [childId]);

  const toggle = useCallback(
    (id: string) => {
      setChecked((prev) => {
        const next = toggleId(prev, id);
        writeRightsProgress(childId, next);
        return next;
      });
    },
    [childId],
  );

  return { checked, toggle };
}
