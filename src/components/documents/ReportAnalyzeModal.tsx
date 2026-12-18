import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { CalendarIcon, ExclamationTriangleIcon, ReaderIcon } from '@radix-ui/react-icons';
import GumroadModal from '../design-system/GumroadModal';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import HorizonGlyph from '../domain/HorizonGlyph';
import QuietTag from '../domain/QuietTag';
import ReportReviewCard, { type ReviewItemStatus, type TagTone } from './ReportReviewCard';
import { childFirstName } from './requestedDocument';
import { documentApi, toDueAtIso, type ReportAnalysisResult } from '../../services/api/documents';
import { goalApi, learningApi, milestoneApi, reminderApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { DocumentRecord } from '../../types/documents';
import type { LearningOutcome } from '../../types/learnings';
import type { MilestoneStatus } from '../../types/development';
import { colors, spacing } from '../../theme/tokens';
import './reports.css';

export interface ReportAnalyzeModalProps {
  document: DocumentRecord | null;
  childId: string;
  childName?: string | null;
  onClose: () => void;
  onApplied?: (documentId: string, result: ReportAnalysisResult, savedCount: number) => void;
  /** Optional hook so pages can cache specialty/date as soon as analysis succeeds. */
  onAnalyzed?: (documentId: string, result: ReportAnalysisResult) => void;
}

type ModalPhase = 'analyzing' | 'error' | 'review';

function extractHttpStatus(err: unknown): number | null {
  if (typeof err === 'object' && err !== null) {
    const rec = err as { status?: unknown; response?: { status?: unknown } };
    if (typeof rec.status === 'number') return rec.status;
    if (typeof rec.response?.status === 'number') return rec.response.status;
  }
  return null;
}

function formatIsoDate(iso: string | null | undefined, lang: string): string | null {
  if (!iso) return null;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(lang, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function milestoneStatusTone(status: MilestoneStatus): TagTone {
  switch (status) {
    case 'achieved':
      return 'mint';
    case 'in_progress':
      return 'yellow';
    case 'regressed':
      return 'salmon';
    default:
      return 'cream';
  }
}

function learningOutcomeTone(outcome: LearningOutcome): TagTone {
  switch (outcome) {
    case 'effective':
      return 'mint';
    case 'ineffective':
      return 'salmon';
    case 'hypothesis':
      return 'yellow';
    default:
      return 'cream';
  }
}

const ReportAnalyzeModal: React.FC<ReportAnalyzeModalProps> = ({
  document,
  childId,
  childName,
  onClose,
  onApplied,
  onAnalyzed,
}) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const toast = useToast();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const [phase, setPhase] = useState<ModalPhase>('analyzing');
  const [analysis, setAnalysis] = useState<ReportAnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [applyErrorSummary, setApplyErrorSummary] = useState<string | null>(null);

  // Selection & per-item save states keyed by e.g. "goal-0", "milestone-1", "learning-0", "reminder"
  const [checkedKeys, setCheckedKeys] = useState<Record<string, boolean>>({});
  const [itemStatuses, setItemStatuses] = useState<Record<string, ReviewItemStatus>>({});

  const firstName = childFirstName(childName) || t('docsQuick.reports.review.childFallback');
  const locale: 'pt-BR' | 'en-US' = i18n.language.toLowerCase().startsWith('en') ? 'en-US' : 'pt-BR';

  const initSelection = useCallback((result: ReportAnalysisResult) => {
    const next: Record<string, boolean> = {};
    result.suggestedGoals.forEach((_, i) => { next[`goal-${i}`] = true; });
    result.suggestedMilestones.forEach((_, i) => { next[`milestone-${i}`] = true; });
    result.suggestedLearnings.forEach((_, i) => { next[`learning-${i}`] = true; });
    if (result.suggestedReminder) next.reminder = true;
    setCheckedKeys(next);
    setItemStatuses({});
    setApplyErrorSummary(null);
  }, []);

  const runAnalysis = useCallback(async (doc: DocumentRecord, signal?: AbortSignal) => {
    setPhase('analyzing');
    setErrorMessage(null);
    setAnalysis(null);
    setApplyErrorSummary(null);
    try {
      const token = await getTokenRef.current();
      const result = await documentApi.analyze(
        token,
        doc.id,
        {
          locale,
          childName: childName?.trim() || undefined,
        },
        signal,
      );
      if (signal?.aborted) return;
      setAnalysis(result);
      initSelection(result);
      setPhase('review');
      onAnalyzed?.(doc.id, result);
    } catch (err) {
      if (signal?.aborted) return;
      const status = extractHttpStatus(err);
      let msg = t('docsQuick.reports.errors.generic');
      if (status === 400) msg = t('docsQuick.reports.errors.unsupported');
      else if (status === 403) msg = t('docsQuick.reports.errors.consent');
      else if (status === 429) msg = t('docsQuick.reports.errors.rateLimit');
      else if (status === 503) msg = t('docsQuick.reports.errors.unavailable');
      setErrorMessage(msg);
      setPhase('error');
    }
  }, [childName, initSelection, locale, onAnalyzed, t]);

  useEffect(() => {
    if (!document) return;
    const controller = new AbortController();
    void runAnalysis(document, controller.signal);
    return () => controller.abort();
  }, [document, runAnalysis]);

  const toggleKey = (key: string) => {
    if (itemStatuses[key] === 'saved' || saving) return;
    setCheckedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalSuggestions = useMemo(() => {
    if (!analysis) return 0;
    return (
      analysis.suggestedGoals.length +
      analysis.suggestedMilestones.length +
      analysis.suggestedLearnings.length +
      (analysis.suggestedReminder ? 1 : 0)
    );
  }, [analysis]);

  const pendingSelectedKeys = useMemo(
    () => Object.entries(checkedKeys).filter(([k, isOn]) => isOn && itemStatuses[k] !== 'saved').map(([k]) => k),
    [checkedKeys, itemStatuses],
  );

  const savedCount = useMemo(
    () => Object.values(itemStatuses).filter((s) => s === 'saved').length,
    [itemStatuses],
  );

  const handleApply = async () => {
    if (!analysis || !document || pendingSelectedKeys.length === 0) return;
    setSaving(true);
    setApplyErrorSummary(null);

    const token = await getTokenRef.current();
    const tasks: Array<{ key: string; run: () => Promise<unknown> }> = [];

    analysis.suggestedGoals.forEach((goal, i) => {
      const key = `goal-${i}`;
      if (checkedKeys[key] && itemStatuses[key] !== 'saved') {
        tasks.push({
          key,
          run: () =>
            goalApi.create(token, {
              childId,
              title: goal.title,
              domain: goal.domain,
              description: goal.description || undefined,
            }),
        });
      }
    });

    analysis.suggestedMilestones.forEach((milestone, i) => {
      const key = `milestone-${i}`;
      if (checkedKeys[key] && itemStatuses[key] !== 'saved') {
        tasks.push({
          key,
          run: () =>
            milestoneApi.create(token, {
              childId,
              title: milestone.title,
              category: milestone.category,
              status: milestone.status,
              notes: milestone.notes || undefined,
            }),
        });
      }
    });

    analysis.suggestedLearnings.forEach((learning, i) => {
      const key = `learning-${i}`;
      if (checkedKeys[key] && itemStatuses[key] !== 'saved') {
        tasks.push({
          key,
          run: () =>
            learningApi.create(token, {
              childId,
              title: learning.title,
              category: learning.category,
              summary: learning.description.trim() || learning.title,
              outcome: learning.outcome,
              sourceType: 'ai_extracted',
              sourceId: document.id,
            }),
        });
      }
    });

    if (analysis.suggestedReminder && checkedKeys.reminder && itemStatuses.reminder !== 'saved') {
      const reminder = analysis.suggestedReminder;
      tasks.push({
        key: 'reminder',
        run: () =>
          reminderApi.create(token, {
            childId,
            title: reminder.title,
            dueAt: toDueAtIso(reminder.dueDate),
          }),
      });
    }

    const settled = await Promise.allSettled(tasks.map((task) => task.run()));
    const nextStatuses: Record<string, ReviewItemStatus> = { ...itemStatuses };
    let succeededNow = 0;
    let failedNow = 0;

    settled.forEach((outcome, idx) => {
      const key = tasks[idx].key;
      if (outcome.status === 'fulfilled') {
        nextStatuses[key] = 'saved';
        succeededNow += 1;
      } else {
        nextStatuses[key] = 'error';
        failedNow += 1;
      }
    });

    setItemStatuses(nextStatuses);
    setSaving(false);

    const totalSaved = savedCount + succeededNow;

    if (failedNow === 0) {
      toast.success(t('docsQuick.reports.review.toastSuccess', { count: succeededNow, child: firstName }));
      onApplied?.(document.id, analysis, totalSaved);
      onClose();
    } else if (succeededNow > 0) {
      setApplyErrorSummary(
        t('docsQuick.reports.review.partialError', { saved: succeededNow, failed: failedNow }),
      );
      toast.error(t('docsQuick.reports.review.toastPartial', { saved: succeededNow, failed: failedNow }));
      onApplied?.(document.id, analysis, totalSaved);
    } else {
      setApplyErrorSummary(t('docsQuick.reports.review.allFailed'));
      toast.error(t('docsQuick.reports.review.allFailed'));
    }
  };

  if (!document) return null;

  const formattedReportDate = formatIsoDate(analysis?.reportDate, i18n.language);
  const formattedNextReview = formatIsoDate(analysis?.nextReviewDate, i18n.language);
  const formattedReminderDate = formatIsoDate(analysis?.suggestedReminder?.dueDate, i18n.language);

  return (
    <GumroadModal
      open={document !== null}
      onClose={onClose}
      title={t('docsQuick.reports.review.modalTitle')}
      variant="sheet"
      maxWidth="660px"
      closeDisabled={saving}
    >
      {phase === 'analyzing' && (
        <div className="reports-analyzing" role="status" aria-live="polite">
          <div className="reports-analyzing__halo" aria-hidden="true">
            <div className="reports-analyzing__sail">
              <HorizonGlyph size={68} />
            </div>
          </div>
          <GumroadHeading level="title-md" as="h3" className="reports-analyzing__title">
            {t('docsQuick.reports.analyzing.title', { child: firstName })}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" className="reports-analyzing__hint">
            {t('docsQuick.reports.analyzing.hint', { file: document.title })}
          </GumroadText>
          <div className="reports-analyzing__track" aria-hidden="true">
            <div className="reports-analyzing__wave" />
          </div>
        </div>
      )}

      {phase === 'error' && (
        <Flex direction="column" gap="4" py="4" role="alert">
          <Flex align="start" gap="3" className="vela-notice is-danger">
            <ExclamationTriangleIcon width={20} height={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <GumroadText level="body-sm" as="p" style={{ fontWeight: 700, marginBottom: 4 }}>
                {t('docsQuick.reports.errors.title')}
              </GumroadText>
              <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'] }}>
                {errorMessage}
              </GumroadText>
            </div>
          </Flex>
          <Flex gap="2" wrap="wrap">
            <GumroadButton variant="primary" size="md" onClick={() => void runAnalysis(document)}>
              {t('docsQuick.reports.errors.retry')}
            </GumroadButton>
            <GumroadButton variant="secondary" size="md" onClick={onClose}>
              {t('p1Documents.cancel')}
            </GumroadButton>
          </Flex>
        </Flex>
      )}

      {phase === 'review' && analysis && (
        <div className="reports-review__fade">
          <section className="report-review__summary" aria-label={t('docsQuick.reports.review.summaryLabel')}>
            <div className="report-review__summary-label">
              <ReaderIcon width={14} height={14} aria-hidden="true" />
              {t('docsQuick.reports.review.summaryLabel')}
            </div>
            <p className="report-review__summary-text">{analysis.summary}</p>
            <div className="report-review__meta">
              <QuietTag tone="cyan">
                {t(`docsQuick.reports.specialties.${analysis.specialty}`)}
              </QuietTag>
              {analysis.professionalName && (
                <QuietTag tone="ink">{analysis.professionalName}</QuietTag>
              )}
              {formattedReportDate && (
                <QuietTag tone="lavender">
                  <CalendarIcon width={12} height={12} aria-hidden="true" />{' '}
                  {formattedReportDate}
                </QuietTag>
              )}
              {formattedNextReview && (
                <QuietTag tone="yellow">
                  {t('docsQuick.reports.review.nextReview', { date: formattedNextReview })}
                </QuietTag>
              )}
            </div>
          </section>

          {analysis.highlights.length > 0 && (
            <section className="report-review__section" aria-label={t('docsQuick.reports.review.highlightsTitle')}>
              <div className="report-review__section-head">
                <h3 className="report-review__section-title">
                  {t('docsQuick.reports.review.highlightsTitle')}
                </h3>
              </div>
              <ul className="report-review__highlights">
                {analysis.highlights.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          {totalSuggestions === 0 ? (
            <div className="vela-learn-empty" style={{ marginBottom: spacing.md }}>
              <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'] }}>
                {t('docsQuick.reports.review.noSuggestions')}
              </GumroadText>
            </div>
          ) : (
            <>
              {analysis.suggestedGoals.length > 0 && (
                <section className="report-review__section" aria-label={t('docsQuick.reports.review.goalsTitle')}>
                  <div className="report-review__section-head">
                    <h3 className="report-review__section-title">
                      {t('docsQuick.reports.review.goalsTitle')}
                    </h3>
                    <span className="report-review__section-count">
                      {analysis.suggestedGoals.length}
                    </span>
                  </div>
                  <div className="report-review__list">
                    {analysis.suggestedGoals.map((goal, idx) => {
                      const key = `goal-${idx}`;
                      return (
                        <ReportReviewCard
                          key={key}
                          id={`report-${key}`}
                          title={goal.title}
                          description={goal.description}
                          checked={Boolean(checkedKeys[key])}
                          status={itemStatuses[key] ?? 'idle'}
                          disabled={saving}
                          onToggle={() => toggleKey(key)}
                          tags={[
                            {
                              label: t(`p1Common.goalDomain.${goal.domain}`),
                              tone: 'cyan',
                            },
                          ]}
                        />
                      );
                    })}
                  </div>
                </section>
              )}

              {analysis.suggestedMilestones.length > 0 && (
                <section className="report-review__section" aria-label={t('docsQuick.reports.review.milestonesTitle')}>
                  <div className="report-review__section-head">
                    <h3 className="report-review__section-title">
                      {t('docsQuick.reports.review.milestonesTitle')}
                    </h3>
                    <span className="report-review__section-count">
                      {analysis.suggestedMilestones.length}
                    </span>
                  </div>
                  <div className="report-review__list">
                    {analysis.suggestedMilestones.map((milestone, idx) => {
                      const key = `milestone-${idx}`;
                      return (
                        <ReportReviewCard
                          key={key}
                          id={`report-${key}`}
                          title={milestone.title}
                          description={milestone.notes}
                          checked={Boolean(checkedKeys[key])}
                          status={itemStatuses[key] ?? 'idle'}
                          disabled={saving}
                          onToggle={() => toggleKey(key)}
                          tags={[
                            {
                              label: t(`p1Common.milestoneStatus.${milestone.status}`),
                              tone: milestoneStatusTone(milestone.status),
                            },
                            {
                              label: t(`docsQuick.reports.milestoneCategory.${milestone.category}`),
                              tone: 'lavender',
                            },
                          ]}
                        />
                      );
                    })}
                  </div>
                </section>
              )}

              {analysis.suggestedLearnings.length > 0 && (
                <section className="report-review__section" aria-label={t('docsQuick.reports.review.learningsTitle')}>
                  <div className="report-review__section-head">
                    <h3 className="report-review__section-title">
                      {t('docsQuick.reports.review.learningsTitle')}
                    </h3>
                    <span className="report-review__section-count">
                      {analysis.suggestedLearnings.length}
                    </span>
                  </div>
                  <div className="report-review__list">
                    {analysis.suggestedLearnings.map((learning, idx) => {
                      const key = `learning-${idx}`;
                      return (
                        <ReportReviewCard
                          key={key}
                          id={`report-${key}`}
                          title={learning.title}
                          description={learning.description}
                          checked={Boolean(checkedKeys[key])}
                          status={itemStatuses[key] ?? 'idle'}
                          disabled={saving}
                          onToggle={() => toggleKey(key)}
                          tags={[
                            {
                              label: t(`docsQuick.reports.learningOutcome.${learning.outcome}`),
                              tone: learningOutcomeTone(learning.outcome),
                            },
                            {
                              label: t(`docsQuick.reports.learningCategory.${learning.category}`),
                              tone: 'peach',
                            },
                          ]}
                        />
                      );
                    })}
                  </div>
                </section>
              )}

              {analysis.suggestedReminder && (
                <section className="report-review__section" aria-label={t('docsQuick.reports.review.reminderTitle')}>
                  <div className="report-review__section-head">
                    <h3 className="report-review__section-title">
                      {t('docsQuick.reports.review.reminderTitle')}
                    </h3>
                  </div>
                  <div className="report-review__list">
                    <ReportReviewCard
                      id="report-reminder"
                      title={analysis.suggestedReminder.title}
                      description={
                        formattedReminderDate
                          ? t('docsQuick.reports.review.reminderDate', { date: formattedReminderDate })
                          : analysis.suggestedReminder.dueDate
                      }
                      checked={Boolean(checkedKeys.reminder)}
                      status={itemStatuses.reminder ?? 'idle'}
                      disabled={saving}
                      onToggle={() => toggleKey('reminder')}
                      tags={[
                        {
                          label: t('docsQuick.reports.review.reminderTag'),
                          tone: 'yellow',
                        },
                      ]}
                    />
                  </div>
                </section>
              )}
            </>
          )}

          {applyErrorSummary && (
            <div role="alert" className="vela-notice is-danger" style={{ marginBottom: spacing.sm }}>
              <GumroadText level="body-sm" as="p">
                {applyErrorSummary}
              </GumroadText>
            </div>
          )}

          <div className="report-review__footer">
            <GumroadText level="caption" as="span" style={{ color: colors['ink-muted'] }}>
              {t('docsQuick.reports.review.nothingAutoSaved')}
            </GumroadText>
            <Flex gap="2" wrap="wrap">
              <GumroadButton variant="secondary" size="md" onClick={onClose} disabled={saving}>
                {totalSuggestions === 0 ? t('docsQuick.reports.review.close') : t('p1Documents.cancel')}
              </GumroadButton>
              {totalSuggestions > 0 && (
                <GumroadButton
                  variant="primary"
                  size="md"
                  loading={saving}
                  disabled={saving || pendingSelectedKeys.length === 0}
                  onClick={() => void handleApply()}
                >
                  {saving
                    ? t('docsQuick.reports.review.saving')
                    : t('docsQuick.reports.review.applyBtn', {
                        child: firstName,
                        count: pendingSelectedKeys.length,
                      })}
                </GumroadButton>
              )}
            </Flex>
          </div>
        </div>
      )}
    </GumroadModal>
  );
};

export default ReportAnalyzeModal;
