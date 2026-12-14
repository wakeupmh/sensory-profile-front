export type Destination = 'school' | 'medical' | 'therapist' | 'health' | 'family';

export const DESTINATIONS: Destination[] = ['school', 'medical', 'therapist', 'health', 'family'];

/** Roteiros de ligação existentes (ver messages.calls.* nos JSON). */
export type CallId =
  | 'schoolMeeting'
  | 'medicalReport'
  | 'medicalPrescription'
  | 'healthAuthorize'
  | 'healthDenialWritten';

export interface ScenarioDef {
  id: string;
  destination: Destination;
  /** Presente quando há roteiro de ligação para esta situação. */
  call?: CallId;
}

/** Ordem da tela. Os textos ficam em messages.items.<id> (title, body). */
export const SCENARIOS: ScenarioDef[] = [
  { id: 'schoolDayHard', destination: 'school' },
  { id: 'schoolMeeting', destination: 'school', call: 'schoolMeeting' },
  { id: 'schoolAdaptation', destination: 'school' },
  { id: 'medicalReport', destination: 'medical', call: 'medicalReport' },
  { id: 'medicalPrescription', destination: 'medical', call: 'medicalPrescription' },
  { id: 'medicalEffect', destination: 'medical' },
  { id: 'therapistReschedule', destination: 'therapist' },
  { id: 'therapistWeek', destination: 'therapist' },
  { id: 'healthAuthorize', destination: 'health', call: 'healthAuthorize' },
  { id: 'healthDenialWritten', destination: 'health', call: 'healthDenialWritten' },
  { id: 'familyHelpSchedule', destination: 'family' },
  { id: 'familyCalming', destination: 'family' },
];

export const scenariosFor = (destination: Destination): ScenarioDef[] =>
  SCENARIOS.filter((s) => s.destination === destination);
