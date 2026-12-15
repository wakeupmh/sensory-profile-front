import type { GoalCommentsClient } from '../../types/goalComments';
import type {
  CommunicationLog,
  CommunicationLogQueryParams,
  CommunicationLogSummary,
  CreateCommunicationLogPayload,
  CreateMilestonePayload,
  DevelopmentalMilestone,
  MilestoneQueryParams,
  UpdateCommunicationLogPayload,
  UpdateMilestonePayload,
} from '../../types/development';
import type {
  CreateEducationPlanPayload,
  CreateSchoolCommPayload,
  EducationPlan,
  EducationPlanQueryParams,
  SchoolCommQueryParams,
  SchoolCommunication,
  SchoolCommunicationSummary,
  UpdateEducationPlanPayload,
  UpdateSchoolCommPayload,
} from '../../types/education';
import type {
  CreateGoalPayload,
  CreateGoalProgressPayload,
  Goal,
  GoalProgressEntry,
  GoalProgressSummary,
  GoalQueryParams,
  UpdateGoalPayload,
} from '../../types/goals';
import type {
  AppointmentQueryParams,
  Comorbidity,
  CreateAppointmentPayload,
  CreateComorbidityPayload,
  CreateMedicationPayload,
  MedicalAppointment,
  MedicalAppointmentSummary,
  Medication,
  MedicationQueryParams,
  UpdateAppointmentPayload,
  UpdateComorbidityPayload,
  UpdateMedicationPayload,
} from '../../types/medical';
import type {
  CreateSessionPayload,
  CreateTherapistPayload,
  Therapist,
  TherapySession,
  TherapySessionSummary,
  TherapyType,
} from '../../types/therapy';
import { createPagedResourceApi, createResourceApi, requestData, requestList, requestVoid } from '../http';
import type { AppointmentPrep, AppointmentQuestion, UpdateQuestionPayload } from '../../types/appointmentPrep';
import type { PrescriptionReading, ReadPrescriptionPayload } from '../../types/prescription';

// ─── Terapia ────────────────────────────────────────────────────────

