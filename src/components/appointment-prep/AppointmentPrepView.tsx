import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import { AlertDialog } from '@radix-ui/themes';
import { TrashIcon } from '@radix-ui/react-icons';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import QuietTag from '../domain/QuietTag';
import LogsSummary from '../consolidated-report/LogsSummary';
import { colors, radii, spacing } from '../../theme/tokens';
import { formatDateTime, formatShortDate } from '../../utils/date';
import type { AppointmentPrep, AppointmentQuestion, PrepGoal } from '../../types/appointmentPrep';

export const PREP_PRINT_ID = 'appointment-prep-print';

/** Prints only the prep sheet, always light. */
const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  #${PREP_PRINT_ID}, #${PREP_PRINT_ID} * { visibility: visible !important; }
  #${PREP_PRINT_ID} { position: absolute !important; left: 0; top: 0; width: 100%; padding: 16px; background: #fff !important; color: #000 !important; }
  #${PREP_PRINT_ID} .prep-no-print { display: none !important; }
}`;

interface Props {
  prep: AppointmentPrep;
  /** Family view: can add, check off and remove questions. Professional view is read-only. */
  editable: boolean;
  onAdd?: (text: string) => Promise<void>;
  onToggleAsked?: (q: AppointmentQuestion) => Promise<void>;
  onRemove?: (q: AppointmentQuestion) => Promise<void>;
}

const card: React.CSSProperties = {
  border: `1px solid ${colors['border-subtle']}`,
  boxShadow: '0 4px 16px rgba(10, 10, 26, 0.06)',
  borderRadius: radii.xl,
};

export function goalProgressText(goal: PrepGoal, t: (k: string, o?: Record<string, unknown>) => string): string {
  const unit = goal.unit ? ` ${goal.unit}` : '';
  const fmt = (v: number | null) =>
    v == null ? '—' : goal.measure === 'support' ? t(`consultPrep.support.${Math.round(v)}`) : `${v}${unit}`;
  const from = goal.startValue ?? goal.baselineValue;
  if (goal.latestValue == null) return t('consultPrep.goals.noEntries');
  return t('consultPrep.goals.progress', { from: fmt(from), to: fmt(goal.latestValue), count: goal.entriesInPeriod });
}

const AppointmentPrepView: React.FC<Props> = ({ prep, editable, onAdd, onToggleAsked, onRemove }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { appointment, questions, summary } = prep;
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<AppointmentQuestion | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !onAdd) return;
    setBusy(true);
    try {
      await onAdd(text);
      setDraft('');
    } finally {
      setBusy(false);
    }
  };

  const who = [appointment.doctorName, appointment.specialty].filter(Boolean).join(' · ');
  const periodLabel =
    summary.period.basis === 'previous_appointment' && summary.previousAppointment
      ? t('consultPrep.period.sincePrevious', { date: formatShortDate(summary.previousAppointment.occurredAt, lang) })
      : t('consultPrep.period.lastDays', { days: 30 });

  return (
    <div id={PREP_PRINT_ID}>
      <style>{PRINT_CSS}</style>
      <Flex direction="column" gap="4">
        <div>
          <GumroadHeading level="display-sm" as="h1">{t('consultPrep.title')}</GumroadHeading>
          <GumroadText level="body-md" as="p" color={colors['ink-muted']}>
            {formatDateTime(appointment.occurredAt, lang)}
            {who && ` — ${who}`}
            {appointment.clinicName && ` (${appointment.clinicName})`}
          </GumroadText>
        </div>

        <Flex className="prep-no-print" gap="2" wrap="wrap">
          <GumroadButton variant="secondary" size="md" onClick={() => window.print()} style={{ minHeight: 44 }}>
            {t('consultPrep.print')}
          </GumroadButton>
        </Flex>

        <GumroadCard color="white" shadow="none" padding="md" style={card}>
          <GumroadHeading level="title-md" as="h2">{t('consultPrep.questions.title')}</GumroadHeading>
          {questions.length === 0 && (
            <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
              {editable ? t('consultPrep.questions.emptyFamily') : t('consultPrep.questions.empty')}
            </GumroadText>
          )}
          <ol style={{ listStyle: 'none', padding: 0, margin: `${spacing.sm} 0 0`, display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
            {questions.map((q) => (
              <li key={q.id} style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, minHeight: 44 }}>
                {editable ? (
                  <label style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, flex: 1, minHeight: 44, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={q.askedAt != null}
                      onChange={() => onToggleAsked?.(q)}
                      style={{ width: 22, height: 22, flexShrink: 0 }}
                    />
                    <span style={{ textDecoration: q.askedAt ? 'line-through' : 'none', opacity: q.askedAt ? 0.6 : 1 }}>{q.text}</span>
                  </label>
                ) : (
                  <span style={{ flex: 1 }}>
                    <span aria-hidden="true">{q.askedAt ? '☑ ' : '☐ '}</span>
                    {q.text}
                  </span>
                )}
                {editable && (
                  <button
                    type="button"
                    className="vela-icon-btn quiet-danger prep-no-print"
                    aria-label={t('consultPrep.questions.removeAria', { text: q.text })}
                    onClick={() => setRemoving(q)}
                    style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', cursor: 'pointer' }}
                  >
                    <TrashIcon />
                  </button>
                )}
              </li>
            ))}
          </ol>
          {editable && (
            <form onSubmit={submit} className="prep-no-print" style={{ display: 'flex', gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' }}>
              <label htmlFor="prep-new-question" className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                {t('consultPrep.questions.newLabel')}
              </label>
              <input
                id="prep-new-question"
                value={draft}
                maxLength={500}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t('consultPrep.questions.placeholder')}
                style={{ flex: 1, minWidth: 200, minHeight: 44, padding: `0 ${spacing.sm}`, borderRadius: radii.md, border: `1px solid ${colors['border-subtle']}` }}
              />
              <GumroadButton type="submit" variant="primary" size="md" disabled={busy || !draft.trim()} style={{ minHeight: 44 }}>
                {t('consultPrep.questions.add')}
              </GumroadButton>
            </form>
          )}
        </GumroadCard>

        <GumroadCard color="white" shadow="none" padding="md" style={card}>
          <GumroadHeading level="title-md" as="h2">{t('consultPrep.summary.title')}</GumroadHeading>
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>{periodLabel}</GumroadText>

          {summary.previousAppointment?.summary && (
            <section style={{ marginTop: spacing.md }}>
              <h3 style={{ fontSize: '1rem', margin: 0 }}>{t('consultPrep.summary.previous')}</h3>
              <p style={{ margin: `${spacing.xs} 0 0` }}>{summary.previousAppointment.summary}</p>
            </section>
          )}

          {summary.logs && (
            <section style={{ marginTop: spacing.md }}>
              <h3 style={{ fontSize: '1rem', margin: `0 0 ${spacing.xs}` }}>{t('consultPrep.summary.logs')}</h3>
              <LogsSummary data={summary.logs} />
            </section>
          )}

          {summary.goals && summary.goals.length > 0 && (
            <section style={{ marginTop: spacing.md }}>
              <h3 style={{ fontSize: '1rem', margin: `0 0 ${spacing.xs}` }}>{t('consultPrep.summary.goals')}</h3>
              <ul style={{ margin: 0, paddingLeft: '1.2em' }}>
                {summary.goals.map((g) => (
                  <li key={g.id}>
                    <strong>{g.title}</strong>: {goalProgressText(g, t)}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {summary.medications && (
            <section style={{ marginTop: spacing.md }}>
              <h3 style={{ fontSize: '1rem', margin: `0 0 ${spacing.xs}` }}>{t('consultPrep.summary.medications')}</h3>
              {summary.medications.changes.length === 0 ? (
                <p style={{ margin: 0 }}>{t('consultPrep.summary.noMedChanges')}</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: '1.2em' }}>
                  {summary.medications.changes.map((c) => (
                    <li key={`${c.id}-${c.change}`}>
                      {t(`consultPrep.medChange.${c.change}`, { name: c.name, date: formatShortDate(`${c.date}T12:00:00`, lang) })}
                    </li>
                  ))}
                </ul>
              )}
              {summary.medications.active.length > 0 && (
                <p style={{ margin: `${spacing.xs} 0 0` }}>
                  {t('consultPrep.summary.activeMeds')}{' '}
                  {summary.medications.active.map((m) => [m.name, m.dosage].filter(Boolean).join(' ')).join(', ')}
                </p>
              )}
            </section>
          )}

          {summary.therapy && (
            <section style={{ marginTop: spacing.md }}>
              <h3 style={{ fontSize: '1rem', margin: `0 0 ${spacing.xs}` }}>{t('consultPrep.summary.therapy')}</h3>
              <p style={{ margin: 0 }}>{t('consultPrep.summary.sessions', { count: summary.therapy.sessionCount })}</p>
            </section>
          )}

          {summary.notableEvents.length > 0 && (
            <section style={{ marginTop: spacing.md }}>
              <h3 style={{ fontSize: '1rem', margin: `0 0 ${spacing.xs}` }}>{t('consultPrep.summary.events')}</h3>
              <ul style={{ margin: 0, paddingLeft: '1.2em' }}>
                {summary.notableEvents.map((e, i) => (
                  <li key={`${e.kind}-${i}`}>
                    <QuietTag tone={e.kind === 'appointment' ? 'cyan' : 'lavender'}>{t(`consultPrep.event.${e.kind}`)}</QuietTag>{' '}
                    {formatShortDate(e.date, lang)} — {e.label}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </GumroadCard>
      </Flex>

      <AlertDialog.Root open={removing != null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialog.Content maxWidth="420px">
          <AlertDialog.Title>{t('consultPrep.questions.removeTitle')}</AlertDialog.Title>
          <AlertDialog.Description>{removing?.text}</AlertDialog.Description>
          <Flex gap="3" mt="4" justify="end">
            <AlertDialog.Cancel>
              <GumroadButton variant="secondary">{t('consultPrep.cancel')}</GumroadButton>
            </AlertDialog.Cancel>
            <AlertDialog.Action>
              <GumroadButton
                variant="danger"
                onClick={() => {
                  if (removing) void onRemove?.(removing);
                  setRemoving(null);
                }}
              >
                {t('consultPrep.questions.remove')}
              </GumroadButton>
            </AlertDialog.Action>
          </Flex>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </div>
  );
};

export default AppointmentPrepView;
