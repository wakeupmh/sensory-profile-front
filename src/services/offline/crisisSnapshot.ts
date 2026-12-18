import type { ChildData } from '../api/children';
import { getDelegateChildId } from '../delegateChild';

/**
 * Snapshot mínimo por conta das crianças para o Modo Crise (/crise) abrir
 * offline (ex.: atalho "Crise agora" da tela inicial sem sinal).
 *
 * LGPD: guarda só o necessário para a tela de crise (id, nome, o que acalma,
 * gatilhos e contato de emergência) e é apagado ao sair da conta.
 */
export const CRISIS_SNAPSHOT_PREFIX = 'vela.crisis.snapshot:';

export interface CrisisChildSnapshot {
  id: string;
  name: string;
  calmingStrategies?: string | null;
  sensoryTriggers?: string | null;
  emergencyContact?: string | null;
}

function snapshotKey(userId: string, delegateChildId: string | null = getDelegateChildId()): string {
  const scope = delegateChildId ? `${userId}:delegate:${delegateChildId}` : userId;
  return `${CRISIS_SNAPSHOT_PREFIX}${scope}`;
}

export function toCrisisSnapshot(children: ChildData[]): CrisisChildSnapshot[] {
  return children.map((c) => ({
    id: c.id,
    name: c.name,
    calmingStrategies: c.calmingStrategies ?? null,
    sensoryTriggers: c.sensoryTriggers ?? null,
    emergencyContact: c.emergencyContact ?? null,
  }));
}

export function saveCrisisChildSnapshot(
  userId: string | null | undefined,
  children: ChildData[],
  delegateChildId: string | null = getDelegateChildId(),
  storage: Storage | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined,
): void {
  if (!userId || !storage) return;
  try {
    storage.setItem(snapshotKey(userId, delegateChildId), JSON.stringify(toCrisisSnapshot(children)));
  } catch {
    // armazenamento cheio ou indisponível: modo online continua normal
  }
}

export function readCrisisChildSnapshot(
  userId: string | null | undefined,
  delegateChildId: string | null = getDelegateChildId(),
  storage: Storage | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined,
): ChildData[] | null {
  if (!userId || !storage) return null;
  try {
    const raw = storage.getItem(snapshotKey(userId, delegateChildId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const items = parsed
      .filter((item): item is CrisisChildSnapshot =>
        typeof item === 'object'
        && item !== null
        && typeof (item as CrisisChildSnapshot).id === 'string'
        && typeof (item as CrisisChildSnapshot).name === 'string',
      )
      .map((c): ChildData => ({
        id: c.id,
        userId,
        name: c.name,
        birthDate: '',
        calmingStrategies: c.calmingStrategies ?? null,
        sensoryTriggers: c.sensoryTriggers ?? null,
        emergencyContact: c.emergencyContact ?? null,
        createdAt: '',
        updatedAt: '',
      }));
    return items.length > 0 ? items : null;
  } catch {
    return null;
  }
}

/**
 * Extrai apenas o claim `sub` de um JWT para usar como namespace de cache local.
 * Não faz verificação criptográfica (não é usado para autorização).
 */
export function extractTokenSubject(token: string | null): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decoded = JSON.parse(atob(padded)) as { sub?: unknown };
    return typeof decoded.sub === 'string' && decoded.sub.length > 0 ? decoded.sub : null;
  } catch {
    return null;
  }
}

export function clearCrisisChildSnapshot(
  storage: Storage | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined,
): void {
  if (!storage) return;
  try {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i) ?? '');
    for (const key of keys) {
      if (key.startsWith(CRISIS_SNAPSHOT_PREFIX)) {
        storage.removeItem(key);
      }
    }
  } catch {
    // armazenamento indisponível
  }
}
