/**
 * Progresso das listas de direitos, guardado por criança neste aparelho.
 * Chave: vela-rights-progress:<childId> → JSON com a lista de itens marcados.
 *
 * Se o armazenamento não estiver disponível (modo privado, cota cheia) ou o
 * conteúdo estiver corrompido, a lista começa vazia e a tela segue funcionando.
 */

const PREFIX = 'vela-rights-progress:';

export const rightsProgressKey = (childId: string): string => `${PREFIX}${childId}`;

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

const defaultStorage = (): StorageLike | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

export function readRightsProgress(childId: string, storage: StorageLike | undefined = defaultStorage()): string[] {
  if (!childId || !storage) return [];
  try {
    const raw = storage.getItem(rightsProgressKey(childId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function writeRightsProgress(
  childId: string,
  ids: string[],
  storage: StorageLike | undefined = defaultStorage(),
): void {
  if (!childId || !storage) return;
  try {
    storage.setItem(rightsProgressKey(childId), JSON.stringify([...new Set(ids)]));
  } catch {
    // Sem armazenamento: a marcação vale só até recarregar a página.
  }
}

export function toggleId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}
