export type SmartFormTemplateStatus = 'uploading' | 'parsing' | 'ready' | 'failed';
export type SmartFormSubmissionStatus = 'draft' | 'completed';

export type SmartFormFieldType =
  | 'text'
  | 'textarea'
  | 'single_choice'
  | 'multi_choice'
  | 'boolean'
  | 'scale'
  | 'date'
  | 'signature';

export type SmartFormCategory =
  | 'school_pei'
  | 'clinic_anamnese'
  | 'medical_intake'
  | 'therapy'
  | 'other';

export type VelaPrefillKey =
  | 'child.name'
  | 'child.birthDate'
  | 'child.age'
  | 'child.notes'
  | 'medical.medications'
  | 'medical.comorbidities'
  | 'education.schoolName'
  | 'education.planType'
  | 'therapy.therapists'
  | 'sensory.highlights'
  | 'learnings.summary'
  | 'form.today'
  | 'assessment.item'
  /** Copied from the last time a similar form was filled. */
  | 'form.previous'
  /** Answered by someone else through a part link; sourceLabel is who. */
  | 'form.helper';

export interface NormalizedBox {
  /** Normalized 0..1 from left edge of the page */
  x: number;
  /** Normalized 0..1 from top edge of the page */
  y: number;
  /** Normalized 0..1 width */
  w: number;
  /** Normalized 0..1 height */
  h: number;
}

export interface SmartFormFieldOption {
  value: string;
  label: string;
  box?: NormalizedBox;
  acroformValue?: string;
}

export interface SmartFormFieldTarget {
  /** 1-based page number */
  page: number;
  box: NormalizedBox;
}

export interface SmartFormField {
  id: string;
  label: string;
  originalLabel?: string;
  helperHint?: string | null;
  placeholder?: string;
  type: SmartFormFieldType;
  required?: boolean;
  options?: SmartFormFieldOption[];
  scaleMin?: number;
  scaleMax?: number;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
  velaPrefillKey?: VelaPrefillKey | null;
  acroformFieldName?: string | null;
  target?: SmartFormFieldTarget | null;
  // ── Form compiler output (absent on templates read before the compiler) ──
  /** Plain-language question; may contain the {crianca} token. */
  plainQuestion?: string | null;
  /** Everyday example ("Ex.: …"). */
  example?: string | null;
  /** Who answers: caregiver (default), the professional, or office-only boxes. */
  audience?: SmartFormFieldAudience;
  autoValue?: 'today' | null;
  scaleGroupId?: string | null;
  instrumentRef?: { instrumentId: 'atec'; itemNumber: number } | null;
  /** Reply control chosen by the compiler; absent or incompatible means the default control. */
  widget?: SmartFormFieldWidget | null;
  /** Unit shown after a 'number' widget, e.g. "horas". */
  widgetUnit?: string | null;
}

export type SmartFormFieldAudience = 'caregiver' | 'professional' | 'office';

/** Closed catalog of reply controls the form compiler may choose for a field. */
export type SmartFormFieldWidget = 'chips' | 'tide' | 'time' | 'number' | 'yesno' | 'date' | 'longtext';

export interface SmartFormScaleGroup {
  id: string;
  intro?: string | null;
  options: Array<{ value: string; plainLabel: string; hint?: string | null; level?: number | null }>;
}

export interface SmartFormCompileState {
  status: 'pending' | 'done' | 'failed';
  cursor: number;
  total: number;
  version: number;
}

export interface SmartFormSection {
  id: string;
  title: string;
  description?: string | null;
  pageStart?: number;
  fields: SmartFormField[];
  /** Compiler output: what the conversational guide says around this block. */
  guide?: SmartFormSectionGuide | null;
}

/** Lines the guide says around a block; reactions describe answers without judging them. */
export interface SmartFormSectionGuide {
  intro?: string | null;
  reactionHigh?: string | null;
  reactionLow?: string | null;
}

export interface AcroformFieldDescriptor {
  name: string;
  type: 'text' | 'checkbox' | 'radio' | 'dropdown' | 'other' | string;
  page?: number;
  rect?: NormalizedBox;
  options?: string[];
}

export interface SmartFormPageFailure {
  /** 1-based page number that failed or was cut short during reading. */
  page: number;
  reason?: 'parse_error' | 'truncated' | 'unreadable' | string;
}

