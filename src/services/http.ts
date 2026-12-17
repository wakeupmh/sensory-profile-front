import axios from 'axios';
import i18n from '../i18n';
import { getDelegateChildId } from './delegateChild';

const baseURL = import.meta.env.VITE_API_URL;
if (!baseURL && import.meta.env.PROD) {
  throw new Error('VITE_API_URL environment variable is required in production');
}

export const DEFAULT_HTTP_TIMEOUT_MS = 30_000;

export const api = axios.create({
  baseURL: baseURL || 'http://localhost:3000',
  timeout: DEFAULT_HTTP_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Sessão recusada pelo servidor ───────────────────────────────────
// Um 401 numa chamada autenticada quer dizer que a sessão não vale mais.
// Quem decide o que fazer (renovar, ou sair e limpar o aparelho) é o
// AuthProvider; aqui só se avisa, de um lugar só, em vez de cada tela
// redirecionar por conta própria e deixar dados de saúde para trás.
let unauthorizedHandler: (() => void) | null = null;

/** Registra quem trata um 401. Devolve o cancelamento. */
export function setUnauthorizedHandler(handler: () => void): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null;
  };
}

function sentCredentials(config: { headers?: unknown } | undefined): boolean {
  const headers = config?.headers as Record<string, unknown> | undefined;
  return Boolean(headers?.Authorization ?? headers?.authorization);
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && sentCredentials(error.config)) {
      unauthorizedHandler?.();
    }
    if (!axios.isCancel(error)) {
      const url = error.config?.url ?? 'unknown';
      const method = (error.config?.method ?? 'unknown').toUpperCase();
      const status = error.response?.status;
      // 503 on push public-key is an expected feature-availability probe when VAPID isn't configured.
      const isExpectedPushUnavailable = status === 503 && url.includes('/push-subscriptions/public-key');
      if (!isExpectedPushUnavailable) {
        console.error(`[API] ${method} ${url} failed:`, status, error.message);
      }
    }
    return Promise.reject(error);
  },
);

// ─── Caregiver delegation (SP-21) ────────────────────────────────────
// When a caregiver is "acting as" one of their delegated children, every
// request must carry X-Delegate-Child-Id so the backend treats it as if
// it came from that child's owner. State lives in ./delegateChild, set
// via DelegationContext.
api.interceptors.request.use((config) => {
  const delegateChildId = getDelegateChildId();
  if (delegateChildId) {
    config.headers = config.headers ?? {};
    config.headers['X-Delegate-Child-Id'] = delegateChildId;
  }
  return config;
});

export function getAuthHeaders(token: string | null): { Authorization: string } {
  if (!token) {
    const fallback = i18n.language?.startsWith('en')
      ? 'Session expired. Please sign in again.'
      : 'Sessão expirada. Por favor, faça login novamente.';
    throw new Error(i18n.t('auth.sessionExpired', { defaultValue: fallback }));
  }
  return { Authorization: `Bearer ${token}` };
}

// ─── O núcleo: uma requisição, um envelope, quatro formas de abrir ───

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

/**
 * Toda rota do backend responde pelo mesmo `jsonResponse`: o payload vai
 * DENTRO de `data`, e a meta de paginação (`total`, `page`, `limit`) fica ao
 * LADO dela, no topo — não dentro. Rotas que só confirmam uma ação respondem
 * `jsonMessage`, sem `data` nenhum.
 */
export interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
  timestamp?: string;
  total?: number;
  page?: number;
  limit?: number;
}

