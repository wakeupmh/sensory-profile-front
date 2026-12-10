import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/supabase', () => ({ supabase: { auth: {} } }));

import { purgeSensitiveLocalStorage } from './AuthContext';

describe('purgeSensitiveLocalStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('removes draft:*, offline-log-queue, and selectedChild:* while keeping non-sensitive keys', () => {
    localStorage.setItem('draft:sensory-profile:child-1', '{"a":1}');
    localStorage.setItem('draft:anamnese:new', '{"b":2}');
    localStorage.setItem('offline-log-queue', '[{"id":"1"}]');
    localStorage.setItem('selectedChild:logs', 'child-1');
    localStorage.setItem('sensory-profile-theme', 'dark');

    purgeSensitiveLocalStorage();

    expect(localStorage.getItem('draft:sensory-profile:child-1')).toBeNull();
    expect(localStorage.getItem('draft:anamnese:new')).toBeNull();
    expect(localStorage.getItem('offline-log-queue')).toBeNull();
    expect(localStorage.getItem('selectedChild:logs')).toBeNull();
    expect(localStorage.getItem('sensory-profile-theme')).toBe('dark');
  });
});
