import { useState, useCallback } from 'react';
import { AnamneseFormData, emptyClinicalHistory } from './types';

const initialState = (): AnamneseFormData => ({
  child: {
    name: '',
    birthDate: '',
    gender: 'male',
    nationalIdentity: '',
    otherInfo: '',
    age: 0,
  },
  caregiver: {
    name: '',
    relationship: '',
    contact: '',
  },
  clinicalHistory: emptyClinicalHistory(),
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

const useAnamneseForm = () => {
  const [formData, setFormData] = useState<AnamneseFormData>(initialState);

  const updateFormData = useCallback((path: string, value: unknown) => {
    setFormData((prevData) => setAtPath(prevData, path, value));
  }, []);

  return { formData, setFormData, updateFormData };
};

export default useAnamneseForm;
