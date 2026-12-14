/**
 * Estrutura das listas de direitos. Os textos ficam em rights.sections.<id>
 * (JSON). Só os fatos citados nas listas da spec aparecem lá: nada de outros
 * números, prazos ou leis.
 */
export type RightsSectionId = 'ciptea' | 'bpc' | 'healthPlan' | 'priority';

export interface RightsSectionDef {
  id: RightsSectionId;
  steps: string[];
  documents: string[];
}

export const RIGHTS_SECTIONS: RightsSectionDef[] = [
  {
    id: 'ciptea',
    steps: ['find', 'documents', 'request', 'pickup', 'validity'],
    documents: ['identity', 'cpf', 'report', 'check'],
  },
  {
    id: 'bpc',
    steps: ['cadunico', 'documents', 'inss', 'evaluation', 'income'],
    documents: ['identity', 'cpf', 'report', 'income'],
  },
  {
    id: 'healthPlan',
    steps: ['request', 'submit', 'writing', 'register', 'complaint'],
    documents: ['card', 'cpf', 'request', 'report'],
  },
  {
    id: 'priority',
    steps: ['show', 'ask', 'refused'],
    documents: ['identity', 'report'],
  },
];

/** Identificador de um item marcado, estável entre visitas: "ciptea.steps.find". */
export const progressId = (section: RightsSectionId, kind: 'steps' | 'documents', item: string): string =>
  `${section}.${kind}.${item}`;

export function sectionItemIds(section: RightsSectionDef): string[] {
  return [
    ...section.steps.map((s) => progressId(section.id, 'steps', s)),
    ...section.documents.map((d) => progressId(section.id, 'documents', d)),
  ];
}

/** Data de "YYYY-MM-DD" para exibição, sem deslocar o dia por fuso. */
export function formatDenialDate(iso: string, lang: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(lang, { day: '2-digit', month: '2-digit', year: 'numeric' });
}