export type SmartFormSourceOrigin = 'pdf' | 'photo';

export interface SmartFormSchema {
  formTitle?: string;
  language?: 'pt-BR' | 'en-US' | string;
  category?: SmartFormCategory | string;
  sections: SmartFormSection[];
  acroformFields?: AcroformFieldDescriptor[];
  scaleGroups?: SmartFormScaleGroup[];
  compile?: SmartFormCompileState;
  knownInstrument?: 'atec' | null;
  /** Original upload medium, preserved even when multiple photos are bundled into a PDF. */
  sourceOrigin?: SmartFormSourceOrigin;
  /** Pages whose automatic reading failed or was cut short and need manual review. */
  failedPages?: SmartFormPageFailure[];
}

export interface SmartFormTemplate {
  id: string;
  userId: string;
  title: string;
  sourceFilename: string;
  sourceMime: string;
  pageCount: number;
  parsedPagesCount: number;
  parsingStartedAt: string | null;
  schemaJson: SmartFormSchema | null;
  hasAcroform: boolean;
  status: SmartFormTemplateStatus;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export type SmartFormAnswerValue = string | string[] | number | boolean | null;

export interface SmartFormPrefillEntry {
  prefillKey: VelaPrefillKey;
  sourceLabel: string;
  verified: boolean;
}

export interface SmartFormLayoutOverride {
  /** Horizontal nudge in normalized page units (-1..1) */
  dx?: number;
  /** Vertical nudge in normalized page units (-1..1) */
  dy?: number;
  /** Relative font multiplier (0.5..2.5) */
  fontScale?: number;
  page?: number;
}

export interface SmartFormSubmission {
  id: string;
  templateId: string;
  childId: string;
  userId: string;
  authorUserId: string | null;
  title: string;
  answersJson: Record<string, SmartFormAnswerValue>;
  prefillMetaJson: Record<string, SmartFormPrefillEntry>;
  layoutOverridesJson: Record<string, SmartFormLayoutOverride>;
  currentStep: number;
  status: SmartFormSubmissionStatus;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SmartFormSubmissionContext {
  submission: SmartFormSubmission;
  template: SmartFormTemplate;
  sourceDownloadUrl: string;
  pageDownloadUrls: string[];
}

export interface CreateSmartFormTemplatePayload {
  title: string;
  sourceFilename: string;
  sourceMime: string;
  sourceOrigin?: SmartFormSourceOrigin;
  pageCount: number;
  sizeBytes?: number | null;
  acroformFields?: AcroformFieldDescriptor[];
}

export interface CreateSmartFormTemplateResponse {
  template: SmartFormTemplate;
  sourceUploadUrl: string;
  pageUploadUrls: string[];
}

export interface TemplateSourceUrls {
  sourceDownloadUrl: string;
  pageDownloadUrls: string[];
}

export interface CreateSmartFormSubmissionPayload {
  templateId: string;
  childId: string;
  title?: string;
}

export interface UpdateSmartFormSubmissionPayload {
  title?: string;
  answersJson?: Record<string, SmartFormAnswerValue>;
  prefillMetaJson?: Record<string, SmartFormPrefillEntry>;
  layoutOverridesJson?: Record<string, SmartFormLayoutOverride>;
  currentStep?: number;
  status?: SmartFormSubmissionStatus;
}

export interface ListSmartFormSubmissionsParams {
  childId?: string;
  templateId?: string;
  status?: SmartFormSubmissionStatus;
}

// ─── "Pedir a outra pessoa" ─────────────────────────────────────────

export type SmartFormPartAnswer = string | string[] | number | boolean;

export interface SmartFormPart {
  id: string;
  recipientLabel: string;
  questionIds: string[];
  answeredAt: string | null;
  expiresAt: string;
  createdAt: string;
  answers: Record<string, SmartFormPartAnswer> | null;
}

export interface SmartFormPartQuestion {
  id: string;
  question: string;
  example: string | null;
  type: SmartFormFieldType;
  options: Array<{ value: string; label: string }>;
  scaleMin: number | null;
  scaleMax: number | null;
  scaleMinLabel: string | null;
  scaleMaxLabel: string | null;
}

export interface PublicSmartFormPart {
  formTitle: string;
  childFirstName: string;
  recipientLabel: string;
  questions: SmartFormPartQuestion[];
  answered: boolean;
  expiresAt: string;
}
