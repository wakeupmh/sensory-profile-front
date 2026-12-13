import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  backoffDelay,
  createMemoryStore,
  enqueueOutbox,
  flushOutbox,
  getOutboxEntries,
  isNetworkError,
  registerOutboxSender,
  setOutboxStore,
} from './offlineLogQueue';

const owner = { userId: 'u1', delegateChildId: null };
const send = vi.fn();
const token = async () => 'tok';

beforeEach(() => {
  setOutboxStore(createMemoryStore());
  send.mockReset();
  registerOutboxSender('quick', send);
});

describe('outbox (memory store)', () => {
  it('flushes pending entries in order with their idempotency key', async () => {
    const a = enqueueOutbox('quick', { n: 1 }, owner);
    enqueueOutbox('quick', { n: 2 }, owner);
    send.mockResolvedValue(undefined);
    expect(await flushOutbox(owner, token)).toEqual({ sent: 2, failed: 0 });
    expect(send.mock.calls.map((c) => c[1])).toEqual([{ n: 1 }, { n: 2 }]);
    expect(send.mock.calls[0][2]).toEqual({ idempotencyKey: a.idempotencyKey });
    expect(getOutboxEntries()).toEqual([]);
  });

  it('a 4xx marks the entry failed, keeps it, and the queue continues', async () => {
    enqueueOutbox('quick', { n: 1 }, owner);
    enqueueOutbox('quick', { n: 2 }, owner);
    send.mockRejectedValueOnce({ request: {}, response: { status: 409 } }).mockResolvedValueOnce(undefined);
    expect(await flushOutbox(owner, token)).toEqual({ sent: 1, failed: 1 });
    expect(getOutboxEntries()).toMatchObject([{ payload: { n: 1 }, status: 'failed', failedStatus: 409 }]);
    // Failed entries are not resent automatically.
    await flushOutbox(owner, token, { force: true });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('a network failure stops, keeps everything and backs off exponentially', async () => {
    let now = 1_000_000;
    const clock = () => now;
    enqueueOutbox('quick', { n: 1 }, owner);
    send.mockRejectedValue({ request: {} });
    await flushOutbox(owner, token, { now: clock });
    expect(getOutboxEntries()[0]).toMatchObject({ attempts: 1, nextAttemptAt: now + backoffDelay(1) });

    await flushOutbox(owner, token, { now: clock });
    expect(send).toHaveBeenCalledTimes(1); // still backing off

    now += backoffDelay(1);
    await flushOutbox(owner, token, { now: clock });
    expect(send).toHaveBeenCalledTimes(2);
    expect(getOutboxEntries()[0].attempts).toBe(2);
    expect(backoffDelay(2)).toBe(2 * backoffDelay(1));
    expect(backoffDelay(50)).toBe(5 * 60_000);
  });

  it('concurrent flushes never send the same entry twice', async () => {
    enqueueOutbox('quick', { n: 1 }, owner);
    let release!: () => void;
    send.mockImplementation(() => new Promise<void>((r) => { release = r; }));
    const first = flushOutbox(owner, token);
    const second = flushOutbox(owner, token, { force: true });
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    release();
    await Promise.all([first, second]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(getOutboxEntries()).toEqual([]);
  });

  it('treats fetch TypeErrors and navigator.onLine=false as network errors', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true);
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(isNetworkError(new Error('x'))).toBe(true);
    expect(isNetworkError({ response: { status: 500 } })).toBe(false);
    spy.mockRestore();
  });
});
