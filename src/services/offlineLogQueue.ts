import type { CreateLogPayload } from '../types/logs';

/**
 * Caixa de saída offline: criações que falharam por falta de rede ficam aqui
 * até sincronizar. Genérica por `kind` (registro diário hoje, registro rápido
 * ou outro amanhã): cada tipo registra um `sender` com registerOutboxSender.
 *
 * O armazenamento fica atrás de OutboxStore: IndexedDB no navegador,
 * localStorage como reserva, memória nos testes.
 */

/**
 * O contexto em que o registro foi feito: só é reenviado nesse mesmo contexto.
 * Enviado por outra conta, ou fora do modo cuidador, o servidor o recusa (a
 * criança não é de quem chama) — e a fila travava para sempre nesse registro.
 */
export interface QueueOwner {
  userId: string;
  delegateChildId: string | null;
}

export type OutboxStatus = 'pending' | 'failed';

export interface OutboxEntry<P = unknown> extends Partial<QueueOwner> {
  id: string;
  /** Tipo da criação; entradas antigas sem kind são registros diários. */
  kind?: string;
  idempotencyKey?: string;
  payload: P;
  queuedAt: string;
  status?: OutboxStatus;
  attempts?: number;
  /** Antes disso a sincronização automática não tenta de novo (backoff). */
  nextAttemptAt?: number;
  /** Status HTTP da recusa, quando status === 'failed'. */
  failedStatus?: number;
}

export type QueuedLog = OutboxEntry<CreateLogPayload>;

export const LOG_KIND = 'log';

// ---------------------------------------------------------------- storage

/** Leitura síncrona de um espelho em memória; persistência pode ser assíncrona. */
export interface OutboxStore {
  read(): OutboxEntry[];
  write(entries: OutboxEntry[]): void;
  clear(): void;
  /** Resolve quando o espelho foi carregado do armazenamento persistente. */
  ready?: Promise<void>;
}

const STORAGE_KEY = 'offline-log-queue';

export function createMemoryStore(initial: OutboxEntry[] = []): OutboxStore {
  let entries = [...initial];
  return {
    read: () => entries,
    write: (next) => { entries = next; },
    clear: () => { entries = []; },
  };
}

export function createLocalStorageStore(key = STORAGE_KEY): OutboxStore {
  return {
    read() {
      try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as OutboxEntry[]) : [];
      } catch {
        return [];
      }
    },
    write(entries) {
      try {
        localStorage.setItem(key, JSON.stringify(entries));
      } catch {
        // cota cheia / modo privado: fica só nesta sessão
      }
    },
    clear() {
      try {
        localStorage.removeItem(key);
      } catch {
        // armazenamento indisponível
      }
    },
  };
}

/** Envolve uma requisição IDB numa Promise (o mínimo de um idb-keyval). */
function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * IndexedDB com espelho em memória: um único valor (a lista) sob uma chave.
 * Ao carregar, adota o que estiver na chave legada do localStorage.
 */
