import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Flex } from '@radix-ui/themes';
import {
  ArrowLeftIcon,
  CheckIcon,
  EyeOpenIcon,
  QuestionMarkCircledIcon,
  SpeakerLoudIcon,
  SpeakerOffIcon,
  StopIcon,
} from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { borders, colors, fonts, radii, spacing, typography } from '../../theme/tokens';
import type {
  SmartFormAnswerValue,
  SmartFormField,
  SmartFormPrefillEntry,
  SmartFormSchema,
} from '../../types/smartForms';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import GumroadModal from '../design-system/GumroadModal';
import DictateButton from '../design-system/DictateButton';
import OriginalPagePreview from './OriginalPagePreview';
import SignaturePadInput from './SignaturePadInput';
import {
  buildSimpleFlow,
  choiceOptions,
  crossedMilestone,
  firstPendingStepIndex,
  hasStarted,
  isAnswered,
  personalize,
  questionText,
  spokenQuestion,
} from './simpleFlow';
import { useReadAloud } from './useReadAloud';
import type { FillHelpers } from './helpers/useFillHelpers';
import FieldAssist, { delegable } from './helpers/FieldAssist';
import ShareQuestionsSheet from './helpers/ShareQuestionsSheet';
import PauseSheet from './helpers/PauseSheet';
import { applyPrevious, compareWithPrevious } from './helpers/previousAnswers';
import { prefillSource } from './helpers/velaNotes';

interface SimpleFillFlowProps {
  schema: SmartFormSchema;
  answers: Record<string, SmartFormAnswerValue>;
  prefillMeta: Record<string, SmartFormPrefillEntry>;
  childName: string;
  pageUrls: string[];
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  completing?: boolean;
  onChangeAnswers: (
    nextAnswers: Record<string, SmartFormAnswerValue>,
    nextPrefillMeta?: Record<string, SmartFormPrefillEntry>,
  ) => void;
  onComplete: () => void;
  /** Shows a "full form" link when given (the page's mode switcher covers it otherwise). */
  onSwitchToClassic?: () => void;
  /** Vela's notes, last time's answers, ask the doctor, ask someone else, remind me. */
  helpers?: FillHelpers;
  formTitle?: string;
  /** "Continuar depois": leaves the form (everything is already saved). */
  onLeave?: () => void;
}

const AUTO_ADVANCE_MS = 260;

const bigOptionStyle = (selected: boolean): React.CSSProperties => ({
  width: '100%',
  minHeight: '60px',
  padding: '12px 18px',
  borderRadius: radii.lg,
  border: selected ? `3px solid ${colors.accent}` : borders.default,
  backgroundColor: selected ? colors['accent-soft'] : colors.surface,
  color: colors.ink,
  fontFamily: fonts.display,
  fontSize: '18px',
  fontWeight: 700,
  textAlign: 'left',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: spacing.sm,
});

const inputBaseStyle: React.CSSProperties = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: radii.md,
  border: borders.default,
  backgroundColor: colors.canvas,
  color: colors.ink,
  fontFamily: typography['body-md'].font,
  fontSize: '18px',
  lineHeight: 1.5,
  boxSizing: 'border-box',
};

// OS preference or Vela's own "Reduzir movimento" setting.
const reducedMotion = () =>
  typeof window !== 'undefined' &&
  (Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.dataset.reducedMotion === 'true');

const READ_ALOUD_KEY = 'vela.smartForms.readAloud';
const UNDO_VISIBLE_MS = 4000;
const MILESTONE_VISIBLE_MS = 3200;

