import { test as base, expect, type Page, type Route } from '@playwright/test';
import type { ChildData } from '../../src/services/api/children';
import type { CreateLogPayload, DailyLog } from '../../src/types/logs';

/**
 * Hermetic mocks for the family journey: a fake Supabase session in
 * localStorage (supabase-js restores it without any network call) plus
 * page.route handlers for the Supabase auth host and the API.
 */
export const API_URL = 'http://localhost:3000';
export const SUPABASE_URL = 'https://placeholder.supabase.co';
const STORAGE_KEY = 'sb-placeholder-auth-token';

export const USER = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'familia.e2e@example.com',
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: { provider: 'email' },
  user_metadata: { full_name: 'Familia E2E' },
  created_at: '2026-01-01T00:00:00Z',
};

export const CHILD: ChildData = {
  id: '33333333-3333-4333-8333-333333333333',
  userId: USER.id,
  name: 'Lia Teste',
  birthDate: '2020-05-10',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

/** Unsigned JWT: the app never verifies it, only forwards it as Bearer. */
function fakeJwt(exp: number): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER.id, email: USER.email, role: 'authenticated', aud: 'authenticated', exp })}.sig`;
}

export function fakeSession() {
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  return { access_token: fakeJwt(exp), refresh_token: 'e2e-refresh', token_type: 'bearer', expires_in: 43200, expires_at: exp, user: USER };
}

const ok = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

export interface MockApi {
  logs: DailyLog[];
  createdLogs: CreateLogPayload[];
  updatedLogs: Array<Partial<CreateLogPayload>>;
  /** API paths answered by the catch-all (no explicit mock). */
  unmocked: string[];
}

export async function mockBackend(page: Page): Promise<MockApi> {
  const state: MockApi = { logs: [], createdLogs: [], updatedLogs: [], unmocked: [] };

  // No real network: anything not served by the preview server or mocked below is aborted.
  // Registered first so the specific routes below take precedence.
  await page.route(
    (url) => !['127.0.0.1', 'localhost'].includes(url.hostname),
    (route) => route.abort('blockedbyclient'),
  );

  await page.route(`${SUPABASE_URL}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/auth/v1/user')) return ok(route, USER);
    if (path.startsWith('/auth/v1/token')) return ok(route, fakeSession());
    if (path.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204 });
    return ok(route, {});
  });

  await page.route(`${API_URL}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204 });

    if (path === '/api/children' && method === 'GET') return ok(route, { success: true, data: [CHILD] });
    if (path === `/api/children/${CHILD.id}` && method === 'GET') return ok(route, { success: true, data: CHILD });

    if (path === '/api/logs' && method === 'GET') {
      const type = url.searchParams.get('logType');
      const data = state.logs.filter((l) => !type || l.logType === type);
      return ok(route, { success: true, data, total: data.length, page: 1, limit: 50 });
    }
    if (path === '/api/logs' && method === 'POST') {
      const payload = req.postDataJSON() as CreateLogPayload;
      state.createdLogs.push(payload);
      const now = new Date().toISOString();
      const log: DailyLog = { id: `log-${state.logs.length + 1}`, ...payload, createdAt: now, updatedAt: now, attachments: [] };
      state.logs.unshift(log);
      return ok(route, { success: true, data: log }, 201);
    }
    const one = path.match(/^\/api\/logs\/([^/]+)$/);
    if (one && method === 'GET') {
      const log = state.logs.find((l) => l.id === one[1]);
      return log ? ok(route, { success: true, data: log }) : route.fulfill({ status: 404 });
    }
    if (one && method === 'PATCH') {
      const patch = req.postDataJSON() as Partial<CreateLogPayload>;
      state.updatedLogs.push(patch);
      const i = state.logs.findIndex((l) => l.id === one[1]);
      if (i < 0) return route.fulfill({ status: 404 });
      state.logs[i] = { ...state.logs[i], ...patch, updatedAt: new Date().toISOString() } as DailyLog;
      return ok(route, { success: true, data: state.logs[i] });
    }

    if (path === '/api/account/consent' && method === 'GET')
      return ok(route, { success: true, data: { currentVersion: '1', acceptedVersion: '1', acceptedAt: '2026-01-01T00:00:00Z' } });
    if (path.startsWith('/api/drafts/') && method === 'GET') return ok(route, { success: true, data: null });

    // Everything else: an empty success envelope keeps screens quiet.
    state.unmocked.push(`${method} ${path}`);
    return ok(route, { success: true, data: [] });
  });

  return state;
}

type Fixtures = { api: MockApi; tourDone: boolean };

export const test = base.extend<Fixtures>({
  tourDone: [true, { option: true }],
  api: async ({ page, tourDone }, provide) => {
    // Midday, local time: the Home's night tone (21:00–05:59) hides the child
    // cards, so a run at night must not change what the journey sees.
    // setFixedTime only pins Date; timers keep running.
    // The browser runs in America/Sao_Paulo (playwright.config), UTC-3.
    const today = new Date().toISOString().slice(0, 10);
    await page.clock.setFixedTime(new Date(`${today}T12:00:00-03:00`));
    const session = fakeSession();
    await page.addInitScript(
      ([key, s, done]) => {
        localStorage.setItem(key as string, JSON.stringify(s));
        if (done) localStorage.setItem('vela.tour.v1', 'done');
      },
      [STORAGE_KEY, session, tourDone] as const,
    );
    await provide(await mockBackend(page));
  },
});

export { expect };
