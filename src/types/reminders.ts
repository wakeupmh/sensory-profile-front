// Types for reminders feed (manual + derived) — GET /api/reminders/upcoming

export type ReminderOrigin = 'manual' | 'medical' | 'school' | 'milestone' | 'medication' | 'document';
export type ReminderStatus = 'pending' | 'done' | 'dismissed';

export interface UpcomingReminder {
  id: string;
  childId: string;
  title: string;
  dueAt: string;
  /** `dueAt` é um instante (avisa na hora), e não só um dia. */
  hasTime?: boolean;
  notes?: string | null;
  origin: ReminderOrigin;
  status: ReminderStatus;
  /** Quem cuida disso. Null/ausente = sem responsável. */
  assigneeUserId?: string | null;
  assigneeName?: string | null;
}

export interface Reminder {
  id: string;
  childId: string;
  title: string;
  dueAt: string;
  /** `dueAt` é um instante (avisa na hora), e não só um dia. */
  hasTime?: boolean;
  notes: string | null;
  status: ReminderStatus;
  assigneeUserId: string | null;
  assigneeName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Reminder de quem cuida, com o primeiro nome da criança (GET /api/reminders/assigned-to-me). */
export interface AssignedReminder extends Reminder {
  childFirstName: string;
}

/** Pessoa que pode receber um lembrete (GET /api/reminders/people). */
export interface ReminderPerson {
  userId: string;
  /** Null para o dono da criança. */
  name: string | null;
  role: 'owner' | 'caregiver';
  isMe: boolean;
}

export interface CreateReminderPayload {
  childId: string;
  title: string;
  dueAt: string;
  /** `dueAt` é um instante (avisa na hora), e não só um dia. */
  hasTime?: boolean;
  notes?: string | null;
  assigneeUserId?: string | null;
  assigneeName?: string | null;
}

export interface UpdateReminderPayload {
  title?: string;
  dueAt?: string;
  /** `dueAt` é um instante (avisa na hora), e não só um dia. */
  hasTime?: boolean;
  notes?: string | null;
  status?: ReminderStatus;
  assigneeUserId?: string | null;
  assigneeName?: string | null;
}

export const REMINDER_ORIGIN_LABELS: Record<ReminderOrigin, string> = {
  manual: 'Manual',
  medical: 'Retorno médico',
  school: 'Escola',
  milestone: 'Marco',
  medication: 'Medicação',
  document: 'Documento',
};

export const REMINDER_ORIGIN_ICONS: Record<ReminderOrigin, string> = {
  manual: '📌',
  medical: '🩺',
  school: '🎒',
  milestone: '🌱',
  medication: '💊',
  document: '📄',
};
