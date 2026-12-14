import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { useAuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { medicationApi, medicationDoseApi } from '../../services/api';
import type { ChildData } from '../../services/api';
import type { Medication, MedicationDose } from '../../types/medical';
import { confirmTap } from '../../utils/haptics';

const MAX_CHILDREN = 4;

interface Row {
  child: ChildData;
  medication: Medication;
  lastDose: MedicationDose | null;
  /** O histórico de doses não carregou: não dá para dizer "nenhuma dose". */
  doseUnknown: boolean;
}

const timeOf = (iso: string, lang: string) =>
  new Date(iso).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });

/** A lista traz as últimas 24 horas: a dose pode ser de ontem à noite. */
export const isToday = (iso: string, now: Date = new Date()) =>
  new Date(iso).toDateString() === now.toDateString();

/**
 * "Remédios de hoje" for calm mode: the active medications of each child,
 * with the same "Dei agora" tap the medical page uses (medicationDoseApi).
 */
export default function CalmMedicationsCard({ childrenList }: { childrenList: ChildData[] }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [givingId, setGivingId] = useState<string | null>(null);
  const childKey = childrenList.map((c) => c.id).join(',');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    void (async () => {
      try {
        const token = await getTokenRef.current();
        const out: Row[] = [];
        for (const child of childrenList.slice(0, MAX_CHILDREN)) {
          const [meds, doses] = await Promise.all([
            medicationApi.list(token, { childId: child.id, active: true }, controller.signal),
            medicationDoseApi.list(token, child.id, controller.signal).catch(() => null),
          ]);
          for (const medication of meds) {
            const lastDose = doses?.find((d) => d.medicationId === medication.id) ?? null;
            out.push({ child, medication, lastDose, doseUnknown: doses === null });
          }
        }
        if (!controller.signal.aborted) setRows(out);
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
    // childrenList muda de identidade a cada render do pai; a chave basta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childKey]);

  const give = async (row: Row) => {
    if (givingId) return;
    setGivingId(row.medication.id);
    try {
      const dose = await medicationDoseApi.give(await getTokenRef.current(), row.child.id, row.medication.id);
      confirmTap();
      setRows((prev) => prev.map((r) => (r.medication.id === row.medication.id && r.child.id === row.child.id ? { ...r, lastDose: dose, doseUnknown: false } : r)));
      toast.success(t('calm.meds.given', { name: row.medication.name }));
    } catch {
      toast.error(t('calm.meds.error'));
    } finally {
      setGivingId(null);
    }
  };

  return (
    <section aria-labelledby="calm-meds-title" data-testid="calm-meds">
      <h2 id="calm-meds-title" className="calm-card__title">{t('calm.meds.title')}</h2>
      {loading ? (
        <GumroadText level="body-sm" as="p">{t('calm.meds.loading')}</GumroadText>
      ) : loadError ? (
        <GumroadText level="body-sm" as="p" role="status">{t('calm.meds.loadError')}</GumroadText>
      ) : rows.length === 0 ? (
        <GumroadText level="body-sm" as="p">{t('calm.meds.empty')}</GumroadText>
      ) : (
        <ul className="calm-meds">
          {rows.map((row) => (
            <li key={`${row.child.id}-${row.medication.id}`} className="calm-meds__item">
              <div>
                <strong>{row.medication.name}</strong>
                {row.medication.dosage ? ` · ${row.medication.dosage}` : ''}
                <span className="calm-meds__who"> · {row.child.name}</span>
                <div className="calm-meds__last">
                  {row.lastDose
                    ? t(isToday(row.lastDose.givenAt) ? 'calm.meds.lastDose' : 'calm.meds.lastDoseYesterday', {
                        time: timeOf(row.lastDose.givenAt, i18n.language),
                      })
                    : row.doseUnknown
                      ? t('calm.meds.doseUnknown')
                      : t('calm.meds.noDoseToday')}
                </div>
              </div>
              <GumroadButton
                variant="secondary"
                size="md"
                onClick={() => void give(row)}
                disabled={givingId === row.medication.id}
                aria-label={t('calm.meds.giveAria', { name: row.medication.name, child: row.child.name })}
              >
                {t('calm.meds.give')}
              </GumroadButton>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
