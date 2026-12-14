import type { ChildData } from '../../services/api';
import type { Comorbidity, Medication } from '../../types/medical';
import type { DailyLog } from '../../types/logs';
import type { EducationPlan } from '../../types/education';

/** Dados que a página de mensagens consegue buscar. Qualquer um pode faltar. */
export interface MessageSourceData {
  child: Pick<ChildData, 'name' | 'birthDate' | 'sensoryTriggers' | 'calmingStrategies'> | null;
  medications: Medication[];
  comorbidities: Comorbidity[];
  educationPlans: EducationPlan[];
  crisisLogs: DailyLog[];
}

/** Valores já prontos para os marcadores de `template.ts`. Ausente = null. */
export interface MessageValues {
  child: string | null;
  age: string | null;
  school: string | null;
  meds: string | null;
  diagnoses: string | null;
  lastCrisis: string | null;
  triggers: string | null;
  calming: string | null;
}

/** Textos de apoio já traduzidos (o chamador passa `t`), para este módulo seguir puro. */
export interface MessageFormatters {
  ageYears: (years: number) => string;
  medsLine: (list: string) => string;
  diagnosesLine: (list: string) => string;
  lastCrisisLine: (date: string) => string;
  schoolName: (name: string) => string;
  triggersLine: (text: string) => string;
  calmingLine: (text: string) => string;
  formatDate: (iso: string) => string;
}

const clean = (v: string | null | undefined): string | null => {
  const s = (v ?? '').replace(/\s+/g, ' ').trim();
  return s === '' ? null : s;
};

/** Primeiro nome, para não aparecer o sobrenome na mensagem à escola. */
export function firstNameOf(fullName: string | null | undefined): string | null {
  const s = clean(fullName);
  return s ? s.split(' ')[0] : null;
}

/** Idade em anos completos. Null se a data faltar ou for inválida/futura. */
export function ageInYears(birthDate: string | null | undefined, today: Date = new Date()): number | null {
  const s = clean(birthDate);
  if (!s) return null;
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  let years = today.getFullYear() - y;
  const beforeBirthday =
    today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d);
  if (beforeBirthday) years -= 1;
  return years >= 0 ? years : null;
}

/** Nomes que contam como "última crise" no registro rápido (pt-BR e en-US). */
const CRISIS_BEHAVIORS = new Set(['crise', 'meltdown']);

export function latestCrisisDate(logs: DailyLog[]): string | null {
  let latest: string | null = null;
  for (const log of logs) {
    if (log.logType !== 'abc') continue;
    const behavior = (log.data as { behavior?: unknown }).behavior;
    if (typeof behavior !== 'string' || !CRISIS_BEHAVIORS.has(behavior.trim().toLowerCase())) continue;
    if (!latest || log.occurredAt > latest) latest = log.occurredAt;
  }
  return latest;
}

export function buildMessageValues(
  source: MessageSourceData,
  fmt: MessageFormatters,
  today: Date = new Date(),
): MessageValues {
  const child = source.child;
  const firstName = firstNameOf(child?.name);
  const years = ageInYears(child?.birthDate, today);

  const activeMeds = source.medications
    .filter((m) => m.active)
    .map((m) => clean([clean(m.name), clean(m.dosage)].filter(Boolean).join(' ')))
    .filter((s): s is string => s !== null);

  const diagnoses = source.comorbidities
    .map((c) => clean(c.conditionName))
    .filter((s): s is string => s !== null);

  // Plano mais recente, pela data de início (formato YYYY-MM-DD ordena sozinho).
  const plan = [...source.educationPlans].sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''))[0];
  const school = clean(plan?.schoolName);

  const crisis = latestCrisisDate(source.crisisLogs);

  return {
    child: firstName,
    age: years === null ? null : fmt.ageYears(years),
    school: school ? fmt.schoolName(school) : null,
    meds: activeMeds.length ? fmt.medsLine(activeMeds.join('; ')) : null,
    diagnoses: diagnoses.length ? fmt.diagnosesLine(diagnoses.join(', ')) : null,
    lastCrisis: crisis ? fmt.lastCrisisLine(fmt.formatDate(crisis)) : null,
    triggers: clean(child?.sensoryTriggers) ? fmt.triggersLine(clean(child?.sensoryTriggers) as string) : null,
    calming: clean(child?.calmingStrategies) ? fmt.calmingLine(clean(child?.calmingStrategies) as string) : null,
  };
}

/** Converte para o formato que `renderTemplate` espera. */
export function toTemplateValues(v: MessageValues): Record<string, string | null> {
  return {
    child: v.child,
    age: v.age,
    school: v.school,
    meds: v.meds,
    diagnoses: v.diagnoses,
    lastCrisis: v.lastCrisis,
    triggers: v.triggers,
    calming: v.calming,
  };
}

/** Data de hoje no fuso local, como YYYY-MM-DD (formato de `deniedOn`). */
export function localIsoDate(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
