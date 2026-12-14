import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box } from '@radix-ui/themes';
import { useAuthContext } from '../context/AuthContext';
import { appointmentPrepApi, sharedChildrenApi } from '../services/api';
import type { AppointmentPrep, AppointmentQuestion } from '../types/appointmentPrep';
import AppointmentPrepView from '../components/appointment-prep/AppointmentPrepView';
import AfterVisitSheet from '../components/medical/AfterVisitSheet';
import GumroadButton from '../components/design-system/GumroadButton';
import LoadingSpinner from '../components/LoadingSpinner';
import { GumroadText } from '../components/design-system/GumroadHeading';
import { colors, spacing } from '../theme/tokens';

/**
 * "Preparar a consulta". Family route: /medical/appointments/:appointmentId/prep.
 * Professional route (read-only, through the child share):
 * /shared/children/:childId/appointments/:appointmentId/prep.
 */
const AppointmentPrepPage = ({ shared = false }: { shared?: boolean }) => {
  const { t } = useTranslation();
  const { appointmentId = '', childId = '' } = useParams();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [prep, setPrep] = useState<AppointmentPrep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [afterVisitOpen, setAfterVisitOpen] = useState(false);
  const [prepReloadTick, setPrepReloadTick] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const token = await getTokenRef.current();
        const data = shared
          ? await sharedChildrenApi.getAppointmentPrep(token, childId, appointmentId, ctrl.signal)
          : await appointmentPrepApi.get(token, appointmentId, ctrl.signal);
        if (!ctrl.signal.aborted) setPrep(data);
      } catch (err) {
        if (!ctrl.signal.aborted) {
          console.error(err);
          setError(t('consultPrep.loadError'));
        }
      }
    })();
    return () => ctrl.abort();
  }, [appointmentId, childId, shared, t, prepReloadTick]);

  const setQuestions = (fn: (qs: AppointmentQuestion[]) => AppointmentQuestion[]) =>
    setPrep((p) => (p ? { ...p, questions: fn(p.questions) } : p));

  const run = useCallback(async (fn: (token: string | null) => Promise<void>) => {
    setActionError(null);
    try {
      await fn(await getTokenRef.current());
    } catch (err) {
      console.error(err);
      setActionError(t('consultPrep.saveError'));
    }
  }, [t]);

  const back = shared ? `/shared/children/${childId}` : '/medical';

  return (
    <Box style={{ maxWidth: 760, margin: '0 auto' }}>
      <Link to={back} className="prep-no-print" style={{ display: 'inline-flex', minHeight: 44, alignItems: 'center', color: colors.ink }}>
        ← {t('consultPrep.back')}
      </Link>
      {error && (
        <GumroadText level="body-md" as="p" role="alert">{error}</GumroadText>
      )}
      {actionError && (
        <GumroadText level="body-sm" as="p" role="alert" style={{ marginBottom: spacing.sm }}>{actionError}</GumroadText>
      )}
      {!prep && !error && <LoadingSpinner />}
      {prep && !shared && new Date(prep.appointment.occurredAt).getTime() <= Date.now() && (
        <GumroadButton variant="secondary" size="md" onClick={() => setAfterVisitOpen(true)} style={{ minHeight: 44, margin: '12px 0' }}>
          {t('afterVisit.open')}
        </GumroadButton>
      )}
      {prep && afterVisitOpen && (
        <AfterVisitSheet
          appointment={{ id: appointmentId, childId: prep.appointment.childId, occurredAt: prep.appointment.occurredAt }}
          activeMeds={prep.summary.medications?.active ?? []}
          onClose={() => setAfterVisitOpen(false)}
          onSaved={() => setPrepReloadTick((n) => n + 1)}
        />
      )}
      {prep && (
        <AppointmentPrepView
          prep={prep}
          editable={!shared}
          onAdd={(text) =>
            run(async (token) => {
              const q = await appointmentPrepApi.addQuestion(token, appointmentId, text);
              setQuestions((qs) => [...qs, q]);
            })
          }
          onToggleAsked={(q) =>
            run(async (token) => {
              const updated = await appointmentPrepApi.updateQuestion(token, appointmentId, q.id, { asked: q.askedAt == null });
              setQuestions((qs) => qs.map((x) => (x.id === q.id ? updated : x)));
            })
          }
          onRemove={(q) =>
            run(async (token) => {
              await appointmentPrepApi.removeQuestion(token, appointmentId, q.id);
              setQuestions((qs) => qs.filter((x) => x.id !== q.id));
            })
          }
        />
      )}
    </Box>
  );
};

export default AppointmentPrepPage;
