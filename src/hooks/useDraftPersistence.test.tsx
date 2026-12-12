import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const deleteDraft = vi.fn().mockResolvedValue(undefined);
const getDraft = vi.fn().mockRejectedValue(new Error('offline'));
const saveDraft = vi.fn().mockResolvedValue(undefined);
vi.mock('../services/api', () => ({
  draftApi: {
    deleteDraft: (...a: unknown[]) => deleteDraft(...a),
    getDraft: (...a: unknown[]) => getDraft(...a),
    saveDraft: (...a: unknown[]) => saveDraft(...a),
  },
}));
vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'token', session: { user: { id: 'u1' } } }),
}));

import { useDraftPersistence } from './useDraftPersistence';

describe('useDraftPersistence com localStorage indisponível', () => {
  beforeEach(() => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  });
  afterEach(() => vi.restoreAllMocks());

  it('clearDraft não lança (a anamnese já foi criada neste ponto)', async () => {
    const { result } = renderHook(() =>
      useDraftPersistence({ formType: 'anamnese', formData: {}, currentStep: 0, enabled: true }),
    );
    await expect(result.current.clearDraft()).resolves.toBeUndefined();
  });

  it('loadDraft devolve null em vez de lançar', async () => {
    const { result } = renderHook(() =>
      useDraftPersistence({ formType: 'anamnese', formData: {}, currentStep: 0, enabled: true }),
    );
    await expect(result.current.loadDraft()).resolves.toBeNull();
  });
});

describe('useDraftPersistence saveStatus feedback', () => {
  afterEach(() => vi.restoreAllMocks());

  it('transiciona saveStatus para saved no servidor e offline quando o servidor falha', async () => {
    saveDraft.mockResolvedValueOnce(undefined);
    const { result } = renderHook(() =>
      useDraftPersistence({ formType: 'anamnese', formData: { a: 1 }, currentStep: 0, enabled: true }),
    );

    expect(result.current.saveStatus).toBe('idle');
    await act(async () => {
      await result.current.saveOnStepChange(1);
    });
    await waitFor(() => expect(result.current.saveStatus).toBe('saved'));
    expect(result.current.lastSavedAt).toBeInstanceOf(Date);

    saveDraft.mockRejectedValueOnce(new Error('network'));
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => undefined);
    await act(async () => {
      await result.current.saveOnStepChange(2);
    });
    await waitFor(() => expect(result.current.saveStatus).toBe('offline'));
    expect(setItemSpy).toHaveBeenCalled();

    await act(async () => {
      await result.current.clearDraft();
    });
    expect(result.current.saveStatus).toBe('idle');
    expect(result.current.lastSavedAt).toBeNull();
  });
});
