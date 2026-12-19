import type { ReportSpecialty } from './api/documents';

export interface AnalyzedReportMeta {
  specialty: ReportSpecialty;
  reportDate: string | null;
  applied: boolean;
}

export const ANALYZED_META_STORAGE_PREFIX = 'vela.reports.analyzedMeta:';

const VALID_SPECIALTIES = new Set<ReportSpecialty>([
  'fonoaudiologia',
  'terapia_ocupacional',
  'psicologia',
  'neuropediatria',
  'escola',
  'psicopedagogia',
  'fisioterapia',
  'outro',
]);

function storageKey(userId: string): string {
  return `${ANALYZED_META_STORAGE_PREFIX}${userId}`;
}

export function loadAnalyzedReportMeta(
  userId: string | null | undefined,
  storage: Storage = localStorage,
): Record<string, AnalyzedReportMeta> {
  if (!userId) return {};
  try {
    const raw = storage.getItem(storageKey(userId));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, AnalyzedReportMeta> = {};
    for (const [docId, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      const entry = value as Record<string, unknown>;
      const specialty =
        typeof entry.specialty === 'string' && VALID_SPECIALTIES.has(entry.specialty as ReportSpecialty)
          ? (entry.specialty as ReportSpecialty)
          : 'outro';
      const reportDate = typeof entry.reportDate === 'string' ? entry.reportDate : null;
      const applied = Boolean(entry.applied);
      clean[docId] = { specialty, reportDate, applied };
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveAnalyzedReportMeta(
  userId: string | null | undefined,
  meta: Record<string, AnalyzedReportMeta>,
  storage: Storage = localStorage,
): void {
  if (!userId) return;
  try {
    const key = storageKey(userId);
    if (Object.keys(meta).length === 0) {
      storage.removeItem(key);
      return;
    }
    storage.setItem(key, JSON.stringify(meta));
  } catch {
    // armazenamento indisponível ou cheio: mantém apenas em memória
  }
}
