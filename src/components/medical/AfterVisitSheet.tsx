import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import GumroadButton from '../design-system/GumroadButton';
import DictateButton from '../design-system/DictateButton';
import GumroadModal from '../design-system/GumroadModal';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { appointmentApi, appointmentPrepApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import type { AppointmentQuestion } from '../../types/appointmentPrep';
import type { Medication } from '../../types/medical';
import '../../styles/afterVisit.css';
import { parseVisitNotes, type VisitSuggestion } from './afterVisit';
import { buildAfterVisitPlan, saveAfterVisit, type AfterVisitResult } from './afterVisitSave';
import { formatLocalDate } from '../../utils/date';

export interface AfterVisitAppointment {
  id: string;
  childId: string;
  occurredAt: string;
  /** Resumo atual. Omita (undefined) para a tela buscar a consulta antes de salvar. */
  summary?: string | null;
}

interface AfterVisitSheetProps {
  appointment: AfterVisitAppointment;
  activeMeds: ReadonlyArray<Pick<Medication, 'id' | 'name' | 'dosage'>>;
  onClose: () => void;
  onSaved?: (result: AfterVisitResult) => void;
}

const KIND_KEY: Record<VisitSuggestion['kind'], string> = {
  exam: 'afterVisit.kind.exam',
  return: 'afterVisit.kind.return',
  medication: 'afterVisit.kind.medication',
  other: 'afterVisit.kind.other',
};

/** O dia local da consulta (prazos de retorno contam dele); se for no futuro, hoje. */
function visitDay(occurredAt: string | undefined): Date {
  const now = new Date();
  const at = occurredAt ? new Date(occurredAt) : now;
  return Number.isNaN(at.getTime()) || at > now ? now : at;
}

const AfterVisitSheet: React.FC<AfterVisitSheetProps> = ({ appointment, activeMeds, onClose, onSaved }) => {
  const { t, i18n } = useTranslation();
  const day = (d: string) => formatLocalDate(d, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const [text, setText] = useState('');
  const [suggestions, setSuggestions] = useState<VisitSuggestion[] | null>(null);
  const [questions, setQuestions] = useState<AppointmentQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [newDoses, setNewDoses] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<string | null>(appointment.summary ?? null);
  // Sem saber o resumo atual, salvar o texto novo apagaria o antigo: só salva depois de ler.
  const [summaryKnown, setSummaryKnown] = useState(appointment.summary !== undefined);
  const [loadingExtras, setLoadingExtras] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [result, setResult] = useState<AfterVisitResult | null>(null);

  // Perguntas da consulta e, se preciso, o resumo atual. A tela abre mesmo se isso falhar.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingExtras(true);
      try {
        const token = await getTokenRef.current();
        const prep = await appointmentPrepApi.get(token, appointment.id);
        if (cancelled) return;
        const list = prep.questions ?? [];
        setQuestions(list);
        setAnswers(Object.fromEntries(list.map((q) => [q.id, q.answer ?? ''])));
      } catch {
        if (!cancelled) setLoadError(true);
      }
      if (appointment.summary === undefined) {
        try {
          const token = await getTokenRef.current();
          const full = await appointmentApi.get(token, appointment.id);
          if (!cancelled) {
            setSummary(full.summary ?? null);
            setSummaryKnown(true);
          }
        } catch {
          if (!cancelled) setLoadError(true);
        }
      }
      if (!cancelled) setLoadingExtras(false);
    })();
    return () => { cancelled = true; };
  }, [appointment.id, appointment.summary]);

  const medsById = useMemo(() => new Map(activeMeds.map((m) => [m.id, m])), [activeMeds]);

  const input = {
    childId: appointment.childId,
    appointmentId: appointment.id,
    noteText: text,
    existingSummary: summary,
    suggestions: suggestions ?? [],
    newDoses,
    answers: Object.fromEntries(
      questions
        .filter((q) => (answers[q.id] ?? '').trim() !== (q.answer ?? '').trim())
        .map((q) => [q.id, answers[q.id] ?? '']),
    ),
  };
  const plan = buildAfterVisitPlan(input);
  const hasAnything =
    plan.summary !== null || plan.followUpDate !== null || plan.reminders.length > 0
    || plan.medicationUpdates.length > 0 || plan.answerUpdates.length > 0;
  const canSave = !loadingExtras && !saving && hasAnything && (plan.summary === null || summaryKnown);

  const updateSuggestion = (id: string, patch: Partial<VisitSuggestion>) =>
    setSuggestions((list) => (list ?? []).map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const handleSave = async () => {
    setSaving(true);
    setSaveError(false);
    try {
      const token = await getTokenRef.current();
      const res = await saveAfterVisit(token, input);
      setResult(res);
      onSaved?.(res);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const planLines: string[] = [];
  if (plan.summary !== null) planLines.push(t('afterVisit.plan.summary'));
  if (plan.followUpDate) planLines.push(t('afterVisit.plan.followUp', { date: day(plan.followUpDate) }));
  for (const r of plan.reminders) planLines.push(t('afterVisit.plan.reminder', { title: r.title, date: day(r.date) }));
  for (const m of plan.medicationUpdates) planLines.push(t('afterVisit.plan.dose', { name: m.medicationName, dose: m.dosage }));
  if (plan.answerUpdates.length > 0) planLines.push(t('afterVisit.plan.answers', { count: plan.answerUpdates.length }));

  if (result) {
    const failed = result.reminders.failed + result.medications.failed + result.answers.failed;
    const done: string[] = [];
    if (result.summarySaved) done.push(t('afterVisit.done.summary'));
    if (result.followUpSaved) done.push(t('afterVisit.done.followUp'));
    if (result.reminders.created > 0) done.push(t('afterVisit.done.reminders', { count: result.reminders.created }));
    if (result.medications.updated > 0) done.push(t('afterVisit.done.doses', { count: result.medications.updated }));
    if (result.answers.saved > 0) done.push(t('afterVisit.done.answers', { count: result.answers.saved }));
    return (
      <GumroadModal open onClose={onClose} title={t('afterVisit.title')} variant="sheet" maxWidth="640px">
        <GumroadHeading level="title-md" as="h3" style={{ marginBottom: 12 }}>{t('afterVisit.done.title')}</GumroadHeading>
        <ul className="after-visit-list">
          {done.map((line) => <li key={line}>{line}</li>)}
          {done.length === 0 && <li>{t('afterVisit.done.nothing')}</li>}
        </ul>
        {failed > 0 && (
          <GumroadText level="body-sm" as="p" role="alert" className="after-visit-note">
            {t('afterVisit.done.failed', { count: failed })}
          </GumroadText>
        )}
        <Flex gap="2" mt="4">
          <GumroadButton variant="primary" size="md" onClick={onClose}>{t('afterVisit.close')}</GumroadButton>
        </Flex>
      </GumroadModal>
    );
  }

  return (
    <GumroadModal
      open
      onClose={onClose}
      title={t('afterVisit.title')}
      variant="sheet"
      maxWidth="640px"
      closeDisabled={saving}
    >
      <Flex direction="column" gap="4" className="after-visit">
        <GumroadText level="body-sm" as="p" style={{ opacity: 0.75 }}>{t('afterVisit.intro')}</GumroadText>

        <div>
          <label htmlFor="after-visit-texto" className="after-visit-label">{t('afterVisit.textLabel')}</label>
          <textarea
            id="after-visit-texto"
            className="after-visit-textarea"
            rows={5}
            maxLength={4000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('afterVisit.textPlaceholder')}
          />
          <Flex justify="end" mt="1">
            <DictateButton
              fieldLabel={t('afterVisit.dictateField')}
              onText={(chunk) => setText((prev) => (prev ? `${prev.trimEnd()} ${chunk.trim()}` : chunk.trim()).slice(0, 4000))}
            />
          </Flex>
          <GumroadButton
            variant="secondary"
            size="sm"
            onClick={() => setSuggestions(parseVisitNotes(text, activeMeds, new Date(), visitDay(appointment.occurredAt)))}
            disabled={!text.trim()}
            style={{ marginTop: 8 }}
          >
            {t('afterVisit.findButton')}
          </GumroadButton>
          {suggestions && suggestions.length === 0 && (
            <GumroadText level="body-sm" as="p" style={{ marginTop: 8, opacity: 0.75 }}>{t('afterVisit.noneFound')}</GumroadText>
          )}
        </div>

        {suggestions && suggestions.length > 0 && (
          <section>
            <GumroadHeading level="title-md" as="h3" style={{ marginBottom: 4 }}>
              {t('afterVisit.suggestionsTitle')}
            </GumroadHeading>
            <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, marginBottom: 8 }}>{t('afterVisit.suggestionsHint')}</GumroadText>
            <ul className="after-visit-list after-visit-rows">
              {suggestions.map((s) => {
                const med = s.medicationId ? medsById.get(s.medicationId) : undefined;
                const dateLabel = s.kind === 'return' ? t('afterVisit.dateReturn') : t('afterVisit.dateReminder');
                return (
                  <li key={s.id} className="after-visit-row">
                    <label className="after-visit-include">
                      <input
                        type="checkbox"
                        checked={s.checked}
                        onChange={(e) => updateSuggestion(s.id, { checked: e.target.checked })}
                      />
                      <span className={`after-visit-tag after-visit-tag--${s.kind}`}>{t(KIND_KEY[s.kind])}</span>
                      <span className="sr-only">{t('afterVisit.include')}</span>
                    </label>
                    <div className="after-visit-row__body">
                      <label className="after-visit-label" htmlFor={`after-visit-texto-${s.id}`}>{t('afterVisit.textField')}</label>
                      <input
                        id={`after-visit-texto-${s.id}`}
                        className="after-visit-input"
                        value={s.text}
                        maxLength={255}
                        onChange={(e) => updateSuggestion(s.id, { text: e.target.value })}
                      />
                      {s.kind !== 'medication' && (
                        <>
                          <label className="after-visit-label" htmlFor={`after-visit-data-${s.id}`}>{dateLabel}</label>
                          <input
                            id={`after-visit-data-${s.id}`}
                            type="date"
                            className="after-visit-input"
                            value={s.date ?? ''}
                            onChange={(e) => updateSuggestion(s.id, { date: e.target.value || null })}
                          />
                        </>
                      )}
                      {s.kind === 'medication' && (
                        <>
                          <GumroadText level="caption" as="p" style={{ opacity: 0.75 }}>
                            {med
                              ? t('afterVisit.currentDose', { dose: med.dosage || t('afterVisit.noDose') })
                              : null}
                          </GumroadText>
                          <label className="after-visit-label" htmlFor={`after-visit-dose-${s.id}`}>{t('afterVisit.newDose')}</label>
                          <input
                            id={`after-visit-dose-${s.id}`}
                            className="after-visit-input"
                            placeholder={t('afterVisit.newDosePlaceholder')}
                            value={newDoses[s.medicationId ?? ''] ?? ''}
                            onChange={(e) => setNewDoses((prev) => ({ ...prev, [s.medicationId ?? '']: e.target.value }))}
                          />
                          {s.suggestedDose && (
                            <GumroadText level="caption" as="p" style={{ opacity: 0.75 }}>
                              {t('afterVisit.newDoseHint', { dose: s.suggestedDose })}
                            </GumroadText>
                          )}
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section>
          <GumroadHeading level="title-md" as="h3" style={{ marginBottom: 4 }}>
            {t('afterVisit.questionsTitle')}
          </GumroadHeading>
          {loadError && (
            <GumroadText level="body-sm" as="p" role="alert">{t('afterVisit.loadError')}</GumroadText>
          )}
          {!loadError && questions.length === 0 && !loadingExtras && (
            <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>{t('afterVisit.questionsEmpty')}</GumroadText>
          )}
          {questions.length > 0 && (
            <>
              <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, marginBottom: 8 }}>{t('afterVisit.questionsHint')}</GumroadText>
              <ul className="after-visit-list after-visit-rows">
                {questions.map((q) => (
                  <li key={q.id} className="after-visit-row">
                    <div className="after-visit-row__body">
                      <span style={{ fontWeight: 600 }}>{q.text}</span>
                      <label className="after-visit-label" htmlFor={`after-visit-resp-${q.id}`}>
                        {t('afterVisit.answerLabel')}
                      </label>
                      <textarea
                        id={`after-visit-resp-${q.id}`}
                        className="after-visit-textarea"
                        rows={2}
                        maxLength={1000}
                        value={answers[q.id] ?? ''}
                        placeholder={t('afterVisit.answerPlaceholder')}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="after-visit-plan">
          <GumroadHeading level="title-md" as="h3" style={{ marginBottom: 4 }}>
            {t('afterVisit.planTitle')}
          </GumroadHeading>
          {planLines.length === 0 ? (
            <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>{t('afterVisit.planEmpty')}</GumroadText>
          ) : (
            <ul className="after-visit-list">
              {planLines.map((line) => <li key={line}>{line}</li>)}
            </ul>
          )}
        </section>

        {saveError && (
          <GumroadText level="body-sm" as="p" role="alert">{t('afterVisit.saveError')}</GumroadText>
        )}

        <Flex gap="2" wrap="wrap">
          <GumroadButton variant="primary" size="md" onClick={handleSave} disabled={!canSave} loading={saving}>
            {saving ? t('afterVisit.saving') : t('afterVisit.save')}
          </GumroadButton>
          <GumroadButton variant="secondary" size="md" onClick={onClose} disabled={saving}>
            {t('afterVisit.cancel')}
          </GumroadButton>
        </Flex>
      </Flex>
    </GumroadModal>
  );
};

export default AfterVisitSheet;
