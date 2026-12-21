export { default, api, DEFAULT_HTTP_TIMEOUT_MS } from './http';
export type { ApiEnvelope, HttpMethod, Page, RequestOptions, ResourceConfig } from './http';

export {
  assessmentApi,
  anamneseApi,
  draftApi,
} from './api/assessments';
export type {
  AssessmentRecord,
  AssessmentDetail,
  AnamneseRecord,
  AnamneseListEnvelope,
  AnamneseRecordEnvelope,
  AssessmentListEnvelope,
  DraftData,
} from './api/assessments';

export { childApi, resetChildrenListCache } from './api/children';
export type { ChildData, ChildPayload, ChildUpdatePayload } from './api/children';

export {
  logApi,
  voiceNoteApi,
  dailyReportApi,
  behaviorInsightsApi,
  patternsApi,
  momentsApi,
  noticedApi,
} from './api/logs';
export type { PaginatedLogs, LogQueryParams } from './api/logs';

export {
  therapyApi,
  therapistApi,
  medicationApi,
  comorbidityApi,
  appointmentApi,
  appointmentPrepApi,
  milestoneApi,
  communicationLogApi,
  educationPlanApi,
  schoolCommApi,
  goalApi,
  goalProgressApi,
  goalCommentApi,
} from './api/clinical';

export {
  consolidatedReportApi,
  professionalApi,
  anamneseSharesApi,
  assessmentSharesApi,
  sharedApi,
  childSharesApi,
  sharedChildrenApi,
  sharedNotesApi,
  childNotesApi,
  accessLogApi,
} from './api/sharing';

export {
  caregiverApi,
  clinicApi,
  careTeamApi,
} from './api/careTeam';

export {
  AIRateLimitError,
  aiSummaryApi,
  aiQuestionApi,
  consultationBriefApi,
} from './api/ai';

export { learningApi } from './api/learnings';

export { aboutApi, aboutShareUrl } from './api/about';

export { handoffApi } from './api/handoff';
export { bottleApi, handoffBottleApi, repliesApi } from './api/bottles';
export type { Bottle, BottleReply, BottleShelf, HandoffBottle, PublicHandoffBottle, ReturnedReply } from './api/bottles';
export { calendarFeedApi } from './api/calendarFeed';
export type { CalendarFeedData } from './api/calendarFeed';
export { medicationDoseApi } from './api/medicationDoses';

export { smartFormApi, smartFormPartApi } from './api/smartForms';

export {
  toUpcomingReminder,
  reminderApi,
  notificationApi,
  documentApi,
  dataExportApi,
  searchApi,
  accountApi,
} from './api/account';
export type { ConsentStatus, RawUpcomingReminderItem } from './api/account';

export { insuranceDenialApi } from './api/insuranceDenials';
export type {
  InsuranceDenial,
  InsuranceDenialStatus,
  CreateInsuranceDenialPayload,
  UpdateInsuranceDenialPayload,
} from '../types/rights';
