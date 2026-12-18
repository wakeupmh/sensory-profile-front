import type { DocumentRecord } from '../../types/documents';
import type { GoalDomain } from '../../types/goals';
import type { MilestoneCategory, MilestoneStatus } from '../../types/development';
import type { LearningCategory, LearningOutcome } from '../../types/learnings';
import { requestData } from '../http';
import { documentApi as baseDocumentApi } from './account';

export type ReportSpecialty =
  | 'fonoaudiologia'
  | 'terapia_ocupacional'
  | 'psicologia'
  | 'neuropediatria'
  | 'escola'
  | 'psicopedagogia'
  | 'fisioterapia'
  | 'outro';

export type ReportFilterKey =
  | 'all'
  | 'fonoaudiologia'
  | 'terapia_ocupacional'
  | 'psicologia'
  | 'neuropediatria'
  | 'escola'
  | 'outro';

export interface ReportGoalSuggestion {
  title: string;
  domain: GoalDomain;
  description: string;
}

export interface ReportMilestoneSuggestion {
  title: string;
  category: MilestoneCategory;
  status: MilestoneStatus;
  notes: string;
}

export interface ReportLearningSuggestion {
  title: string;
  category: LearningCategory;
  description: string;
  outcome: LearningOutcome;
}

export interface ReportReminderSuggestion {
  title: string;
  dueDate: string; // YYYY-MM-DD
}

export interface ReportAnalysisResult {
  summary: string;
  specialty: ReportSpecialty;
  professionalName: string | null;
  reportDate: string | null; // YYYY-MM-DD
  nextReviewDate: string | null; // YYYY-MM-DD
  highlights: string[];
  suggestedGoals: ReportGoalSuggestion[];
  suggestedMilestones: ReportMilestoneSuggestion[];
  suggestedLearnings: ReportLearningSuggestion[];
  suggestedReminder: ReportReminderSuggestion | null;
}

export interface AnalyzeDocumentPayload {
  locale?: 'pt-BR' | 'en-US';
  childName?: string;
}

/** MIME types accepted by POST /api/documents/:id/analyze (Bedrock Converse limits). */
export const ANALYZABLE_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_ANALYZE_PDF_BYTES = Math.floor(4.5 * 1024 * 1024);
export const MAX_ANALYZE_IMAGE_BYTES = Math.floor(3.75 * 1024 * 1024);

export function canAnalyzeDocument(doc: Pick<DocumentRecord, 'mimeType' | 'sizeBytes'>): boolean {
  const mime = (doc.mimeType || '').toLowerCase();
  if (!ANALYZABLE_MIME_TYPES.has(mime)) return false;
  if (mime === 'application/pdf') return doc.sizeBytes <= MAX_ANALYZE_PDF_BYTES;
  return doc.sizeBytes <= MAX_ANALYZE_IMAGE_BYTES;
}

export function isSupportedAnalyzeMime(mimeType: string): boolean {
  return ANALYZABLE_MIME_TYPES.has((mimeType || '').toLowerCase());
}

/** Convert a YYYY-MM-DD date string into a midday UTC ISO datetime for reminderApi.create. */
export function toDueAtIso(dueDate: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    return `${dueDate}T12:00:00.000Z`;
  }
  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

/** Normalize specialty filter grouping so psicopedagogia/fisioterapia map cleanly to "Outros" chip. */
export function specialtyToFilterKey(specialty: ReportSpecialty): Exclude<ReportFilterKey, 'all'> {
  switch (specialty) {
    case 'fonoaudiologia':
    case 'terapia_ocupacional':
    case 'psicologia':
    case 'neuropediatria':
    case 'escola':
      return specialty;
    default:
      return 'outro';
  }
}

/** Heuristic specialty inference from document title, description and linked resourceType. */
export function inferDocumentSpecialty(
  doc: Pick<DocumentRecord, 'title' | 'description' | 'resourceType'>,
): ReportSpecialty {
  const haystack = `${doc.title ?? ''} ${doc.description ?? ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_\-./]+/g, ' ');

  if (/\b(fono|fonoaudiolog|linguagem|fala|caa|audic|deglut)/.test(haystack)) {
    return 'fonoaudiologia';
  }
  if (/\b(terapia ocupacional|terapeuta ocupacional|integracao sensorial|\bto\b|sensorial)/.test(haystack)) {
    return 'terapia_ocupacional';
  }
  if (/\b(psicopedag)/.test(haystack)) {
    return 'psicopedagogia';
  }
  if (/\b(psicol|aba|comportament|terapia cognitiv|tcc|t\.\s*c\.\s*c)/.test(haystack)) {
    return 'psicologia';
  }
  if (/\b(neuro|neuropediat|neurolog|psiquiat|laudo medic|cid|tea|tdah|receita)/.test(haystack)) {
    return 'neuropediatria';
  }
  if (/\b(fisio|motricidade|fisioterap)/.test(haystack)) {
    return 'fisioterapia';
  }
  if (
    /\b(escol|pei|aee|boletim|parecer escolar|profess|coordenac|creche)/.test(haystack) ||
    doc.resourceType === 'education_plan' ||
    doc.resourceType === 'school_comm'
  ) {
    return 'escola';
  }
  return 'outro';
}

export function analyzeDocument(
  token: string | null,
  id: string,
  payload: AnalyzeDocumentPayload = {},
  signal?: AbortSignal,
): Promise<ReportAnalysisResult> {
  return requestData<ReportAnalysisResult>(
    'post',
    token,
    `/api/documents/${encodeURIComponent(id)}/analyze`,
    payload,
    signal ? { signal } : undefined,
  );
}

export const documentApi = {
  ...baseDocumentApi,
  analyze: analyzeDocument,
};
