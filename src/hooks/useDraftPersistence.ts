import { useEffect, useRef, useCallback, useState } from 'react';
import { draftApi, DraftData } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import { isInstrumentSupported } from '../instruments';

export type DraftSaveStatus = 'idle' | 'saving' | 'saved' | 'offline';

interface UseDraftPersistenceOptions {
  formType: 'sensory_assessment' | 'anamnese';
  formData: Record<string, unknown>;
  currentStep: number;
  instrumentId?: string | null;
  enabled: boolean;
}

// localStorage pode lançar (modo privado, armazenamento bloqueado, cota cheia).
// O rascunho local é só um cache: falhar aqui nunca pode derrubar o fluxo — em
// especial o clearDraft chamado depois de a anamnese já ter sido criada.
function safeStorage<T>(action: () => T): T | null {
  try {
    return action();
  } catch {
    return null;
  }
}

export function useDraftPersistence({
  formType,
  formData,
  currentStep,
  instrumentId,
  enabled,
}: UseDraftPersistenceOptions) {
  const { getToken, session } = useAuthContext();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string>('');
  const savingRef = useRef(false);
  const [saveStatus, setSaveStatus] = useState<DraftSaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const localKey = session?.user?.id
    ? `draft:${formType}:${session.user.id}`
    : null;

  const saveNow = useCallback(
    async (data: Record<string, unknown>, step: number, instId?: string | null) => {
      if (!enabled || savingRef.current) return;
      const snapshot = JSON.stringify({ data, step, instId });
      if (snapshot === lastSavedRef.current) return;
      savingRef.current = true;
      setSaveStatus('saving');

      const writeLocalCache = () => {
        if (!localKey) return false;
        const result = safeStorage(() => {
          localStorage.setItem(
            localKey,
            JSON.stringify({ payload: data, currentStep: step, instrumentId: instId }),
          );
          return true;
        });
        return result === true;
      };

      try {
        const token = await getToken();
        await draftApi.saveDraft(formType, data, step, instId, token);
        lastSavedRef.current = snapshot;
        writeLocalCache();
        setSaveStatus('saved');
        setLastSavedAt(new Date());
      } catch {
        // Offline / transient server failure: keep local draft cache and inform UI
        const cachedLocally = writeLocalCache();
        if (cachedLocally) {
          lastSavedRef.current = snapshot;
          setSaveStatus('offline');
          setLastSavedAt(new Date());
        } else {
          setSaveStatus('idle');
        }
      } finally {
        savingRef.current = false;
      }
    },
    [enabled, formType, getToken, localKey],
  );

  // Debounced save on formData change
  useEffect(() => {
    if (!enabled) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      saveNow(formData, currentStep, instrumentId);
    }, 2000);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [formData, enabled, saveNow, currentStep, instrumentId]);

  // Eager save on step change (immediate)
  const saveOnStepChange = useCallback(
    (newStep: number) => {
      if (!enabled) return;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      return saveNow(formData, newStep, instrumentId);
    },
    [enabled, formData, instrumentId, saveNow],
  );

  const loadDraft = useCallback(async (): Promise<DraftData | null> => {
    // Rascunho de questionário removido não é retomado: o formulário atual não tem as seções dele.
    const usable = (draft: DraftData | null): DraftData | null =>
      formType === 'sensory_assessment' && draft && !isInstrumentSupported(draft.instrumentId)
        ? null
        : draft;

    // Try server first; fall back to localStorage
    try {
      const token = await getToken();
      const serverDraft = await draftApi.getDraft(formType, token);
      if (serverDraft) return usable(serverDraft);
    } catch {
      // server unreachable — try cache
    }
    if (localKey) {
      const cached = safeStorage(() => localStorage.getItem(localKey));
      if (cached) {
        try {
          const parsed = JSON.parse(cached) as {
            payload: Record<string, unknown>;
            currentStep: number;
            instrumentId: string | null;
          };
          return usable({
            id: '',
            formType,
            payload: parsed.payload,
            currentStep: parsed.currentStep,
            instrumentId: parsed.instrumentId,
            createdAt: '',
            updatedAt: '',
          });
        } catch {
          // malformed cache — ignore
        }
      }
    }
    return null;
  }, [formType, getToken, localKey]);

  const clearDraft = useCallback(async () => {
    try {
      const token = await getToken();
      await draftApi.deleteDraft(formType, token);
    } catch {
      // ignore
    }
    if (localKey) safeStorage(() => localStorage.removeItem(localKey));
    lastSavedRef.current = '';
    setSaveStatus('idle');
    setLastSavedAt(null);
  }, [formType, getToken, localKey]);

  return { loadDraft, clearDraft, saveOnStepChange, saveStatus, lastSavedAt };
}
