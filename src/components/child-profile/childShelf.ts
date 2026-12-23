import type { ChildProfile, ChildShelf } from '../../types/child';

export interface ShelfRow {
  id: 'logs' | 'health' | 'therapy' | 'school' | 'evolution' | 'profile' | 'papers';
  to: string;
  /** Só o que existe, com a quantidade: "2 remédios · 1 consulta". */
  facts: { key: keyof ChildShelf; count: number }[];
}

const ROWS: { id: ShelfRow['id']; keys: (keyof ChildShelf)[]; to: (q: string, has: (k: keyof ChildShelf) => boolean) => string }[] = [
  { id: 'logs', keys: ['logs'], to: (q) => `/logs?${q}` },
  { id: 'health', keys: ['medications', 'appointments', 'conditions'], to: (q) => `/medical?${q}` },
  { id: 'therapy', keys: ['therapySessions'], to: (q) => `/therapy?${q}` },
  { id: 'school', keys: ['educationPlans', 'schoolMessages'], to: (q) => `/education?${q}` },
  {
    id: 'evolution',
    keys: ['goals', 'learnings', 'milestones'],
    to: (q, has) => `/evolucao?aba=${has('goals') ? 'metas' : has('learnings') ? 'aprendizados' : 'desenvolvimento'}&${q}`,
  },
  { id: 'profile', keys: ['assessments'], to: () => '/assessments' },
  { id: 'papers', keys: ['documents', 'forms'], to: () => '/papeis' },
];

/** O servidor antigo só manda as contagens do período; valem até o novo responder. */
export function shelfOf({ shelf, stats }: Pick<ChildProfile, 'shelf' | 'stats'>): ChildShelf {
  return shelf ?? {
    logs: stats.logCount, assessments: stats.assessmentCount, medications: stats.activeMedicationCount, conditions: 0, appointments: 0,
    therapySessions: stats.therapySessionCount, educationPlans: stats.educationPlanCount, schoolMessages: 0, goals: 0, learnings: 0,
    milestones: stats.achievedMilestoneCount, documents: 0, forms: 0,
  };
}

/** As seções com conteúdo, na ordem fixa da tela. As vazias não aparecem. */
export function shelfRows(shelf: ChildShelf, childId: string): ShelfRow[] {
  const q = `childId=${encodeURIComponent(childId)}`;
  return ROWS.flatMap(({ id, keys, to }) => {
    const facts = keys.filter((key) => shelf[key] > 0).map((key) => ({ key, count: shelf[key] }));
    return facts.length ? [{ id, to: to(q, (k) => shelf[k] > 0), facts }] : [];
  });
}

/** Tudo que dá para começar, tenha ou não conteúdo. O lembrete abre aqui mesmo. */
export const addLinks = (childId: string) => {
  const q = `childId=${encodeURIComponent(childId)}`;
  return [
    { id: 'health', to: `/medical?${q}` },
    { id: 'therapy', to: `/therapy?${q}` },
    { id: 'school', to: `/education?${q}` },
    { id: 'goal', to: `/evolucao?aba=metas&${q}` },
    { id: 'learning', to: `/evolucao?aba=aprendizados&${q}` },
    { id: 'milestone', to: `/evolucao?aba=desenvolvimento&${q}` },
    { id: 'document', to: `/documents?${q}` },
    { id: 'form', to: `/forms?${q}` },
    { id: 'profile', to: '/assessment/new' },
    { id: 'anamnese', to: '/anamneses' },
  ] as const;
};