/** Lista paginada como as telas a consomem: os itens já separados da meta. */
export interface Page<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface RequestOptions {
  params?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/**
 * O único lugar que põe o header de autenticação e dispara a requisição.
 * Devolve o corpo cru como envelope; quem extrai o payload são os helpers
 * abaixo, e é por eles que todas as chamadas passam.
 */
export async function requestEnvelope<T>(
  method: HttpMethod,
  token: string | null,
  url: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<ApiEnvelope<T>> {
  const config = { ...options, headers: { ...(options?.headers ?? {}), ...getAuthHeaders(token) } };
  switch (method) {
    case 'get': return (await api.get<ApiEnvelope<T>>(url, config)).data;
    case 'post': return (await api.post<ApiEnvelope<T>>(url, body, config)).data;
    case 'put': return (await api.put<ApiEnvelope<T>>(url, body, config)).data;
    case 'patch': return (await api.patch<ApiEnvelope<T>>(url, body, config)).data;
    // DELETE com corpo só existe no axios via `data` no config (as
    // push-subscriptions são revogadas pelo endpoint, não pelo path).
    case 'delete': return (await api.delete<ApiEnvelope<T>>(url, body === undefined ? config : { ...config, data: body })).data;
  }
}

/** Rotas que devolvem UM objeto em `data` — GET /:id, POST, PUT, PATCH. */
export async function requestData<T>(
  method: HttpMethod,
  token: string | null,
  url: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<T> {
  return (await requestEnvelope<T>(method, token, url, body, options)).data as T;
}

/**
 * Rotas de lista. `data` ausente vira `[]`: algumas rotas omitem o campo
 * quando não há nada, e uma tela que faz `.map` em `undefined` quebra.
 */
export async function requestList<T>(
  method: HttpMethod,
  token: string | null,
  url: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<T[]> {
  return (await requestEnvelope<T[]>(method, token, url, body, options)).data ?? [];
}

/**
 * Rotas de lista paginada: junta `data` com a meta que veio ao lado dela.
 * Os defaults não são política — `jsonResponse` sempre manda os três nessas
 * rotas; existem só para o tipo ser `number` e nunca `number | undefined`.
 */
export async function requestPage<T>(
  method: HttpMethod,
  token: string | null,
  url: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<Page<T>> {
  const envelope = await requestEnvelope<T[]>(method, token, url, body, options);
  return {
    data: envelope.data ?? [],
    total: envelope.total ?? 0,
    page: envelope.page ?? 1,
    limit: envelope.limit ?? 0,
  };
}

/** Rotas sem corpo útil: DELETE e revogações, que respondem só uma mensagem. */
export async function requestVoid(
  method: HttpMethod,
  token: string | null,
  url: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<void> {
  await requestEnvelope<unknown>(method, token, url, body, options);
}

/**
 * Rotas públicas de link compartilhado: a própria URL é a credencial, então
 * vão sem Authorization. O envelope é o mesmo.
 */
export async function publicRequestEnvelope<T>(url: string, signal?: AbortSignal): Promise<ApiEnvelope<T>> {
  return (await api.get<ApiEnvelope<T>>(url, signal ? { signal } : undefined)).data;
}

export async function publicRequestData<T>(url: string, signal?: AbortSignal): Promise<T> {
  return (await publicRequestEnvelope<T>(url, signal)).data as T;
}

/** Devolve o corpo inteiro, sem abrir o envelope, para rotas legadas. */
export function requestLegacy<T = Record<string, unknown>>(
  method: HttpMethod,
  token: string | null,
  url: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<T> {
  return requestEnvelope<unknown>(method, token, url, body, options) as unknown as Promise<T>;
}

// ─── A fábrica de recursos ──────────────────────────────────────────

export interface ResourceConfig {
  basePath: string;
  /** PATCH nas rotas novas; PUT em `/api/children` e `/api/professionals`. */
  updateMethod?: 'patch' | 'put';
}

export function createCrud<TItem, TCreate, TUpdate>({ basePath, updateMethod = 'patch' }: ResourceConfig) {
  return {
    get: (token: string | null, id: string, signal?: AbortSignal): Promise<TItem> =>
      requestData<TItem>('get', token, `${basePath}/${id}`, undefined, signal ? { signal } : undefined),

    create: (token: string | null, payload: TCreate): Promise<TItem> =>
      requestData<TItem>('post', token, basePath, payload),

    update: (token: string | null, id: string, payload: TUpdate): Promise<TItem> =>
      requestData<TItem>(updateMethod, token, `${basePath}/${id}`, payload),

    delete: (token: string | null, id: string): Promise<void> =>
      requestVoid('delete', token, `${basePath}/${id}`),
  };
}

/** Recurso cuja listagem devolve o array inteiro. */
export function createResourceApi<TItem, TCreate, TUpdate, TParams = void, TSummary = TItem>(
  config: ResourceConfig,
) {
  return {
    list: (token: string | null, params?: TParams, signal?: AbortSignal): Promise<TSummary[]> =>
      requestList<TSummary>('get', token, config.basePath, undefined, { params, signal }),
    ...createCrud<TItem, TCreate, TUpdate>(config),
  };
}

/** Recurso cuja listagem é paginada — `total`/`page`/`limit` ao lado dos itens. */
export function createPagedResourceApi<TItem, TCreate, TUpdate, TParams = void, TSummary = TItem>(
  config: ResourceConfig,
) {
  return {
    list: (token: string | null, params?: TParams, signal?: AbortSignal): Promise<Page<TSummary>> =>
      requestPage<TSummary>('get', token, config.basePath, undefined, { params, signal }),
    ...createCrud<TItem, TCreate, TUpdate>(config),
  };
}

/** Sem header de autenticação: a própria URL pré-assinada é a credencial. */
export function putPresignedFile(uploadUrl: string, file: File, onProgress?: (percent: number) => void): Promise<void> {
  return axios
    .put(uploadUrl, file, {
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) onProgress(Math.round((evt.loaded / evt.total) * 100));
      },
    })
    .then(() => undefined);
}

/** Idem, para o áudio gravado no navegador — que chega como Blob, não File. */
export function putPresignedBlob(uploadUrl: string, blob: Blob, mimeType: string): Promise<void> {
  return axios.put(uploadUrl, blob, { headers: { 'Content-Type': mimeType } }).then(() => undefined);
}

export default api;