const SimpleFillFlow: React.FC<SimpleFillFlowProps> = ({
  schema,
  answers,
  prefillMeta,
  childName,
  pageUrls,
  saveStatus,
  completing,
  onChangeAnswers,
  onComplete,
  onSwitchToClassic,
  helpers,
  formTitle,
  onLeave,
}) => {
  const { t, i18n } = useTranslation();
  const fallbackName = t('smartForms.simple.theChild');
  const voice = useReadAloud(i18n.language || 'pt-BR');
  const [autoRead, setAutoRead] = useState(() => {
    try {
      return localStorage.getItem(READ_ALOUD_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [direction, setDirection] = useState<'fwd' | 'back'>('fwd');
  const [milestone, setMilestone] = useState<number | null>(null);
  const [lastPick, setLastPick] = useState<{ stepIndex: number; label: string } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const milestoneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The flow's step list is fixed for the session; answers only change stats.
  const flow = useMemo(() => buildSimpleFlow(schema, answers, prefillMeta), [schema, answers, prefillMeta]);
  const [index, setIndex] = useState(() => firstPendingStepIndex(buildSimpleFlow(schema, answers, prefillMeta), answers, prefillMeta));
  const [helpOpen, setHelpOpen] = useState(false);
  const [paperOpen, setPaperOpen] = useState(false);
  const [previewPage, setPreviewPage] = useState(1);
  const [shareFor, setShareFor] = useState<string | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [previousApplied, setPreviousApplied] = useState<number | null>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const step = flow.steps[Math.min(index, flow.steps.length - 1)];
  const questionSteps = flow.stats.questionCount;

  useEffect(() => () => {
    [advanceTimer, undoTimer, milestoneTimer].forEach((tm) => tm.current && clearTimeout(tm.current));
  }, []);

  useEffect(() => {
    setHelpOpen(false);
    headingRef.current?.focus({ preventScroll: true });
    if (step?.kind === 'question' && step.field.target?.page) setPreviewPage(step.field.target.page);
  }, [index, step]);

  const goTo = useCallback(
    (next: number) => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
      voice.stop();
      const clamped = Math.max(0, Math.min(flow.steps.length - 1, next));
      setDirection(clamped >= index ? 'fwd' : 'back');
      setIndex(clamped);
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [flow.steps.length, index],
  );
  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const back = useCallback(() => goTo(index - 1), [goTo, index]);

  const setAnswer = (field: SmartFormField, value: SmartFormAnswerValue, autoAdvance = false, pickedLabel?: string) => {
    const meta = prefillMeta[field.id];
    const nextMeta = meta && !meta.verified ? { ...prefillMeta, [field.id]: { ...meta, verified: true } } : undefined;
    onChangeAnswers({ ...answers, [field.id]: value }, nextMeta);
    if (autoAdvance) {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate?.(8);
        } catch {
          /* haptics are optional */
        }
      }
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
      advanceTimer.current = setTimeout(() => goTo(index + 1), reducedMotion() ? 0 : AUTO_ADVANCE_MS);
      if (pickedLabel) {
        // "Marcado: … · Mudar" lets a mistaken tap be fixed without hunting for it.
        setLastPick({ stepIndex: index, label: pickedLabel });
        if (undoTimer.current) clearTimeout(undoTimer.current);
        undoTimer.current = setTimeout(() => setLastPick(null), UNDO_VISIBLE_MS);
      }
    }
  };

  const confirmPrefill = (field: SmartFormField) => {
    const meta = prefillMeta[field.id];
    if (meta && !meta.verified) onChangeAnswers(answers, { ...prefillMeta, [field.id]: { ...meta, verified: true } });
    next();
  };

  // Keyboard: digits pick an option, ← goes back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'ArrowLeft' && index > 0) {
        e.preventDefault();
        back();
        return;
      }
      if (step?.kind !== 'question') return;
      const { field } = step;
      const n = Number.parseInt(e.key, 10);
      if (!Number.isInteger(n) || n < 1) return;
      if (field.type === 'single_choice') {
        const opt = choiceOptions(field, schema)[n - 1];
        if (opt) setAnswer(field, opt.value, true, opt.label);
      } else if (field.type === 'boolean') {
        const vals: SmartFormAnswerValue[] = [true, false, 'na'];
        const labels = [t('smartForms.wizard.yes'), t('smartForms.wizard.no'), t('smartForms.wizard.na')];
        if (vals[n - 1] !== undefined) setAnswer(field, vals[n - 1], true, labels[n - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, index, answers, prefillMeta]);

  const answeredQuestions = flow.stats.questionCount - flow.stats.remainingCount;
  const progressPct = questionSteps > 0 ? Math.round((answeredQuestions / questionSteps) * 100) : 0;

  // Gentle cheer when crossing 25/50/75% (long questionnaires feel endless otherwise).
  const prevAnswered = useRef(answeredQuestions);
  useEffect(() => {
    const hit = crossedMilestone(prevAnswered.current, answeredQuestions, questionSteps);
    prevAnswered.current = answeredQuestions;
    if (hit == null) return;
    setMilestone(hit);
    if (milestoneTimer.current) clearTimeout(milestoneTimer.current);
    milestoneTimer.current = setTimeout(() => setMilestone(null), MILESTONE_VISIBLE_MS);
  }, [answeredQuestions, questionSteps]);

  const spokenFor = (st: typeof step): string => {
    if (!st) return '';
    if (st.kind === 'intro') return `${t('smartForms.simple.introTitle')}. ${t('smartForms.simple.introReassure')}`;
    if (st.kind === 'scaleIntro') {
      const intro = st.group.intro ? personalize(st.group.intro, childName, fallbackName) : t('smartForms.simple.scaleIntroFallback');
      return `${intro} ${st.group.options.map((o) => o.plainLabel).join('; ')}.`;
    }
    if (st.kind === 'review') return t('smartForms.simple.reviewSummary', { answered: answeredQuestions, total: questionSteps });
    const f = st.field;
    const opts =
      f.type === 'single_choice' || f.type === 'multi_choice'
        ? choiceOptions(f, schema).map((o) => o.label)
        : f.type === 'boolean'
          ? [t('smartForms.wizard.yes'), t('smartForms.wizard.no'), t('smartForms.wizard.na')]
          : [];
    return spokenQuestion(
      questionText(f, childName, fallbackName),
      f.example ? personalize(f.example, childName, fallbackName) : null,
      opts,
      t('smartForms.simple.optionsAre'),
    );
  };

  // Auto read-aloud: each new screen is read once when the caregiver turned it on.
  useEffect(() => {
    if (autoRead && voice.supported) voice.speak(spokenFor(step));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, autoRead]);

  const toggleAutoRead = () => {
    const nextOn = !autoRead;
    setAutoRead(nextOn);
    if (!nextOn) voice.stop();
    try {
      localStorage.setItem(READ_ALOUD_KEY, nextOn ? '1' : '0');
    } catch {
      /* storage is optional */
    }
  };

  const saveLabel =
    saveStatus === 'saving'
      ? t('smartForms.wizard.saving')
      : saveStatus === 'saved'
        ? t('smartForms.wizard.saved')
        : saveStatus === 'error'
          ? t('smartForms.wizard.saveError')
          : '';

  const header = (
    <Box mb="4">
      <Flex justify="between" align="center" gap="2" mb="2">
        <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
          {t('smartForms.simple.progress', { answered: answeredQuestions, total: questionSteps })}
          {flow.stats.remainingCount > 0 &&
            ` · ${t('smartForms.simple.minutesLeft', { count: flow.stats.estimatedMinutes })}`}
        </GumroadText>
        {saveLabel && (
          <GumroadText level="caption" as="span" color={colors['ink-muted']} aria-live="polite" style={{ whiteSpace: 'nowrap' }}>
            {saveLabel}
          </GumroadText>
        )}
      </Flex>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPct}
        aria-label={t('smartForms.simple.progressAria')}
        style={{ height: '8px', borderRadius: radii.pill, backgroundColor: colors['surface-cream'], border: borders.hairline, overflow: 'hidden' }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            backgroundColor: colors.accent,
            transition: reducedMotion() ? undefined : 'width 0.3s ease',
          }}
        />
      </div>
      <Flex justify="between" align="center" gap="2" wrap="wrap" mt="2">
        {voice.supported ? (
          <button
            type="button"
            onClick={toggleAutoRead}
            aria-pressed={autoRead}
            style={{
              ...linkButtonStyle,
              textDecoration: 'none',
              whiteSpace: 'nowrap',
              padding: '8px 14px',
              borderRadius: radii.pill,
              border: autoRead ? `2px solid ${colors.accent}` : borders.hairline,
              backgroundColor: autoRead ? colors['accent-soft'] : 'transparent',
            }}
          >
            {autoRead ? <SpeakerLoudIcon aria-hidden="true" /> : <SpeakerOffIcon aria-hidden="true" />}
            {autoRead ? t('smartForms.simple.readAloudOn') : t('smartForms.simple.readAloudOff')}
          </button>
        ) : (
          <span />
        )}
        {helpers && onLeave && flow.stats.remainingCount > 0 && step?.kind !== 'review' && (
          <button type="button" onClick={() => setPauseOpen(true)} style={{ ...linkButtonStyle, fontSize: '14px', whiteSpace: 'nowrap' }}>
            {t('formHelp.pause.button')}
          </button>
        )}
        {onSwitchToClassic && (
          <button type="button" onClick={onSwitchToClassic} style={{ ...linkButtonStyle, fontSize: '14px', whiteSpace: 'nowrap' }}>
            {t('smartForms.simple.switchToClassic')}
          </button>
        )}
      </Flex>
    </Box>
  );

  /** Unanswered questions someone else could answer: the chosen one, its section, then the rest. */
  const shareCandidates = (firstId: string | null) => {
    const qs = flow.steps.filter(
      (s): s is Extract<typeof s, { kind: 'question' }> =>
        s.kind === 'question' && delegable(s.field) && (s.field.id === firstId || !isAnswered(answers[s.field.id])),
    );
    const first = qs.find((s) => s.field.id === firstId);
    const rank = (s: (typeof qs)[number]) => (s.field.id === firstId ? 0 : first && s.sectionTitle === first.sectionTitle ? 1 : 2);
    return [...qs]
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, 30)
      .map((s) => ({ id: s.field.id, text: questionText(s.field, childName, fallbackName) }));
  };

  const previousPending = helpers?.previous
    ? Object.keys(helpers.previous.answers).filter((id) => !isAnswered(answers[id])).length
    : 0;
  const usePrevious = () => {
    if (!helpers?.previous) return;
    const date = helpers.previous.completedAt ? new Date(helpers.previous.completedAt).toLocaleDateString(i18n.language) : '';
    const source = t('formHelp.previous.source', { title: [helpers.previous.title, date].filter(Boolean).join(', ') });
    const res = applyPrevious(answers, prefillMeta, helpers.previous.answers, source);
    onChangeAnswers(res.answers, res.meta);
    setPreviousApplied(res.count);
  };

  if (!step) return null;

  const frame = (body: React.ReactNode) => (
    <Box style={{ maxWidth: '640px', margin: '0 auto' }}>
      {header}
      {/* One reserved status line: a milestone cheer, else the last answer with "Mudar". No layout jump, nothing covers the options. */}
      <div style={{ minHeight: '48px', marginBottom: spacing.xs }}>
        {milestone != null && step.kind !== 'review' ? (
          <div key={`m${milestone}`} className="sf-banner" role="status" style={bannerStyle}>
            {t(`smartForms.simple.milestone${milestone}`)}
          </div>
        ) : lastPick ? (
          <div key={`u${lastPick.stepIndex}`} className="sf-banner" role="status" style={undoStyle}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {t('smartForms.simple.markedAs', { label: lastPick.label })}
            </span>
            <button
              type="button"
              onClick={() => {
                setLastPick(null);
                goTo(lastPick.stepIndex);
              }}
              style={{ ...linkButtonStyle, color: 'inherit', padding: '6px 4px', minHeight: '36px' }}
            >
              {t('smartForms.simple.change')}
            </button>
          </div>
        ) : null}
      </div>
      <div key={index} className={direction === 'fwd' ? 'sf-enter-fwd' : 'sf-enter-back'}>
        {body}
      </div>
      {helpers && (
        <>
          <ShareQuestionsSheet
            open={shareFor !== null}
            onClose={() => setShareFor(null)}
            childName={childName}
            candidates={shareCandidates(shareFor)}
            initialIds={shareFor ? [shareFor] : []}
            onCreate={helpers.createPart}
          />
          {onLeave && (
            <PauseSheet
              open={pauseOpen}
              onClose={() => setPauseOpen(false)}
              formTitle={formTitle ?? ''}
              remaining={flow.stats.remainingCount}
              minutes={flow.stats.estimatedMinutes}
              onRemind={helpers.remindLater}
              onLeave={onLeave}
            />
          )}
        </>
      )}
    </Box>
  );

  const listenButton = voice.supported ? (
    <button
      type="button"
      onClick={() => (voice.speaking ? voice.stop() : voice.speak(spokenFor(step)))}
      aria-label={voice.speaking ? t('smartForms.simple.stopListening') : t('smartForms.simple.listen')}
      style={{ ...linkButtonStyle, textDecoration: 'none', border: borders.hairline, borderRadius: radii.pill, padding: '8px 14px' }}
    >
      {voice.speaking ? <StopIcon aria-hidden="true" /> : <SpeakerLoudIcon aria-hidden="true" />}
      {voice.speaking ? t('smartForms.simple.stopListening') : t('smartForms.simple.listen')}
    </button>
  ) : null;

  // ── Intro ────────────────────────────────────────────────────────────────
  if (step.kind === 'intro') {
    const s = flow.stats;
    const bullets = [
      t('smartForms.simple.introOnPaper', { count: s.totalOnPaper }),
      s.prefilledCount > 0 ? t('smartForms.simple.introPrefilled', { count: s.prefilledCount }) : null,
      s.professionalCount > 0 ? t('smartForms.simple.introProfessional', { count: s.professionalCount }) : null,
      t('smartForms.simple.introRemaining', {
        count: s.remainingCount,
        time: t('smartForms.simple.minutesLeft', { count: s.estimatedMinutes }),
      }),
    ].filter(Boolean) as string[];
    return frame(
        <GumroadCard color="cream" shadow="md" padding="lg">
          <FocusTitle ref={headingRef} size="24px">{t('smartForms.simple.introTitle')}</FocusTitle>
          {voice.supported && (
            <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginTop: spacing.xs }}>
              {t('smartForms.simple.audioTip')}
            </GumroadText>
          )}
          {schema.knownInstrument && (
            <GumroadText level="body-sm" as="p" style={{ marginTop: spacing.xs, fontWeight: 700 }}>
              {t('smartForms.simple.recognized', {
                name: schema.knownInstrument === 'mchat-r' ? 'M-CHAT-R' : 'ATEC',
              })}
            </GumroadText>
          )}
          <ul style={{ margin: `${spacing.md} 0`, paddingLeft: '20px', display: 'grid', gap: spacing.xs }}>
            {bullets.map((b) => (
              <li key={b}>
                <GumroadText level="body-md" as="span">{b}</GumroadText>
              </li>
            ))}
          </ul>
          {helpers?.previous && previousPending > 0 && previousApplied === null && (
            <div className="sf-previous" role="region" aria-label={t('formHelp.previous.bannerTitle')}>
              <p className="sf-previous__title">{t('formHelp.previous.bannerTitle')}</p>
              <p className="sf-previous__body">
                {t('formHelp.previous.bannerBody', { count: previousPending, title: helpers.previous.title })}
              </p>
              <GumroadButton variant="secondary" onClick={usePrevious} style={{ width: '100%' }}>
                {t('formHelp.previous.useAll')}
              </GumroadButton>
            </div>
          )}
          {previousApplied !== null && previousApplied > 0 && (
            <p className="sf-previous__done" role="status">
              <CheckIcon aria-hidden="true" /> {t('formHelp.previous.applied', { count: previousApplied })}
            </p>
          )}
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: spacing.md }}>
            {t('smartForms.simple.introReassure')}
          </GumroadText>
          <GumroadButton variant="primary" onClick={next} style={{ width: '100%', minHeight: '52px' }}>
            {hasStarted(flow, answers, prefillMeta) ? t('smartForms.simple.continue') : t('smartForms.simple.start')}
          </GumroadButton>
        </GumroadCard>,
    );
  }

  // ── Scale explainer ──────────────────────────────────────────────────────
  if (step.kind === 'scaleIntro') {
    return frame(
        <GumroadCard color="white" shadow="md" padding="lg">
          <GumroadText level="caption" as="p" color={colors['ink-muted']}>
            {t('smartForms.simple.scaleIntroKicker')}
          </GumroadText>
          <FocusTitle ref={headingRef} size="20px">
            {step.group.intro ? personalize(step.group.intro, childName, fallbackName) : t('smartForms.simple.scaleIntroFallback')}
          </FocusTitle>
          {listenButton && <Box mt="3">{listenButton}</Box>}
          <Flex direction="column" gap="2" mt="4">
            {step.group.options.map((o) => (
              <Box
                key={o.value}
                style={{ padding: '10px 14px', borderRadius: radii.md, border: borders.hairline, backgroundColor: colors['surface-cream'] }}
              >
                <Flex justify="between" align="center" gap="3">
                  <GumroadText level="body-md" as="p" style={{ fontWeight: 700 }}>{o.plainLabel}</GumroadText>
                  <LevelDots level={o.level} />
                </Flex>
                {o.hint && <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>{o.hint}</GumroadText>}
              </Box>
            ))}
          </Flex>
          <Flex direction="column" gap="2" mt="5">
            <GumroadButton variant="primary" onClick={next} style={{ width: '100%', minHeight: '52px' }}>
              {t('smartForms.simple.gotIt')}
            </GumroadButton>
            <button type="button" onClick={back} style={{ ...linkButtonStyle, alignSelf: 'flex-start' }}>
              <ArrowLeftIcon aria-hidden="true" /> {t('smartForms.simple.back')}
            </button>
          </Flex>
        </GumroadCard>,
    );
  }

  // ── Review ───────────────────────────────────────────────────────────────
  if (step.kind === 'review') {
    const skipped = flow.steps.filter(
      (s): s is Extract<typeof s, { kind: 'question' }> => s.kind === 'question' && !isAnswered(answers[s.field.id]),
    );
    const requiredMissing = skipped.filter((s) => s.field.required);
    const comparison = helpers?.previous ? compareWithPrevious(answers, prefillMeta, helpers.previous.answers) : null;
    return frame(
        <GumroadCard color="cream" shadow="md" padding="lg">
          {skipped.length === 0 && <DoneCheck />}
          <FocusTitle ref={headingRef} size="24px">
            {skipped.length === 0 ? t('smartForms.simple.reviewAllDone') : t('smartForms.simple.reviewAlmost')}
          </FocusTitle>
          <GumroadText level="body-md" as="p" style={{ marginTop: spacing.xs }}>
            {t('smartForms.simple.reviewSummary', { answered: answeredQuestions, total: questionSteps })}
          </GumroadText>
          {comparison && comparison.same + comparison.changed > 0 && (
            <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginTop: spacing.xs }}>
              {t('formHelp.previous.summary', comparison)}
            </GumroadText>
          )}

          {skipped.length > 0 && (
            <Box mt="4">
              <GumroadHeading level="title-sm" as="h3">{t('smartForms.simple.reviewSkipped', { count: skipped.length })}</GumroadHeading>
              <Flex direction="column" gap="2" mt="2">
                {skipped.slice(0, 12).map((s) => (
                  <button
                    key={s.field.id}
                    type="button"
                    onClick={() => goTo(flow.steps.indexOf(s))}
                    style={{ ...linkRowStyle, borderColor: s.field.required ? colors.error : undefined }}
                  >
                    {questionText(s.field, childName, fallbackName)}
                    {s.field.required ? ` · ${t('smartForms.simple.required')}` : ''}
                    {helpers?.asked[s.field.id] ? ` · ${t('formHelp.doctor.tag')}` : ''}
                  </button>
                ))}
              </Flex>
            </Box>
          )}

          {helpers && helpers.parts.length > 0 && (
            <Box mt="4">
              <GumroadHeading level="title-sm" as="h3">{t('formHelp.share.listTitle')}</GumroadHeading>
              <ul className="sf-parts">
                {helpers.parts.map((p) => (
                  <li key={p.id} className="sf-parts__item">
                    <span>
                      <strong>{p.recipientLabel}</strong> · {t('formHelp.share.count', { count: p.questionIds.length })}
                    </span>
                    <span className={p.answeredAt ? 'sf-parts__done' : 'sf-parts__wait'}>
                      {p.answeredAt ? t('formHelp.share.answered') : t('formHelp.share.waiting')}
                    </span>
                  </li>
                ))}
              </ul>
            </Box>
          )}

          {flow.professionalFields.length > 0 && (
            <Box mt="4">
              <GumroadHeading level="title-sm" as="h3">{t('smartForms.simple.reviewProfessional')}</GumroadHeading>
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                {flow.professionalFields
                  .slice(0, 8)
                  .map((f) => f.label)
                  .join(' · ')}
                {flow.professionalFields.length > 8 ? ' …' : ''}
              </GumroadText>
            </Box>
          )}

          {requiredMissing.length > 0 && (
            <GumroadText level="body-sm" as="p" role="alert" style={{ marginTop: spacing.md, fontWeight: 700, color: colors.error }}>
              {t('smartForms.simple.requiredLeft', { count: requiredMissing.length })}
            </GumroadText>
          )}

          <Flex direction="column" gap="2" mt="5">
            <GumroadButton
              variant="primary"
              loading={completing}
              disabled={requiredMissing.length > 0}
              onClick={onComplete}
              style={{ width: '100%', minHeight: '52px' }}
            >
              {t('smartForms.simple.finish')}
            </GumroadButton>
            <button type="button" onClick={back} style={{ ...linkButtonStyle, alignSelf: 'flex-start' }}>
              <ArrowLeftIcon aria-hidden="true" /> {t('smartForms.simple.back')}
            </button>
          </Flex>
        </GumroadCard>,
    );
  }

  // ── One question ─────────────────────────────────────────────────────────
  const { field, sectionTitle, questionIndex } = step;
  const value = answers[field.id];
  const meta = prefillMeta[field.id];
  const needsConfirm = Boolean(meta && !meta.verified && isAnswered(value));
  const original = field.originalLabel && field.originalLabel !== field.plainQuestion ? field.originalLabel : null;
  const needsContinue = !['single_choice', 'boolean', 'scale'].includes(field.type);

  const renderAnswer = () => {
    switch (field.type) {
      case 'single_choice':
        return (
          <div role="radiogroup" aria-label={questionText(field, childName, fallbackName)} style={{ display: 'grid', gap: spacing.xs }}>
            {choiceOptions(field, schema).map((opt, i) => {
              const selected = value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAnswer(field, opt.value, true, opt.label)}
                  style={bigOptionStyle(selected)}
                  className={selected ? 'sf-picked' : undefined}
                >
                  <span>
                    {opt.label}
                    <LevelDots level={opt.level} />
                    {opt.hint && (
                      <span style={{ display: 'block', fontFamily: fonts.body, fontWeight: 400, fontSize: '14px', color: colors['ink-muted'] }}>
                        {opt.hint}
                      </span>
                    )}
                  </span>
                  <span aria-hidden="true" style={keyHintStyle} className={selected ? 'sf-pop' : undefined}>
                    {selected ? <CheckIcon /> : i + 1}
                  </span>
                </button>
              );
            })}
          </div>
        );
      case 'boolean':
        return (
          <div role="radiogroup" aria-label={questionText(field, childName, fallbackName)} style={{ display: 'grid', gap: spacing.xs }}>
            {[
              { val: true as SmartFormAnswerValue, label: t('smartForms.wizard.yes') },
              { val: false as SmartFormAnswerValue, label: t('smartForms.wizard.no') },
              { val: 'na' as SmartFormAnswerValue, label: t('smartForms.wizard.na') },
            ].map((opt, i) => {
              const selected = value === opt.val;
              return (
                <button
                  key={String(opt.val)}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAnswer(field, opt.val, true, opt.label)}
                  style={bigOptionStyle(selected)}
                  className={selected ? 'sf-picked' : undefined}
                >
                  {opt.label}
                  <span aria-hidden="true" style={keyHintStyle} className={selected ? 'sf-pop' : undefined}>
                    {selected ? <CheckIcon /> : i + 1}
                  </span>
                </button>
              );
            })}
          </div>
        );
      case 'scale': {
        const min = field.scaleMin ?? 1;
        const max = field.scaleMax ?? 5;
        const nums = Array.from({ length: Math.max(2, max - min + 1) }, (_, i) => min + i);
        return (
          <Box>
            <Flex gap="2" wrap="wrap" role="radiogroup" aria-label={questionText(field, childName, fallbackName)}>
              {nums.map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={Number(value) === n}
                  onClick={() => setAnswer(field, n, true, String(n))}
                  style={{ ...bigOptionStyle(Number(value) === n), width: '60px', justifyContent: 'center' }}
                >
                  {n}
                </button>
              ))}
            </Flex>
            {(field.scaleMinLabel || field.scaleMaxLabel) && (
              <Flex justify="between" mt="2">
                <GumroadText level="caption" as="span" color={colors['ink-muted']}>{field.scaleMinLabel}</GumroadText>
                <GumroadText level="caption" as="span" color={colors['ink-muted']}>{field.scaleMaxLabel}</GumroadText>
              </Flex>
            )}
          </Box>
        );
      }
      case 'multi_choice': {
        const list = Array.isArray(value) ? value.map(String) : [];
        return (
          <div style={{ display: 'grid', gap: spacing.xs }}>
            {choiceOptions(field, schema).map((opt) => {
              const checked = list.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() =>
                    setAnswer(field, checked ? list.filter((v) => v !== opt.value) : [...list, opt.value])
                  }
                  style={bigOptionStyle(checked)}
                >
                  {opt.label}
                  <span aria-hidden="true" style={keyHintStyle}>{checked ? <CheckIcon /> : ''}</span>
                </button>
              );
            })}
          </div>
        );
      }
      case 'date':
        return (
          <input
            id={`sf-simple-${field.id}`}
            type="date"
            aria-label={questionText(field, childName, fallbackName)}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setAnswer(field, e.target.value)}
            style={{ ...inputBaseStyle, maxWidth: '280px', height: '56px' }}
          />
        );
      case 'signature':
        return (
          <SignaturePadInput
            value={typeof value === 'string' ? value : ''}
            onChange={(v) => setAnswer(field, v)}
            fieldLabel={questionText(field, childName, fallbackName)}
          />
        );
      case 'textarea':
        return (
          <Box>
            <textarea
              id={`sf-simple-${field.id}`}
              rows={4}
              aria-label={questionText(field, childName, fallbackName)}
              placeholder={t('smartForms.simple.speakOrType')}
              value={typeof value === 'string' ? value : ''}
              onChange={(e) => setAnswer(field, e.target.value)}
              style={{ ...inputBaseStyle, resize: 'vertical' }}
            />
            <Flex mt="2">
              <DictateButton
                fieldLabel={questionText(field, childName, fallbackName)}
                onText={(text) => {
                  const prev = typeof value === 'string' ? value.trim() : '';
                  setAnswer(field, prev ? `${prev} ${text.trim()}` : text.trim());
                }}
              />
            </Flex>
          </Box>
        );
      default:
        return (
          <Box>
            <Box>
              <input
                id={`sf-simple-${field.id}`}
                type="text"
                aria-label={questionText(field, childName, fallbackName)}
                placeholder={t('smartForms.simple.speakOrType')}
                value={typeof value === 'string' ? value : ''}
                onChange={(e) => setAnswer(field, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    next();
                  }
                }}
                style={{ ...inputBaseStyle, height: '56px' }}
              />
            </Box>
            <Flex mt="2">
              <DictateButton
                fieldLabel={questionText(field, childName, fallbackName)}
                onText={(text) => setAnswer(field, text.trim())}
              />
            </Flex>
          </Box>
        );
    }
  };

  return frame(
    <>
      <GumroadCard color="white" shadow="md" padding="lg">
        <GumroadText level="caption" as="p" color={colors['ink-muted']}>
          {t('smartForms.simple.questionKicker', { n: questionIndex + 1, total: questionSteps, section: sectionTitle })}
        </GumroadText>
        <h2
          ref={headingRef}
          tabIndex={-1}
          style={{
            outline: 'none',
            margin: `${spacing.xs} 0 0`,
            fontFamily: fonts.display,
            fontSize: 'clamp(22px, 5vw, 28px)',
            lineHeight: 1.25,
            fontWeight: 700,
            color: colors.ink,
          }}
        >
          {questionText(field, childName, fallbackName)}
          {field.required && <span style={{ color: colors.error }} aria-label={t('smartForms.simple.required')}> *</span>}
        </h2>

        {field.example && (
          <GumroadText level="body-md" as="p" color={colors['ink-muted']} style={{ marginTop: spacing.xs }}>
            {personalize(field.example, childName, fallbackName)}
          </GumroadText>
        )}

        <Flex gap="3" mt="3" wrap="wrap" align="center">
          {listenButton}
          {(field.helperHint || original) && (
            <button
              type="button"
              aria-expanded={helpOpen}
              onClick={() => setHelpOpen((o) => !o)}
              style={linkButtonStyle}
            >
              <QuestionMarkCircledIcon aria-hidden="true" /> {t('smartForms.simple.didntUnderstand')}
            </button>
          )}
          {pageUrls.length > 0 && (
            <button type="button" onClick={() => setPaperOpen(true)} style={linkButtonStyle}>
              <EyeOpenIcon aria-hidden="true" /> {t('smartForms.simple.seeOnPaper')}
            </button>
          )}
        </Flex>

        {helpOpen && (
          <Box
            mt="2"
            style={{ padding: '12px 14px', borderRadius: radii.md, backgroundColor: colors['surface-cream'], border: borders.hairline }}
          >
            {field.helperHint && (
              <GumroadText level="body-md" as="p">{personalize(field.helperHint, childName, fallbackName)}</GumroadText>
            )}
            {original && (
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginTop: field.helperHint ? spacing.xs : 0 }}>
                {t('smartForms.simple.onPaperItSays')} “{original}”
              </GumroadText>
            )}
          </Box>
        )}

        {needsConfirm && meta && (
          <Flex
            align="center"
            justify="between"
            gap="2"
            wrap="wrap"
            mt="4"
            style={{ padding: '10px 14px', borderRadius: radii.md, backgroundColor: colors['accent-soft'] }}
          >
            <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
              {prefillSource(meta, t)}
            </GumroadText>
            <GumroadButton variant="primary" size="sm" onClick={() => confirmPrefill(field)}>
              <CheckIcon aria-hidden="true" /> {t('smartForms.simple.looksRight')}
            </GumroadButton>
          </Flex>
        )}

        <Box mt="4">{renderAnswer()}</Box>

        {helpers && (
          <FieldAssist
            field={field}
            schema={schema}
            value={value}
            questionText={questionText(field, childName, fallbackName)}
            helpers={helpers}
            onAnswer={(v) => setAnswer(field, v)}
            onAskedDoctor={next}
            onShare={() => setShareFor(field.id)}
          />
        )}

        <Flex justify="between" align="center" gap="3" mt="5" wrap="wrap">
          <GumroadButton variant="secondary" onClick={back} aria-label={t('smartForms.simple.back')}>
            <ArrowLeftIcon aria-hidden="true" /> {t('smartForms.simple.back')}
          </GumroadButton>
          <Flex gap="2" align="center" style={{ flex: 1, justifyContent: 'flex-end' }}>
            {!isAnswered(value) && (
              <button type="button" onClick={next} style={linkButtonStyle}>
                {t('smartForms.simple.skip')}
              </button>
            )}
            {(needsContinue || isAnswered(value)) && (
              <GumroadButton variant="primary" onClick={needsConfirm ? () => confirmPrefill(field) : next} style={{ minHeight: '48px' }}>
                {t('smartForms.simple.next')}
              </GumroadButton>
            )}
          </Flex>
        </Flex>
      </GumroadCard>

      <GumroadModal
        open={paperOpen}
        onClose={() => setPaperOpen(false)}
        title={t('smartForms.preview.originalPageTitle')}
        variant="sheet"
      >
        <OriginalPagePreview
          pageUrls={pageUrls}
          activePage={previewPage}
          onPageChange={setPreviewPage}
          activeField={field}
        />
      </GumroadModal>
    </>,
  );
};

