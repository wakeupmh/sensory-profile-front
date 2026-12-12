import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();
const mockIsAxiosError = vi.fn();

vi.mock('axios', () => {
  const instance = {
    get: mockGet,
    post: mockPost,
    patch: mockPatch,
    delete: mockDelete,
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  };
  return {
    default: {
      create: vi.fn(() => instance),
      put: vi.fn(),
      isCancel: vi.fn(() => false),
      isAxiosError: mockIsAxiosError,
    },
  };
});

const { AIRateLimitError, learningApi } = await import('./api');

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPatch.mockReset();
  mockDelete.mockReset();
  mockIsAxiosError.mockReset().mockReturnValue(false);
});

describe('learningApi error propagation & envelope unwrapping', () => {
  it('apply unwraps single-object envelope and propagates errors', async () => {
    mockPost.mockResolvedValueOnce({
      data: { success: true, data: { id: 'l-1', appliedCount: 4 } },
    });
    const applied = await learningApi.apply('tok', 'l-1');
    expect(applied).toEqual({ id: 'l-1', appliedCount: 4 });
    expect(mockPost).toHaveBeenCalledWith(
      '/api/learnings/l-1/apply',
      undefined,
      expect.objectContaining({ headers: { Authorization: 'Bearer tok' } }),
    );

    mockPost.mockRejectedValueOnce(new Error('network error'));
    await expect(learningApi.apply('tok', 'l-1')).rejects.toThrow('network error');
  });

  it('extract converts HTTP 429 into AIRateLimitError and rethrows non-429 errors', async () => {
    const rateErr = {
      response: {
        status: 429,
        headers: { 'ratelimit-limit': '10', 'ratelimit-remaining': '0', 'retry-after': '120' },
        data: {},
      },
    };
    mockIsAxiosError.mockReturnValue(true);
    mockPost.mockRejectedValueOnce(rateErr);

    await expect(
      learningApi.extract('tok', { childId: 'c-1', periodDays: 30 }),
    ).rejects.toBeInstanceOf(AIRateLimitError);

    mockIsAxiosError.mockReturnValue(true);
    mockPost.mockRejectedValueOnce({ response: { status: 503, headers: {}, data: {} } });
    await expect(
      learningApi.extract('tok', { childId: 'c-1', periodDays: 30 }),
    ).rejects.toMatchObject({ response: { status: 503 } });
  });
});
