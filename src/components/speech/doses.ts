import { medicationApi, medicationDoseApi, type ChildData } from '../../services/api';
import type { Medication, MedicationDose } from '../../types/medical';
import { occurredAt, type Draft } from './speechDraft';

/** Um remédio cadastrado e a última dose anotada nas últimas 24 horas (null: nenhuma; undefined: não deu para saber). */
export interface KnownMedicine {
  medication: Medication;
  lastDose: MedicationDose | null | undefined;
}

/** O servidor aceita anotar uma dose até 24 horas depois. */
const DOSE_MAX_PAST_MS = 24 * 3_600_000;
const MIN_NAME = 4;

const words = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= MIN_NAME);

/** O mesmo remédio, se a primeira palavra do nome cadastrado foi dita ("Risperidona 1 mg" e "a risperidona"). */
export function sameMedicine(said: string, registered: string): boolean {
  const [first] = words(registered);
  return Boolean(first) && words(said).includes(first);
}

/** Os remédios ativos de cada criança. Se a busca falhar, a fala volta para a pessoa como está. */
export async function loadMedicines(token: string | null, children: ChildData[]): Promise<KnownMedicine[]> {
  const perChild = await Promise.all(
    children.map(async (child) => {
      const [medications, doses] = await Promise.all([
        medicationApi.list(token, { childId: child.id, active: true }),
        medicationDoseApi.list(token, child.id).catch(() => undefined),
      ]);
      return medications.map((medication) => ({
        medication,
        lastDose: doses && (doses.find((d) => d.medicationId === medication.id) ?? null),
      }));
    }),
  );
  return perChild.flat();
}

/** Os cadastrados que combinam com o que foi dito, um por criança; dois na mesma criança é dúvida, e dúvida não vira dose. */
function candidates(said: string, known: KnownMedicine[]): KnownMedicine[] {
  const byChild = new Map<string, KnownMedicine[]>();
  for (const k of known) {
    if (!sameMedicine(said, k.medication.name)) continue;
    byChild.set(k.medication.childId, [...(byChild.get(k.medication.childId) ?? []), k]);
  }
  return [...byChild.values()].flatMap((list) => (list.length === 1 ? list : []));
}

/**
 * Liga cada dose falada a um remédio cadastrado. A que não tem par sai da
 * lista e o trecho volta em `rest`: nada do que foi dito se perde.
 */
export function matchDoses(drafts: Draft[], known: KnownMedicine[]): { drafts: Draft[]; rest: string[] } {
  const rest: string[] = [];
  const kept = drafts.flatMap((draft): Draft[] => {
    if (draft.item.kind !== 'dose') return [draft];
    const medicines = candidates(draft.item.name, known);
    const match = medicines.find((m) => m.medication.childId === draft.childId) ?? (medicines.length === 1 ? medicines[0] : undefined);
    if (!match) {
      rest.push(draft.item.quote);
      return [];
    }
    return [{ ...draft, childId: match.medication.childId, medicines }];
  });
  return { drafts: kept, rest };
}

export const doseMedicine = (draft: Draft): KnownMedicine | undefined =>
  draft.medicines?.find((m) => m.medication.childId === draft.childId);

/** A hora da dose, ou null quando falta a hora ou já passou do prazo de anotar. */
export function doseGivenAt(draft: Draft, today: string, now: Date): string | null {
  if (draft.item.kind !== 'dose') return null;
  const { date, time } = draft.item;
  if (date !== today && !time) return null;
  const at = occurredAt(date, time, today, now);
  return now.getTime() - Date.parse(at) >= DOSE_MAX_PAST_MS ? null : at;
}

/**
 * Guarda a dose uma vez só. A rota não tem chave de idempotência: se a
 * resposta se perdeu, a lista diz se ela já ficou guardada.
 */
export async function giveDose(token: string | null, childId: string, medicationId: string, givenAt: string): Promise<void> {
  try {
    await medicationDoseApi.give(token, childId, medicationId, givenAt);
  } catch (err) {
    const doses = await medicationDoseApi.list(token, childId).catch(() => []);
    if (!doses.some((d) => d.medicationId === medicationId && Date.parse(d.givenAt) === Date.parse(givenAt))) throw err;
  }
}