/** 1..5 filled dots: a picture of "how often" for people who read with difficulty. */
const LevelDots: React.FC<{ level?: number | null }> = ({ level }) => {
  if (level == null) return null;
  return (
    <span aria-hidden="true" style={{ display: 'flex', gap: '4px', margin: '6px 0 4px' }}>
      {[1, 2, 3, 4, 5].map((d) => (
        <span
          key={d}
          style={{
            width: '10px',
            height: '10px',
            borderRadius: radii.pill,
            backgroundColor: d <= level ? colors.accent : 'transparent',
            border: `1.5px solid ${d <= level ? colors.accent : colors['ink-muted']}`,
            opacity: d <= level ? 1 : 0.5,
          }}
        />
      ))}
    </span>
  );
};

const DoneCheck: React.FC = () => (
  <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" style={{ display: 'block', marginBottom: spacing.sm }}>
    <circle cx="28" cy="28" r="26" fill={colors.accent} className="sf-done-circle" />
    <path d="M17 29 L25 37 L40 20" fill="none" stroke={colors.ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="sf-done-tick" />
  </svg>
);

const bannerStyle: React.CSSProperties = {
  padding: '10px 16px',
  borderRadius: radii.md,
  backgroundColor: colors['accent-soft'],
  border: `1.5px solid ${colors.accent}`,
  fontFamily: fonts.display,
  fontWeight: 700,
  fontSize: '15px',
  color: colors.ink,
  textAlign: 'center',
};

const undoStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: spacing.sm,
  whiteSpace: 'nowrap',
  padding: '4px 8px 4px 16px',
  borderRadius: radii.pill,
  backgroundColor: colors.ink,
  color: colors.canvas,
  fontFamily: fonts.display,
  fontSize: '15px',
  fontWeight: 600,
};

