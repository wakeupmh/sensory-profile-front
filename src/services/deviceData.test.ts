import { beforeEach, describe, expect, it } from 'vitest';
import { clearHealthDataFromDevice } from './deviceData';

describe('clearHealthDataFromDevice', () => {
  beforeEach(() => localStorage.clear());

  it('removes every key that holds child or carer data and keeps preferences', () => {
    const sensitive = [
      'draft:anamnese:new',
      'sensory-profile-selected-child:logs',
      'vela.practice.child-1',
      'vela.moments.seen.child-1',
      'vela.moments.memory.child-1',
      'vela.noticed.dismissed.child-1',
      'vela.closeday.child-1',
      'vela-rights-progress:child-1',
      'vela.smartForms.askedDoctor.s1',
      'vela.crisis.snapshot:user-1',
      'vela.reports.analyzedMeta:user-1',
      'offline-log-queue',
      'delegateChild',
      'caregiverChildren',
      'vela-hard-day-reminders',
      'vela.pausa.lastValue',
      'vela.calmMode',
      'vela.carerHeavy.snoozeUntil',
    ];
    for (const key of sensitive) localStorage.setItem(key, 'x');
    localStorage.setItem('sensory-profile-theme', 'dark');

    clearHealthDataFromDevice();

    for (const key of sensitive) expect(localStorage.getItem(key), key).toBeNull();
    expect(localStorage.getItem('sensory-profile-theme')).toBe('dark');
  });
});
