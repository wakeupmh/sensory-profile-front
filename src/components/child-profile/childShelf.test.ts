import { describe, expect, it } from 'vitest';
import { shelfOf, shelfRows } from './childShelf';
import type { ChildShelf } from '../../types/child';

const empty: ChildShelf = {
  logs: 0, assessments: 0, medications: 0, conditions: 0, appointments: 0, therapySessions: 0, educationPlans: 0,
  schoolMessages: 0, goals: 0, learnings: 0, milestones: 0, documents: 0, forms: 0,
};

describe('a estante da criança', () => {
  it('nada guardado, nenhuma seção', () => {
    expect(shelfRows(empty, 'a')).toEqual([]);
  });

  it('mostra só o que tem conteúdo, sem citar o que é zero', () => {
    const rows = shelfRows({ ...empty, appointments: 1, medications: 2, documents: 3 }, 'a');
    expect(rows.map((r) => [r.id, r.facts])).toEqual([
      ['health', [{ key: 'medications', count: 2 }, { key: 'appointments', count: 1 }]],
      ['papers', [{ key: 'documents', count: 3 }]],
    ]);
  });

  it('Evolução abre na aba que tem algo', () => {
    expect(shelfRows({ ...empty, learnings: 1, milestones: 1 }, 'a')[0].to).toBe('/evolucao?aba=aprendizados&childId=a');
    expect(shelfRows({ ...empty, milestones: 1 }, 'a')[0].to).toBe('/evolucao?aba=desenvolvimento&childId=a');
  });

  it('sem `shelf` no servidor, usa as contagens antigas', () => {
    const stats = { assessmentCount: 1, logCount: 4, therapySessionCount: 0, activeMedicationCount: 0, achievedMilestoneCount: 0, educationPlanCount: 0 };
    expect(shelfRows(shelfOf({ stats }), 'a').map((r) => r.id)).toEqual(['logs', 'profile']);
  });
});