const FocusTitle = React.forwardRef<HTMLHeadingElement, { children: React.ReactNode; size: string }>(
  ({ children, size }, ref) => (
    <h2
      ref={ref}
      tabIndex={-1}
      style={{ outline: 'none', margin: 0, fontFamily: fonts.display, fontSize: size, lineHeight: 1.25, fontWeight: 700, color: colors.ink }}
    >
      {children}
    </h2>
  ),
);
FocusTitle.displayName = 'FocusTitle';

const linkButtonStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  padding: '10px 4px',
  minHeight: '44px',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  fontFamily: fonts.display,
  fontSize: '15px',
  fontWeight: 600,
  color: colors.ink,
  textDecoration: 'underline',
  textUnderlineOffset: '3px',
  cursor: 'pointer',
};

const linkRowStyle: React.CSSProperties = {
  textAlign: 'left',
  minHeight: '44px',
  padding: '10px 14px',
  borderRadius: radii.md,
  border: borders.hairline,
  backgroundColor: colors.surface,
  color: colors.ink,
  fontFamily: fonts.body,
  fontSize: '15px',
  cursor: 'pointer',
};

const keyHintStyle: React.CSSProperties = {
  flexShrink: 0,
  width: '28px',
  height: '28px',
  borderRadius: radii.pill,
  border: borders.hairline,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '13px',
  fontFamily: fonts.display,
  color: colors['ink-muted'],
};

export default SimpleFillFlow;
