import { beforeEach, describe, expect, it } from 'vitest';
import type { ChildData } from '../api/children';
import {
  clearCrisisChildSnapshot,
  CRISIS_SNAPSHOT_PREFIX,
  extractTokenSubject,
  readCrisisChildSnapshot,
  saveCrisisChildSnapshot,
} from './crisisSnapshot';

const CHILD: ChildData = {
  id: 'c-1',
  userId: 'u-1',
  name: 'Lia Souza',
  birthDate: '2019-03-10',
  nationalIdentity: '12345678900',
  otherInfo: 'sensível',
  calmingStrategies: 'Peso nos ombros',
  sensoryTriggers: 'secador',
  emergencyContact: '192',
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
};

describe('crisisSnapshot', () => {
  beforeEach(() => localStorage.clear());

  it('stores only minimal crisis fields scoped by userId and delegateChildId', () => {
    saveCrisisChildSnapshot('u-1', [CHILD], null);
    saveCrisisChildSnapshot('u-1', [{ ...CHILD, id: 'c-2', name: 'Delegada' }], 'c-2');

    const raw = localStorage.getItem(`${CRISIS_SNAPSHOT_PREFIX}u-1`) ?? '';
    expect(raw).not.toContain('nationalIdentity');
    expect(raw).not.toContain('12345678900');
    expect(raw).not.toContain('birthDate');
    expect(raw).not.toContain('otherInfo');

    expect(readCrisisChildSnapshot('u-1', null)?.[0]).toMatchObject({
      id: 'c-1',
      name: 'Lia Souza',
      calmingStrategies: 'Peso nos ombros',
      sensoryTriggers: 'secador',
      emergencyContact: '192',
    });
    expect(readCrisisChildSnapshot('u-1', 'c-2')?.[0].name).toBe('Delegada');
    expect(readCrisisChildSnapshot('u-2', null)).toBeNull();
  });

  it('returns null for empty or corrupted snapshot data', () => {
    saveCrisisChildSnapshot('u-1', [], null);
    expect(readCrisisChildSnapshot('u-1', null)).toBeNull();

    localStorage.setItem(`${CRISIS_SNAPSHOT_PREFIX}u-1`, '{bad-json');
    expect(readCrisisChildSnapshot('u-1', null)).toBeNull();
  });

  it('clears every crisis snapshot across accounts while keeping preferences', () => {
    saveCrisisChildSnapshot('u-1', [CHILD], null);
    saveCrisisChildSnapshot('u-2', [CHILD], 'c-9');
    localStorage.setItem('sensory-profile-theme', 'dark');

    clearCrisisChildSnapshot();

    expect(readCrisisChildSnapshot('u-1', null)).toBeNull();
    expect(readCrisisChildSnapshot('u-2', 'c-9')).toBeNull();
    expect(localStorage.getItem('sensory-profile-theme')).toBe('dark');
  });

  it('extracts sub claim from JWT safely and ignores non-JWT tokens', () => {
    const payload = btoa(JSON.stringify({ sub: 'user-abc' })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(extractTokenSubject(`hdr.${payload}.sig`)).toBe('user-abc');
    expect(extractTokenSubject('token-123')).toBeNull();
    expect(extractTokenSubject(null)).toBeNull();
    expect(extractTokenSubject('a.not-json.c')).toBeNull();
  });
});
