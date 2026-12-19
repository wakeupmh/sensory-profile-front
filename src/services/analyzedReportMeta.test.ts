import { beforeEach, describe, expect, it } from 'vitest';
import {
  ANALYZED_META_STORAGE_PREFIX,
  loadAnalyzedReportMeta,
  saveAnalyzedReportMeta,
} from './analyzedReportMeta';

describe('analyzedReportMeta', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and loads analyzed metadata scoped per user', () => {
    saveAnalyzedReportMeta('user-a', {
      'doc-1': { specialty: 'fonoaudiologia', reportDate: '2026-08-10', applied: true },
    });
    saveAnalyzedReportMeta('user-b', {
      'doc-2': { specialty: 'escola', reportDate: null, applied: false },
    });

    expect(loadAnalyzedReportMeta('user-a')).toEqual({
      'doc-1': { specialty: 'fonoaudiologia', reportDate: '2026-08-10', applied: true },
    });
    expect(loadAnalyzedReportMeta('user-b')).toEqual({
      'doc-2': { specialty: 'escola', reportDate: null, applied: false },
    });
    expect(loadAnalyzedReportMeta(null)).toEqual({});
  });

  it('ignores malformed storage entries and removes empty records', () => {
    localStorage.setItem(`${ANALYZED_META_STORAGE_PREFIX}user-bad`, '{not-json');
    expect(loadAnalyzedReportMeta('user-bad')).toEqual({});

    localStorage.setItem(
      `${ANALYZED_META_STORAGE_PREFIX}user-dirty`,
      JSON.stringify({
        valid: { specialty: 'psicologia', reportDate: '2026-01-01', applied: 1 },
        invalidSpec: { specialty: 'unknown', reportDate: 123, applied: false },
        badRow: 'nope',
      }),
    );
    expect(loadAnalyzedReportMeta('user-dirty')).toEqual({
      valid: { specialty: 'psicologia', reportDate: '2026-01-01', applied: true },
      invalidSpec: { specialty: 'outro', reportDate: null, applied: false },
    });

    saveAnalyzedReportMeta('user-dirty', {});
    expect(localStorage.getItem(`${ANALYZED_META_STORAGE_PREFIX}user-dirty`)).toBeNull();
  });
});
