import type { MedicalAppointment } from './medical';

export interface AppointmentQuestion {
  id: string;
  childId: string;
  appointmentId: string;
  text: string;
  answer: string | null;
  /** ISO timestamp when it was asked during the consult; null = still to ask. */
  askedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface PrepGoal {
  id: string;
  title: string;
  measure: 'number' | 'support';
  unit: string | null;
  baselineValue: number | null;
  targetValue: number | null;
  startValue: number | null;
  latestValue: number | null;
  entriesInPeriod: number;
}

export interface PrepMedicationChange {
  id: string;
  name: string;
  dosage: string | null;
  change: 'started' | 'stopped';
  date: string;
}

export interface AppointmentPrepSummary {
  period: { from: string; to: string; basis: 'previous_appointment' | 'default_window' };
  previousAppointment: {
    id: string;
    occurredAt: string;
    doctorName: string | null;
    specialty: string | null;
    summary: string | null;
  } | null;
  /** null = this block is not visible to the reader (professional without that share scope). */
  logs: { totalCount: number; byType: Record<string, number> } | null;
  goals: PrepGoal[] | null;
  medications: {
    active: Array<{ id: string; name: string; dosage: string | null; frequency: string | null }>;
    changes: PrepMedicationChange[];
  } | null;
  therapy: { sessionCount: number; byType: Record<string, number> } | null;
  notableEvents: Array<{ kind: 'appointment' | 'assessment'; date: string; label: string }>;
}

export interface AppointmentPrep {
  appointment: Pick<MedicalAppointment, 'id' | 'childId' | 'doctorName' | 'specialty' | 'clinicName' | 'occurredAt'>;
  questions: AppointmentQuestion[];
  summary: AppointmentPrepSummary;
}

export interface UpdateQuestionPayload {
  text?: string;
  answer?: string | null;
  asked?: boolean;
}
