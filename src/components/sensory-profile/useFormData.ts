import { useState, useCallback } from 'react';
import {
  FormData,
  FrequencyResponse,
  SensoryItem,
  SensorySection,
} from './types';
import {
  DEFAULT_INSTRUMENT_ID,
  getInstrument,
} from '../../instruments';
import { toSensoryItems } from '../../instruments/types';

const buildSectionsForInstrument = (instrumentId: string): Record<string, SensorySection> => {
  const instrument = getInstrument(instrumentId);
  return Object.fromEntries(
    instrument.sections.map((s) => [
      s.key,
      { items: toSensoryItems(s.items), rawScore: 0, comments: '' },
    ]),
  );
};

const buildInitialFormData = (instrumentId: string): FormData => ({
  instrumentId,
  child: {
    name: '',
    birthDate: '',
    gender: 'male',
    nationalIdentity: '',
    otherInfo: '',
    age: 0,
  },
  examiner: {
    name: '',
    profession: '',
    contact: '',
  },
  caregiver: {
    name: '',
    relationship: '',
    contact: '',
  },
  sections: buildSectionsForInstrument(instrumentId),
});

function setAtPath<T extends object>(obj: T, path: string, value: unknown): T {
  const keys = path.split('.');
  const root: Record<string, unknown> = { ...(obj as Record<string, unknown>) };
  let current: Record<string, unknown> = root;
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    const next = current[key];
    const clone = next && typeof next === 'object' ? { ...(next as Record<string, unknown>) } : {};
    current[key] = clone;
    current = clone;
  }
  current[keys[keys.length - 1]] = value;
  return root as T;
}

const useFormData = (initialInstrumentId: string = DEFAULT_INSTRUMENT_ID) => {
  const [formData, setFormData] = useState<FormData>(() => buildInitialFormData(initialInstrumentId));

  const updateFormData = useCallback((path: string, value: unknown) => {
    setFormData((prevData) => setAtPath(prevData, path, value));
  }, []);

  const updateItemResponse = useCallback(
    (sectionKey: string, itemId: number, response: FrequencyResponse) => {
      setFormData((prevData) => {
        const sections = { ...prevData.sections };
        const section = sections[sectionKey];
        if (!section) return prevData;

        const items = section.items.map((item: SensoryItem) =>
          item.id === itemId ? { ...item, response } : item,
        );
        const rawScore = calculateRawScore(items, prevData.instrumentId);

        sections[sectionKey] = { ...section, items, rawScore };
        return { ...prevData, sections };
      });
    },
    [],
  );

  const switchInstrument = useCallback((newInstrumentId: string) => {
    setFormData((prev) => ({
      ...prev,
      instrumentId: newInstrumentId,
      sections: buildSectionsForInstrument(newInstrumentId),
    }));
  }, []);

  return {
    formData,
    setFormData,
    updateFormData,
    updateItemResponse,
    calculateRawScore,
    switchInstrument,
  };
};

const defaultScale = getInstrument(DEFAULT_INSTRUMENT_ID).scale;

export const calculateRawScore = (items: SensoryItem[], instrumentId?: string): number => {
  const scale = (instrumentId ? getInstrument(instrumentId)?.scale : undefined) ?? defaultScale;
  return items.reduce((total, item) => {
    const response = item.response as string;
    if (!response) return total;
    const option = scale?.options.find((o) => o.value === response);
    return total + (option?.numeric ?? 0);
  }, 0);
};

export default useFormData;