export function createIndexedDbStore(factory: IDBFactory, onHydrated: () => void): OutboxStore {
  let mirror: OutboxEntry[] = [];
  let dbPromise: Promise<IDBDatabase> | null = null;
  const open = () => {
    dbPromise ??= new Promise((resolve, reject) => {
      const req = factory.open('vela-outbox', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  };
  const persist = async (value: OutboxEntry[] | undefined) => {
    const db = await open();
    const store = db.transaction('kv', 'readwrite').objectStore('kv');
    if (value === undefined) await idbRequest(store.delete(STORAGE_KEY));
    else await idbRequest(store.put(value, STORAGE_KEY));
  };
  const legacy = createLocalStorageStore();
  const ready = (async () => {
    try {
      const db = await open();
      const stored = (await idbRequest(db.transaction('kv').objectStore('kv').get(STORAGE_KEY))) as
        | OutboxEntry[]
        | undefined;
      const known = new Set(mirror.map((e) => e.id));
      const adopted = [...(stored ?? []), ...legacy.read()].filter((e) => !known.has(e.id));
      mirror = [...adopted, ...mirror];
      legacy.clear();
      await persist(mirror);
    } catch {
      // IndexedDB indisponível: segue só em memória
    }
    onHydrated();
  })();
  return {
    ready,
    read: () => mirror,
    write(entries) {
      mirror = entries;
      void persist(entries).catch(() => undefined);
    },
    clear() {
      mirror = [];
      legacy.clear();
      void persist(undefined).catch(() => undefined);
    },
  };
}

const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((cb) => cb());
}

function defaultStore(): OutboxStore {
  if (typeof indexedDB !== 'undefined') return createIndexedDbStore(indexedDB, notify);
  return createLocalStorageStore();
}

let store: OutboxStore = defaultStore();
let storeHydrated = !store.ready;
void store.ready?.then(() => { storeHydrated = true; });

/** Troca o armazenamento (testes usam createMemoryStore). */
export function setOutboxStore(next: OutboxStore): void {
  store = next;
  storeHydrated = !next.ready;
  void next.ready?.then(() => { storeHydrated = true; });
  notify();
}

export function isOutboxHydrated(): boolean {
  return storeHydrated;
}

export function outboxReady(): Promise<void> {
  return store.ready ?? Promise.resolve();
}

function read(): OutboxEntry[] {
  return store.read();
}

function write(entries: OutboxEntry[]): void {
  store.write(entries);
  notify();
}

// ---------------------------------------------------------------- queue

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function getOutboxEntries(): OutboxEntry[] {
  return read();
}

export function getQueuedLogs(): QueuedLog[] {
  return read().filter((e) => (e.kind ?? LOG_KIND) === LOG_KIND) as QueuedLog[];
}

export function enqueueOutbox<P>(
  kind: string,
  payload: P,
  owner?: QueueOwner,
  options?: { idempotencyKey?: string },
): OutboxEntry<P> {
  const entry: OutboxEntry<P> = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    kind,
    idempotencyKey: options?.idempotencyKey ?? generateIdempotencyKey(),
    payload,
    queuedAt: new Date().toISOString(),
    status: 'pending',
    attempts: 0,
    ...owner,
  };
  write([...read(), entry]);
  return entry;
}

export function queueLog(payload: CreateLogPayload, owner?: QueueOwner): QueuedLog {
  return enqueueOutbox(LOG_KIND, payload, owner);
}

export function removeQueuedLog(id: string): void {
  write(read().filter((entry) => entry.id !== id));
}

function patch(id: string, changes: Partial<OutboxEntry>): void {
  write(read().map((entry) => (entry.id === id ? { ...entry, ...changes } : entry)));
}

/** Volta uma entrada recusada (ou em espera) para a fila, para tentar já. */
export function retryOutboxEntry(id: string): void {
  patch(id, { status: 'pending', attempts: 0, nextAttemptAt: undefined, failedStatus: undefined });
}

export function pruneOwnerlessLogs(): void {
  const entries = read();
  const owned = entries.filter((entry) => Boolean(entry.userId));
  if (owned.length !== entries.length) {
    write(owned);
  }
}

/** Notifica quando a fila muda (criação, remoção) para a UI reagir. */
export function subscribeToLogQueue(callback: () => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

/**
 * Sem rede: axios sem `error.response` (existe `error.request` mas nenhuma
 * resposta), um TypeError de fetch, ou o navegador já se declara offline.
 * Erros de validação/negócio (400, 409, etc.) SEMPRE têm `response`.
 */
export function isNetworkError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const e = err as { request?: unknown; response?: unknown };
  if (e.response) return false;
  if (e.request) return true;
  if (err instanceof TypeError) return true;
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** Entradas sem dono (legadas) não são adotadas por nenhuma conta. */
export function belongsTo(entry: OutboxEntry, owner: QueueOwner): boolean {
  if (!entry.userId) return false;
  return entry.userId === owner.userId
    && (entry.delegateChildId ?? null) === owner.delegateChildId;
}

/**
 * O servidor respondeu e recusou de vez (400, 403, 404, 409, 422...): reenviar
 * não muda a resposta. 401, 408 e 429 passam com o tempo, como os 5xx.
 */
export function isPermanentRejection(err: unknown): boolean {
  const status = httpStatus(err);
  return status !== undefined && status >= 400 && status < 500 && ![401, 408, 429].includes(status);
}

function httpStatus(err: unknown): number | undefined {
  return (err as { response?: { status?: number } } | null)?.response?.status;
}

/** Apaga a fila inteira (ao sair da conta: registros de saúde não ficam no aparelho). */
export function clearLogQueue(): void {
  store.clear();
  notify();
}

/** Registros desta conta que ainda não chegaram ao servidor. */
export function countQueuedFor(userId: string): number {
  return read().filter((entry) => (entry.userId ?? userId) === userId).length;
}

// ---------------------------------------------------------------- sync

export type OutboxSender = (
  token: string | null,
  payload: unknown,
  options: { idempotencyKey?: string },
) => Promise<unknown>;

const senders = new Map<string, OutboxSender>();

export function registerOutboxSender(kind: string, sender: OutboxSender): void {
  senders.set(kind, sender);
}

const BASE_DELAY_MS = 5_000;
const MAX_DELAY_MS = 5 * 60_000;

export function backoffDelay(attempts: number): number {
  return Math.min(BASE_DELAY_MS * 2 ** Math.max(0, attempts - 1), MAX_DELAY_MS);
}

export interface FlushResult {
  sent: number;
  failed: number;
}

let inFlight: Promise<FlushResult> | null = null;
/** Chaves já aceitas pelo servidor nesta sessão: nunca reenviadas. */
const delivered = new Set<string>();

async function withCrossTabLock(fn: () => Promise<void>): Promise<void> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (locks?.request) {
    await locks.request('offline-log-queue-flush', { ifAvailable: true }, async (lock) => {
      if (!lock) return;
      await fn();
    });
    return;
  }
  await fn();
}

/**
 * Envia, em ordem e um de cada vez, as entradas pendentes deste dono.
 * - Sucesso: sai da fila.
 * - Recusa definitiva (4xx): fica, marcada 'failed', e a fila segue.
 * - Falha passageira (rede, 5xx, 401/408/429): conta tentativa, agenda o
 *   próximo envio com backoff exponencial e para.
 * Uma só sincronização por vez no app (e entre abas, com Web Locks).
 */
export function flushOutbox(
  owner: QueueOwner,
  getToken: () => Promise<string | null>,
  { force = false, now = Date.now }: { force?: boolean; now?: () => number } = {},
): Promise<FlushResult> {
  const isDue = (e: OutboxEntry) =>
    belongsTo(e, owner)
    && (e.status ?? 'pending') === 'pending'
    && (force || !e.nextAttemptAt || e.nextAttemptAt <= now());
  // Só o que já estava na fila quando a sincronização foi pedida, neste
  // contexto (conta / modo cuidador). Enquanto o IndexedDB ainda carrega,
  // vale o que aparecer ao terminar.
  const hydrating = !storeHydrated;
  const snapshot = new Set(read().filter(isDue).map((e) => e.id));
  if (snapshot.size === 0 && !hydrating) return Promise.resolve({ sent: 0, failed: 0 });

  const run = async (): Promise<FlushResult> => {
    await outboxReady();
    pruneOwnerlessLogs();
    const result: FlushResult = { sent: 0, failed: 0 };
    const due = () => read().filter((e) => isDue(e) && (hydrating || snapshot.has(e.id)));
    if (due().length === 0) return result;
    await withCrossTabLock(async () => {
      const pending = due();
      if (pending.length === 0) return;
      const token = await getToken();
      for (const entry of pending) {
        const key = entry.idempotencyKey;
        if (key && delivered.has(key)) {
          removeQueuedLog(entry.id);
          continue;
        }
        const sender = senders.get(entry.kind ?? LOG_KIND);
        if (!sender) continue;
        try {
          await sender(token, entry.payload, key ? { idempotencyKey: key } : {});
          if (key) delivered.add(key);
          removeQueuedLog(entry.id);
          result.sent++;
        } catch (err) {
          if (isPermanentRejection(err)) {
            patch(entry.id, { status: 'failed', failedStatus: httpStatus(err) });
            result.failed++;
            continue;
          }
          const attempts = (entry.attempts ?? 0) + 1;
          patch(entry.id, { attempts, nextAttemptAt: now() + backoffDelay(attempts) });
          break;
        }
      }
    });
    return result;
  };
  // Já sincronizando: entra na fila de espera. Nunca dois envios ao mesmo
  // tempo; o que o anterior enviou já saiu da fila e não é reenviado.
  const previous = inFlight ?? Promise.resolve();
  const current: Promise<FlushResult> = previous.catch(() => undefined).then(run);
  inFlight = current;
  const settle = () => {
    if (inFlight === current) inFlight = null;
  };
  current.then(settle, settle);
  return current;
}

export function isFlushing(): boolean {
  return inFlight !== null;
}
