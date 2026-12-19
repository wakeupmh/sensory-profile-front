import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { childApi, CHILDREN_LIST_TTL_MS, resetChildrenListCache, type ChildData } from './children';
import { requestData, requestList, requestVoid } from '../http';
import { setDelegateChildId } from '../delegateChild';

vi.mock('../http', () => ({
  requestList: vi.fn(),
  requestData: vi.fn(),
  requestPage: vi.fn(),
  requestVoid: vi.fn(),
}));

const makeJwt = (sub: string) => {
  const encode = (obj: object) => btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub })}.sig`;
};

const child = (id: string, userId = 'u1'): ChildData => ({
  id,
  userId,
  name: `Kid ${id}`,
  birthDate: '2020-01-01',
  createdAt: '2025-01-01T00:00:00Z',
  updatedAt: '2025-01-01T00:00:00Z',
});

describe('childApi.list cache & dedup', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    resetChildrenListCache();
    setDelegateChildId(null);
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    setDelegateChildId(null);
  });

  it('caches per-account results for 45s and returns shallow copies', async () => {
    const token = makeJwt('user-a');
    vi.mocked(requestList).mockResolvedValue([child('c1', 'user-a')]);

    const first = await childApi.list(token);
    first.push(child('mutated'));
    const second = await childApi.list(token);

    expect(requestList).toHaveBeenCalledTimes(1);
    expect(second).toHaveLength(1);
    expect(second[0].id).toBe('c1');

    vi.advanceTimersByTime(CHILDREN_LIST_TTL_MS + 1);
    await childApi.list(token);
    expect(requestList).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent in-flight requests and keeps other callers alive when one aborts', async () => {
    const token = makeJwt('user-a');
    let resolveReq!: (value: ChildData[]) => void;
    vi.mocked(requestList).mockReturnValue(
      new Promise<ChildData[]>((resolve) => {
        resolveReq = resolve;
      }),
    );

    const ctrl = new AbortController();
    const p1 = childApi.list(token, ctrl.signal);
    const p2 = childApi.list(token);
    expect(requestList).toHaveBeenCalledTimes(1);

    ctrl.abort();
    await expect(p1).rejects.toMatchObject({ name: 'AbortError' });

    resolveReq([child('c1', 'user-a')]);
    await expect(p2).resolves.toEqual([child('c1', 'user-a')]);
  });

  it('isolates cache by account subject and delegate mode', async () => {
    vi.mocked(requestList).mockResolvedValue([child('c1')]);
    await childApi.list(makeJwt('user-a'));
    await childApi.list(makeJwt('user-b'));
    expect(requestList).toHaveBeenCalledTimes(2);

    setDelegateChildId('child-9');
    await childApi.list(makeJwt('user-a'));
    expect(requestList).toHaveBeenCalledTimes(3);
  });

  it('bypasses cache for non-JWT tokens so tests remain isolated', async () => {
    vi.mocked(requestList).mockResolvedValue([child('c1')]);
    await childApi.list('fake-test-token');
    await childApi.list('fake-test-token');
    expect(requestList).toHaveBeenCalledTimes(2);
  });

  it('invalidates cache on create, update, delete, and resetChildrenListCache', async () => {
    const token = makeJwt('user-a');
    vi.mocked(requestList).mockResolvedValue([child('c1', 'user-a')]);
    vi.mocked(requestData).mockResolvedValue(child('c2', 'user-a'));
    vi.mocked(requestVoid).mockResolvedValue(undefined);

    await childApi.list(token);
    await childApi.create({ name: 'New', birthDate: '2021-01-01' }, token);
    await childApi.list(token);
    expect(requestList).toHaveBeenCalledTimes(2);

    await childApi.update('c1', { name: 'Renamed' }, token);
    await childApi.list(token);
    expect(requestList).toHaveBeenCalledTimes(3);

    await childApi.delete('c1', token);
    await childApi.list(token);
    expect(requestList).toHaveBeenCalledTimes(4);

    resetChildrenListCache();
    await childApi.list(token);
    expect(requestList).toHaveBeenCalledTimes(5);
  });

  it('prevents a stale in-flight list response from repopulating after invalidation', async () => {
    const token = makeJwt('user-a');
    let resolveStale!: (value: ChildData[]) => void;
    vi.mocked(requestList)
      .mockReturnValueOnce(new Promise<ChildData[]>((resolve) => { resolveStale = resolve; }))
      .mockResolvedValueOnce([child('fresh', 'user-a')]);
    vi.mocked(requestData).mockResolvedValue(child('new', 'user-a'));

    const staleReq = childApi.list(token);
    await childApi.create({ name: 'New', birthDate: '2021-01-01' }, token);
    resolveStale([child('stale', 'user-a')]);
    await staleReq;

    const after = await childApi.list(token);
    expect(after.map((c) => c.id)).toEqual(['fresh']);
    expect(requestList).toHaveBeenCalledTimes(2);
  });
});