interface SessionQueryParams {
  childId?: string;
  therapyType?: TherapyType;
  therapistId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

const sessionResource = createPagedResourceApi<
  TherapySession, CreateSessionPayload, Partial<CreateSessionPayload>, SessionQueryParams, TherapySessionSummary
>({ basePath: '/api/therapy/sessions' });

export const therapyApi = {
  getSessions: sessionResource.list,
  createSession: sessionResource.create,
};

const therapistResource = createResourceApi<Therapist, CreateTherapistPayload, Partial<CreateTherapistPayload>>({
  basePath: '/api/therapy/therapists',
});

export const therapistApi = {
  list: therapistResource.list,
  create: therapistResource.create,
  update: therapistResource.update,
  delete: therapistResource.delete,
};

// ─── Saúde ──────────────────────────────────────────────────────────

const medicationResource = createResourceApi<
  Medication, CreateMedicationPayload, UpdateMedicationPayload, MedicationQueryParams
>({ basePath: '/api/medical/medications' });

export const medicationApi = {
  ...medicationResource,
  /** "Ler receita": lê um documento já enviado da criança (PDF ou foto de receita). Nunca sugere dose. */
  readPrescription: (token: string | null, payload: ReadPrescriptionPayload): Promise<PrescriptionReading> =>
    requestData<PrescriptionReading>('post', token, '/api/medical/medications/read-prescription', payload),
};

export const comorbidityApi = createResourceApi<
  Comorbidity, CreateComorbidityPayload, UpdateComorbidityPayload, { childId?: string }
>({ basePath: '/api/medical/comorbidities' });

export const appointmentApi = createPagedResourceApi<
  MedicalAppointment, CreateAppointmentPayload, UpdateAppointmentPayload, AppointmentQueryParams, MedicalAppointmentSummary
>({ basePath: '/api/medical/appointments' });

/** "Preparar a consulta": perguntas da família + resumo do período. */
export const appointmentPrepApi = {
  get: (token: string | null, appointmentId: string, signal?: AbortSignal): Promise<AppointmentPrep> =>
    requestData<AppointmentPrep>('get', token, `/api/medical/appointments/${appointmentId}/prep`, undefined, signal ? { signal } : undefined),

  addQuestion: (token: string | null, appointmentId: string, text: string): Promise<AppointmentQuestion> =>
    requestData<AppointmentQuestion>('post', token, `/api/medical/appointments/${appointmentId}/questions`, { text }),

  updateQuestion: (
    token: string | null,
    appointmentId: string,
    questionId: string,
    payload: UpdateQuestionPayload,
  ): Promise<AppointmentQuestion> =>
    requestData<AppointmentQuestion>('patch', token, `/api/medical/appointments/${appointmentId}/questions/${questionId}`, payload),

  removeQuestion: (token: string | null, appointmentId: string, questionId: string): Promise<void> =>
    requestVoid('delete', token, `/api/medical/appointments/${appointmentId}/questions/${questionId}`),
};

// ─── Desenvolvimento ────────────────────────────────────────────────

export const milestoneApi = createResourceApi<
  DevelopmentalMilestone, CreateMilestonePayload, UpdateMilestonePayload, MilestoneQueryParams
>({ basePath: '/api/development/milestones' });

export const communicationLogApi = createPagedResourceApi<
  CommunicationLog, CreateCommunicationLogPayload, UpdateCommunicationLogPayload,
  CommunicationLogQueryParams, CommunicationLogSummary
>({ basePath: '/api/development/logs' });

// ─── Educação ───────────────────────────────────────────────────────

export const educationPlanApi = createResourceApi<
  EducationPlan, CreateEducationPlanPayload, UpdateEducationPlanPayload, EducationPlanQueryParams
>({ basePath: '/api/education/plans' });

export const schoolCommApi = createPagedResourceApi<
  SchoolCommunication, CreateSchoolCommPayload, UpdateSchoolCommPayload,
  SchoolCommQueryParams, SchoolCommunicationSummary
>({ basePath: '/api/education/comms' });

// ─── Metas terapêuticas / PEI ───────────────────────────────────────

export const goalApi = createResourceApi<Goal, CreateGoalPayload, UpdateGoalPayload, GoalQueryParams>({
  basePath: '/api/goals',
});

export const goalProgressApi = {
  list: (token: string | null, goalId: string, signal?: AbortSignal): Promise<GoalProgressEntry[]> =>
    requestList<GoalProgressEntry>('get', token, `/api/goals/${goalId}/progress`, undefined, signal ? { signal } : undefined),

  create: (token: string | null, goalId: string, payload: CreateGoalProgressPayload): Promise<GoalProgressEntry> =>
    requestData<GoalProgressEntry>('post', token, `/api/goals/${goalId}/progress`, payload),

  summary: (token: string | null, goalId: string, signal?: AbortSignal): Promise<GoalProgressSummary> =>
    requestData<GoalProgressSummary>('get', token, `/api/goals/${goalId}/progress/summary`, undefined, signal ? { signal } : undefined),
};

/** Notes on a goal, family side (owner, delegated caregiver, care team). */
export const goalCommentApi = {
  forGoal: (goalId: string): GoalCommentsClient => ({
    list: (token, signal) =>
      requestList('get', token, `/api/goals/${goalId}/comments`, undefined, signal ? { signal } : undefined),
    create: (token, payload) => requestData('post', token, `/api/goals/${goalId}/comments`, payload),
    update: (token, commentId, content) =>
      requestData('patch', token, `/api/goals/${goalId}/comments/${commentId}`, { content }),
    remove: (token, commentId) => requestVoid('delete', token, `/api/goals/${goalId}/comments/${commentId}`),
    setThanked: (token, commentId, thanked) =>
      requestVoid(thanked ? 'put' : 'delete', token, `/api/goals/${goalId}/comments/${commentId}/thanks`),
  }),
};
